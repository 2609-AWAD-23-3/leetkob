import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { SpanKind, trace } from '@opentelemetry/api';
import { FastifyInstrumentation } from '@opentelemetry/instrumentation-fastify';
import {
  AggregationTemporality,
  DataPointType,
  InMemoryMetricExporter,
  PeriodicExportingMetricReader,
} from '@opentelemetry/sdk-metrics';
import {
  InMemoryLogRecordExporter,
  SimpleLogRecordProcessor,
} from '@opentelemetry/sdk-logs';
import { NodeSDK } from '@opentelemetry/sdk-node';
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace';
import {
  generateSessionToken,
  hashSessionToken,
} from '../src/api/auth/session.js';
import { createInMemoryStore, createStoreSeed } from '../src/db/index.js';
import {
  bindTelemetryMetrics,
  createLogger,
  createLoggerOptions,
  createOtelLogStream,
  updateLabSpendMetricsSnapshot,
  updateQueueMetricsSnapshot,
} from '../src/observability/index.js';
import {
  createHttpInstrumentation,
  initTelemetry,
} from '../src/observability/telemetry.js';

const spanExporter = new InMemorySpanExporter();
const spanProcessor = new SimpleSpanProcessor({ exporter: spanExporter });
const metricExporter = new InMemoryMetricExporter(
  AggregationTemporality.CUMULATIVE,
);
const metricReader = new PeriodicExportingMetricReader({
  exporter: metricExporter,
  exportIntervalMillis: 60_000,
});
const logExporter = new InMemoryLogRecordExporter();
const logProcessor = new SimpleLogRecordProcessor({ exporter: logExporter });

// Start NodeSDK before importing Fastify/HTTP modules so instrumentations patch them.
const sdk = new NodeSDK({
  serviceName: 'leetkob-test',
  spanProcessors: [spanProcessor],
  metricReaders: [metricReader],
  logRecordProcessors: [logProcessor],
  instrumentations: [
    await createHttpInstrumentation(),
    new FastifyInstrumentation(),
  ],
});
sdk.start();
bindTelemetryMetrics();

const { createApp } = await import('../src/api/app.js');
const { createQueueWorker } = await import('../src/worker/index.js');

test.after(async () => {
  await sdk.shutdown();
});

function createLineBuffer() {
  const lines: string[] = [];
  let partial = '';
  const stream = {
    write(chunk: string): boolean {
      const combined = partial + chunk;
      const parts = combined.split('\n');
      partial = parts.pop() ?? '';
      for (const line of parts) {
        if (line.trim()) lines.push(line);
      }
      return true;
    },
  };
  const parseAll = (): Record<string, unknown>[] =>
    lines.map((line) => JSON.parse(line) as Record<string, unknown>);
  return { stream, lines, parseAll };
}

test('real HTTP server creates span automatically and propagates trace via jobs.trace_context to worker', async (t) => {
  spanExporter.reset();
  logExporter.reset();

  const fixedClock = () => new Date('2026-11-05T12:00:00.000Z');
  const { store } = createInMemoryStore({
    seed: createStoreSeed(),
    clock: fixedClock,
  });

  const token = generateSessionToken();
  await store.createSession({
    tokenHash: hashSessionToken(token),
    userId: 'student-1',
    expiresAt: '2099-01-01T00:00:00.000Z',
  });

  const apiBuf = createLineBuffer();
  const app = createApp({
    submissions: { store, clock: fixedClock },
    logger: {
      ...createLoggerOptions({ service: 'leetkob-api' }),
      stream: createOtelLogStream('leetkob-api', apiBuf.stream),
    },
  });
  t.after(() => app.close());

  const address = await app.listen({ host: '127.0.0.1', port: 0 });
  // Perform real HTTP call without wrapping in any manual parent span.
  const response = await fetch(`${address}/labs/lab-sort/submissions`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'idempotency-key': randomUUID(),
    },
    body: JSON.stringify({
      code: '#include <iostream>\nint main() { return 0; }\n',
    }),
  });
  assert.equal(response.status, 201);
  const body = (await response.json()) as { submission: { id: string } };
  const submissionId = body.submission.id;
  assert.ok(submissionId);

  const workerBuf = createLineBuffer();
  const workerLogger = createLogger({
    service: 'leetkob-worker',
    destination: workerBuf.stream,
  });

  const worker = createQueueWorker({
    store,
    workerId: 'worker-real-http-1',
    logger: workerLogger,
    judgeSubmission: async ({ lab }) => ({
      verdict: 'AC',
      tests: lab.tests.map((tc) => ({ testId: tc.id, verdict: 'AC' })),
    }),
    evaluateSemanticConstraints: async (context, constraints) => ({
      verdicts: constraints.map((c) => ({
        submissionId: context.submission.id,
        constraintId: c.id,
        verdict: 'pass',
        evidence: [],
        unsureCause: null,
        reason: 'Manual merge sort implemented.',
        source: 'model',
      })),
      modelCalls: [
        {
          submissionId: context.submission.id,
          constraintIds: constraints.map((c) => c.id),
          provider: 'anthropic',
          model: 'claude-sonnet-test',
          requestId: 'req-real-http-1',
          inputTokens: 120,
          outputTokens: 35,
          latencyMs: 42,
          costUsd: 0.00042,
          outcome: 'ok',
        },
      ],
    }),
  });

  const step = await worker.runOnce();
  assert.equal(step.processed, true);
  assert.equal(step.outcome, 'completed');

  await spanProcessor.forceFlush();
  const spans = spanExporter.getFinishedSpans();

  const jobProcessSpan = spans.find((s) => s.name === 'job.process');
  assert.ok(jobProcessSpan, 'Expected job.process span');
  const httpServerSpan = spans.find(
    (s) =>
      s.attributes['leetkob.submission_id'] === submissionId &&
      s.name !== 'job.process',
  );
  assert.ok(
    httpServerSpan,
    'Expected automatic HTTP/Fastify span on real server to carry leetcob.submission_id',
  );

  const rootTraceId = httpServerSpan.spanContext().traceId;
  assert.equal(jobProcessSpan.spanContext().traceId, rootTraceId);

  for (const name of [
    'job.process',
    'queue.wait',
    'sandbox.judge',
    'hard_rules',
    'model.call',
    'verdict.persist',
  ]) {
    const span = spans.find((s) => s.name === name);
    assert.ok(span, `Expected span "${name}" to be recorded`);
    assert.equal(
      span.spanContext().traceId,
      rootTraceId,
      `Expected span "${name}" to share HTTP traceId`,
    );
  }

  const modelSpan = spans.find((s) => s.name === 'model.call')!;
  assert.equal(
    modelSpan.attributes['gen_ai.request.model'],
    'claude-sonnet-test',
  );
  assert.equal(modelSpan.attributes['gen_ai.usage.input_tokens'], 120);
  assert.equal(modelSpan.attributes['gen_ai.usage.output_tokens'], 35);
  assert.equal(modelSpan.attributes['leetkob.cost_usd'], 0.00042);
  assert.equal(modelSpan.attributes['leetkob.outcome'], 'ok');

  await logProcessor.forceFlush();

  const apiLogs = apiBuf.parseAll();
  const enqueuedLog = apiLogs.find(
    (entry) => entry.event === 'submission.enqueued',
  );
  assert.ok(enqueuedLog, 'Expected API log for submission.enqueued');
  assert.equal(enqueuedLog.service, 'leetkob-api');
  assert.equal(enqueuedLog.trace_id, rootTraceId);
  assert.equal(enqueuedLog.submissionId, submissionId);

  const workerLogs = workerBuf.parseAll();
  const completedLog = workerLogs.find(
    (entry) => entry.event === 'job.completed',
  );
  assert.ok(completedLog, 'Expected worker log for job.completed');
  assert.equal(completedLog.service, 'leetkob-worker');
  assert.equal(completedLog.trace_id, rootTraceId);
  assert.equal(completedLog.submissionId, submissionId);

  const otelRecords = logExporter.getFinishedLogRecords();
  assert.ok(
    otelRecords.some(
      (record) =>
        record.attributes.submissionId === submissionId &&
        record.attributes.trace_id === rootTraceId,
    ),
    'Expected OTLP log records to carry submissionId and trace_id',
  );
});

for (const status of [200, 404]) {
  test(`HTTP ${status}: exported spans omit raw path and query values`, async (t) => {
    spanExporter.reset();
    const app = createApp();
    t.after(() => app.close());
    const route = '/span-check/:id';
    app.get(route, async () => ({ ok: true }));
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const prefix = status === 200 ? 'span-check' : 'unmatched';
    const url = new URL(`/${prefix}/fixture-private-path`, address);
    url.searchParams.set('studentNumber', 'fixture-private-camel');
    url.searchParams.set('student_number', 'fixture-private-snake');
    url.searchParams.set('email', 'fixture-private-email@example.invalid');

    // Exercise both sides of the patched node:http transport on loopback.
    const { default: http } = await import('node:http');
    await new Promise<void>((resolve, reject) => {
      http
        .get(url, (res) => {
          res.on('error', reject);
          res.on('end', resolve);
          res.resume();
        })
        .on('error', reject);
    });
    await spanProcessor.forceFlush();
    const spans = spanExporter.getFinishedSpans();
    const server = spans.find((span) => span.kind === SpanKind.SERVER);
    assert.ok(server);
    assert.equal(server.attributes['http.response.status_code'], status);
    assert.equal(server.attributes['http.request.method'], 'GET');
    assert.ok(server.attributes['leetkob.request_id']);
    const client = spans.find((span) => span.kind === SpanKind.CLIENT);
    assert.ok(client);
    assert.equal(server.spanContext().traceId, client.spanContext().traceId);
    for (const { name, attributes, events } of spans) {
      for (const key of ['url.path', 'url.query', 'url.full']) {
        assert.equal(attributes[key], undefined);
      }
      assert.doesNotMatch(
        JSON.stringify({ name, attributes, events }),
        /fixture-private/,
      );
    }
  });
}

test('trace propagates from active HTTP span via jobs.trace_context when using inject', async (t) => {
  spanExporter.reset();
  logExporter.reset();

  const fixedClock = () => new Date('2026-11-05T12:00:00.000Z');
  const { store } = createInMemoryStore({
    seed: createStoreSeed(),
    clock: fixedClock,
  });

  const token = generateSessionToken();
  await store.createSession({
    tokenHash: hashSessionToken(token),
    userId: 'student-1',
    expiresAt: '2099-01-01T00:00:00.000Z',
  });

  const app = createApp({
    submissions: { store, clock: fixedClock },
    logger: false,
  });
  t.after(() => app.close());
  await app.ready();

  let httpTraceId = '';
  const tracer = trace.getTracer('leetkob-inject-test');
  await tracer.startActiveSpan(
    'POST /labs/:labId/submissions',
    async (httpSpan) => {
      try {
        httpTraceId = httpSpan.spanContext().traceId;
        const response = await app.inject({
          method: 'POST',
          url: '/labs/lab-sort/submissions',
          headers: {
            authorization: `Bearer ${token}`,
            'idempotency-key': randomUUID(),
          },
          payload: {
            code: '#include <iostream>\nint main() { return 0; }\n',
          },
        });
        assert.equal(response.statusCode, 201);
      } finally {
        httpSpan.end();
      }
    },
  );

  const job = await store.claim({
    workerId: 'inspect-job',
    leaseMs: 10_000,
    maxAttempts: 3,
  });
  assert.ok(job?.traceContext);
  assert.ok(job.traceContext.startsWith(`00-${httpTraceId}-`));
});

test('PA06 D1: hard-rule-only lab skips semantic model call and logs modelCallSkipped=true', async () => {
  spanExporter.reset();
  logExporter.reset();

  const seed = createStoreSeed();
  seed.labs[0]!.constraints = [
    { id: 'c1', text: 'Do not use `std::sort`.', deduction: 3 },
  ];

  const { store } = createInMemoryStore({
    seed,
    clock: () => new Date('2026-11-05T12:00:00.000Z'),
  });
  const sub = await store.submit({
    labId: 'lab-sort',
    studentId: 'student-1',
    code: '#include <algorithm>\nint main() { int a[2]{2,1}; std::sort(a, a+2); return 0; }\n',
  });

  const buf = createLineBuffer();
  const logger = createLogger({
    service: 'leetkob-worker',
    destination: buf.stream,
  });

  let semanticCalled = false;
  const worker = createQueueWorker({
    store,
    workerId: 'worker-d1',
    logger,
    judgeSubmission: async ({ lab }) => ({
      verdict: 'AC',
      tests: lab.tests.map((tc) => ({ testId: tc.id, verdict: 'AC' })),
    }),
    evaluateSemanticConstraints: async () => {
      semanticCalled = true;
      throw new Error(
        'Semantic model must not be called for hard-rule-only lab',
      );
    },
  });

  const step = await worker.runOnce();
  assert.equal(step.processed, true);
  assert.equal(step.outcome, 'completed');
  assert.equal(semanticCalled, false);

  await spanProcessor.forceFlush();
  const spans = spanExporter.getFinishedSpans();
  assert.ok(spans.some((s) => s.name === 'hard_rules'));
  assert.equal(
    spans.some((s) => s.name === 'model.call'),
    false,
    'model.call span must not exist when hard rules resolve all constraints',
  );

  const hardRuleLog = buf
    .parseAll()
    .find((entry) => entry.event === 'hard_rules.evaluated');
  assert.ok(hardRuleLog);
  assert.equal(hardRuleLog.submissionId, sub.id);
  assert.equal(hardRuleLog.modelCallSkipped, true);
  assert.deepEqual(hardRuleLog.decidedByHardRule, ['c1']);
});

test('API access logs use the route template and omit query and path values', async (t) => {
  logExporter.reset();
  const buf = createLineBuffer();
  const app = createApp({
    logger: {
      ...createLoggerOptions({ service: 'leetkob-api' }),
      stream: createOtelLogStream('leetkob-api', buf.stream),
    },
  });
  t.after(() => app.close());
  app.get('/student-log-check/:id', async () => ({ ok: true }));

  const response = await app.inject({
    url: '/student-log-check/fixture-path-mssv?studentNumber=fixture-query-mssv',
  });
  assert.equal(response.statusCode, 200);
  const missing = await app.inject({
    url: '/missing?studentNumber=fixture-404-query-mssv',
  });
  assert.equal(missing.statusCode, 404);
  await logProcessor.forceFlush();

  const incoming = buf.parseAll().find((log) => log.msg === 'incoming request');
  assert.deepEqual(incoming?.req, {
    method: 'GET',
    url: '/student-log-check/:id',
  });
  const stdout = buf.lines.join('\n');
  const otlp = JSON.stringify(
    logExporter.getFinishedLogRecords().map((record) => ({
      body: record.body,
      attributes: record.attributes,
    })),
  );
  assert.ok(otlp.includes('/student-log-check/:id'));
  for (const value of [
    'fixture-path-mssv',
    'fixture-query-mssv',
    'fixture-404-query-mssv',
  ]) {
    assert.ok(!stdout.includes(value));
    assert.ok(!otlp.includes(value));
  }
});

test('structured logger redacts secrets, code, prompts, and student PII', async () => {
  logExporter.reset();
  const buf = createLineBuffer();
  const logger = createLogger({
    service: 'leetkob-api',
    destination: buf.stream,
  });

  logger.info(
    {
      event: 'redaction.test',
      submissionId: 'sub-redact-1',
      authorization: 'Bearer secret-bearer-xyz',
      apiKey: 'sk-ant-secret-key-123',
      MODEL_API_KEY: 'sk-ant-env-secret-456',
      code: 'int verySecretStudentCode() { return 42; }',
      prompt: 'CONFIDENTIAL_PROMPT_TEXT',
      username: 'secret_student_username',
      displayName: 'Nguyen Van Secret',
      mssv: '22120999',
      studentNumber: 'fixture-camel-mssv',
      student_number: 'fixture-snake-mssv',
      email: 'secret.student@hcmus.edu.vn',
      nested: {
        token: 'nested-secret-token',
        studentNumber: 'fixture-nested-camel-mssv',
        student_number: 'fixture-nested-snake-mssv',
        modelOutput: 'raw model output',
      },
    },
    'Redaction check',
  );

  await logProcessor.forceFlush();

  const serializedStdout = buf.lines.join('\n');
  const serializedOtel = JSON.stringify(
    logExporter.getFinishedLogRecords().map((r) => ({
      body: r.body,
      attributes: r.attributes,
    })),
  );

  const forbiddenValues = [
    'secret-bearer-xyz',
    'sk-ant-secret-key-123',
    'sk-ant-env-secret-456',
    'verySecretStudentCode',
    'CONFIDENTIAL_PROMPT_TEXT',
    'secret_student_username',
    'Nguyen Van Secret',
    '22120999',
    'fixture-camel-mssv',
    'fixture-snake-mssv',
    'fixture-nested-camel-mssv',
    'fixture-nested-snake-mssv',
    'secret.student@hcmus.edu.vn',
    'nested-secret-token',
    'raw model output',
  ];

  for (const forbidden of forbiddenValues) {
    assert.equal(
      serializedStdout.includes(forbidden),
      false,
      `Stdout log leaked forbidden value: ${forbidden}`,
    );
    assert.equal(
      serializedOtel.includes(forbidden),
      false,
      `OTLP log leaked forbidden value: ${forbidden}`,
    );
  }
});

test('recovered and rechecked work adds no second SLO sample and starts its wait again', async () => {
  let now = new Date('2026-11-05T12:00:00.000Z');
  const { store } = createInMemoryStore({
    seed: createStoreSeed(),
    clock: () => now,
  });
  const samples = async (name: string) => {
    metricExporter.reset();
    await metricReader.forceFlush();
    let count = 0;
    for (const { scopeMetrics } of metricExporter.getMetrics())
      for (const { metrics } of scopeMetrics)
        for (const metric of metrics)
          if (
            metric.descriptor.name === name &&
            metric.dataPointType === DataPointType.HISTOGRAM
          )
            for (const point of metric.dataPoints) count += point.value.count;
    return count;
  };
  const latency = () => samples('leetkob_submission_result_latency_seconds');
  const judgeTime = () => samples('leetkob_judge_duration_seconds');
  let sandboxDown = true;
  const worker = createQueueWorker({
    store,
    workerId: 'worker-reentry',
    maxAttempts: 1,
    logger: createLogger({
      service: 'leetkob-worker',
      destination: createLineBuffer().stream,
    }),
    judgeSubmission: async ({ lab }) => {
      if (sandboxDown) throw new Error('sandbox down');
      return {
        verdict: 'AC',
        tests: lab.tests.map((tc) => ({ testId: tc.id, verdict: 'AC' })),
      };
    },
    evaluateSemanticConstraints: async (context, constraints) => ({
      verdicts: constraints.map((c) => ({
        submissionId: context.submission.id,
        constraintId: c.id,
        verdict: 'pass',
        evidence: [],
        unsureCause: null,
        reason: null,
        source: 'model',
      })),
      modelCalls: [],
    }),
  });
  const runExpecting = async (outcome: string) => {
    const step = await worker.runOnce();
    assert.ok(step.processed);
    assert.equal(step.outcome, outcome);
  };
  const { id } = await store.submit({
    labId: 'lab-sort',
    studentId: 'student-1',
    code: 'int main() { return 0; }',
  });

  // The system failure is the one (bad) sample of this submission.
  const before = await latency();
  await runExpecting('failed');
  assert.equal(await latency(), before + 1);

  now = new Date('2026-11-05T13:00:00.000Z');
  sandboxDown = false;
  assert.equal(await store.requeue(id, null, 'ta-1'), true);
  spanExporter.reset();
  const judged = await judgeTime();
  await runExpecting('completed');
  assert.equal(await latency(), before + 1);
  assert.equal(await judgeTime(), judged + 1);
  await spanProcessor.forceFlush();
  const wait = spanExporter
    .getFinishedSpans()
    .find((span) => span.name === 'queue.wait');
  assert.ok(wait);
  assert.equal(wait.startTime[0] * 1000, now.getTime());

  // A constraint edit reuses the AC: no sandbox run, no new student wait.
  const { content } = (await store.getLabContent('lab-sort'))!;
  const edited = await store.editLabContent('lab-sort', 'ta-1', {
    revision: 0,
    content: {
      ...content,
      constraints: content.constraints.map((c) => ({ ...c, deduction: 0.5 })),
    },
  });
  assert.equal(edited.kind, 'saved');
  await runExpecting('completed');
  assert.equal(await latency(), before + 1);
  assert.equal(await judgeTime(), judged + 1);
});

test('work that fails because its last lease expired is one SLO sample, also after recovery', async () => {
  let now = new Date('2026-11-05T12:00:00.000Z');
  const { store } = createInMemoryStore({
    seed: createStoreSeed(),
    clock: () => now,
  });
  const samples = async () => {
    metricExporter.reset();
    await metricReader.forceFlush();
    const count: Record<string, number> = { judged: 0, failed: 0 };
    for (const { scopeMetrics } of metricExporter.getMetrics())
      for (const { metrics } of scopeMetrics)
        for (const metric of metrics)
          if (
            metric.descriptor.name ===
              'leetkob_submission_result_latency_seconds' &&
            metric.dataPointType === DataPointType.HISTOGRAM
          )
            for (const point of metric.dataPoints)
              count[String(point.attributes['status'])]! += point.value.count;
    return count;
  };
  const worker = createQueueWorker({
    store,
    workerId: 'worker-expired',
    leaseMs: 1000,
    maxAttempts: 1,
    logger: createLogger({
      service: 'leetkob-worker',
      destination: createLineBuffer().stream,
    }),
    judgeSubmission: async ({ lab }) => ({
      verdict: 'WA',
      tests: lab.tests.map((tc) => ({ testId: tc.id, verdict: 'WA' })),
    }),
  });
  const { id } = await store.submit({
    labId: 'lab-sort',
    studentId: 'student-1',
    code: 'int main() { return 0; }',
  });
  const before = await samples();
  // A crashed worker: claimed, then neither complete nor fail.
  await store.claim({ workerId: 'crashed', leaseMs: 1000, maxAttempts: 1 });
  now = new Date(now.getTime() + 1001);
  assert.deepEqual(await worker.runOnce(), { processed: false });
  assert.equal((await store.getSubmission(id))?.status, 'failed');
  const expected = { ...before, failed: before['failed']! + 1 };
  assert.deepEqual(await samples(), expected);

  assert.equal(await store.requeue(id, null, 'ta-1'), true);
  const step = await worker.runOnce();
  assert.ok(step.processed);
  assert.equal(step.outcome, 'completed');
  assert.deepEqual(await samples(), expected);
});

test('ADR 0004 metrics are exported with SLO bucket le=60 and sub-5s latency buckets', async () => {
  const { store } = createInMemoryStore({
    seed: createStoreSeed(),
    clock: () => new Date('2026-11-05T12:00:30.000Z'),
  });
  await store.submit({
    labId: 'lab-sort',
    studentId: 'student-1',
    code: 'int main() { return 0; }',
  });

  const queueMetrics = await store.getQueueMetrics!();
  assert.equal(queueMetrics.depth, 1);
  assert.equal(queueMetrics.oldestJobAgeSeconds, 0);
  updateQueueMetricsSnapshot({
    depth: queueMetrics.depth,
    oldestJobAgeSeconds: 12,
  });

  const spendMetrics = await store.listLabSpendMetrics!();
  assert.equal(spendMetrics.length, 1);
  assert.equal(spendMetrics[0]!.labId, 'lab-sort');
  updateLabSpendMetricsSnapshot(spendMetrics);

  await metricReader.forceFlush();
  const collected = new Map<string, readonly number[] | null>();
  for (const resourceMetric of metricExporter.getMetrics()) {
    for (const scopeMetric of resourceMetric.scopeMetrics) {
      for (const metric of scopeMetric.metrics) {
        if (metric.dataPointType === DataPointType.HISTOGRAM) {
          const boundaries =
            metric.dataPoints[0]?.value.buckets.boundaries ?? [];
          collected.set(metric.descriptor.name, boundaries);
        } else {
          collected.set(metric.descriptor.name, null);
        }
      }
    }
  }

  const expectedMetrics = [
    'http_server_request_duration_seconds',
    'leetkob_queue_depth',
    'leetkob_queue_oldest_job_age_seconds',
    'leetkob_judge_duration_seconds',
    'leetkob_model_calls_total',
    'leetkob_model_call_duration_seconds',
    'leetkob_verdicts_total',
    'leetkob_lab_model_spend_usd',
    'leetkob_lab_model_cap_usd',
    'leetkob_submission_result_latency_seconds',
  ];
  for (const name of expectedMetrics) {
    assert.ok(
      collected.has(name),
      `Expected ADR 0004 metric "${name}" to be exported`,
    );
  }

  const sloBoundaries = collected.get(
    'leetkob_submission_result_latency_seconds',
  );
  assert.ok(
    sloBoundaries?.includes(60),
    `Expected SLO histogram boundaries to include 60, got ${JSON.stringify(sloBoundaries)}`,
  );

  for (const latencyMetric of [
    'http_server_request_duration_seconds',
    'leetkob_judge_duration_seconds',
    'leetkob_model_call_duration_seconds',
  ]) {
    const boundaries = collected.get(latencyMetric);
    assert.ok(
      boundaries && boundaries.some((b) => b < 5),
      `Expected ${latencyMetric} to have sub-5s bucket boundaries`,
    );
  }
});

test('Grafana dashboard has 7 panels and alert rules reference ADR 0004 metrics', () => {
  const rootDir = process.cwd();
  const dashboardRaw = readFileSync(
    path.join(rootDir, 'ops/grafana/dashboard-leetkob-pa05.json'),
    'utf8',
  );
  const dashboard = JSON.parse(dashboardRaw) as {
    panels: Array<{ title: string; targets: Array<{ expr: string }> }>;
  };
  assert.equal(dashboard.panels.length, 7);

  const allExprs = dashboard.panels
    .flatMap((panel) => panel.targets.map((target) => target.expr))
    .join('\n');
  for (const metric of [
    'http_server_request_duration_seconds_count',
    'leetkob_queue_depth',
    'leetkob_queue_oldest_job_age_seconds',
    'leetkob_judge_duration_seconds_bucket',
    'leetkob_model_calls_total',
    'leetkob_model_call_duration_seconds_bucket',
    'leetkob_verdicts_total',
    'leetkob_lab_model_spend_usd',
    'leetkob_lab_model_cap_usd',
    'leetkob_submission_result_latency_seconds_bucket',
  ]) {
    assert.ok(
      allExprs.includes(metric),
      `Dashboard missing PromQL reference to ${metric}`,
    );
  }

  const alertsRaw = readFileSync(
    path.join(rootDir, 'ops/grafana/alerts.json'),
    'utf8',
  );
  const alerts = JSON.parse(alertsRaw) as {
    groups: Array<{
      rules: Array<{
        title: string;
        data: Array<{ model: { expr?: string } }>;
      }>;
    }>;
  };
  const rules = alerts.groups.flatMap((g) => g.rules);
  assert.ok(rules.some((r) => r.title === 'SubmissionResultSLOBurn'));
  assert.ok(rules.some((r) => r.title === 'QueueStuck'));
});

test('initTelemetry stays lazy and decoupled from app.ts and validates config first', async () => {
  const handle = await initTelemetry({ serviceName: 'leetkob-api', env: {} });
  assert.equal(handle.enabled, false);
  await handle.shutdown();

  const rootDir = process.cwd();
  const barrelSource = readFileSync(
    path.join(rootDir, 'src/observability/index.ts'),
    'utf8',
  );
  assert.equal(barrelSource.includes('./telemetry.js'), false);

  const appSource = readFileSync(path.join(rootDir, 'src/api/app.ts'), 'utf8');
  assert.equal(appSource.includes('/telemetry'), false);
  assert.equal(appSource.includes('initTelemetry'), false);
  assert.equal(appSource.includes('@opentelemetry/sdk-node'), false);

  const telemetrySource = readFileSync(
    path.join(rootDir, 'src/observability/telemetry.ts'),
    'utf8',
  );
  assert.equal(
    /^\s*import\b[^(\n]*\bfrom\s+['"]@opentelemetry\//m.test(telemetrySource),
    false,
  );

  const serverSource = readFileSync(
    path.join(rootDir, 'src/api/server.ts'),
    'utf8',
  );
  const loadConfigPos = serverSource.indexOf('loadConfig()');
  const initTelemetryPos = serverSource.indexOf('await initTelemetry(');
  const importRuntimePos = serverSource.indexOf("await import('./runtime.js')");
  assert.ok(loadConfigPos !== -1);
  assert.ok(initTelemetryPos > loadConfigPos);
  assert.ok(importRuntimePos > initTelemetryPos);
});
