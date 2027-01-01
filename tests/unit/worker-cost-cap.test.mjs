// PA04-T03 (G4): mỗi lab có cap chi phí model (`modelCostCapUsd`). Khi chạm cap,
// worker không gọi model nữa; các constraint semantic thành `unsure`/`cost_cap` kèm lý do
// hiển thị cho TA trong review queue; nhiều worker chạy song song không vượt cap.
// Lệnh checker (CI, held-out) không áp cap theo lab. Test dùng model giả, không network.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInMemoryStore,
  createStoreSeed,
  STORE_FIXTURE_OPENS_AT,
} from '../../dist/db/index.js';
import { runChecker } from '../../dist/cli/run.js';
import { createLogger } from '../../dist/observability/logger.js';
import {
  buildProcessEvaluator,
  estimateWorkerModelCallCostUsd,
  loadWorkerProcessConfig,
} from '../../dist/worker/cli.js';
import {
  createSemanticEvaluator,
  ModelProviderError,
} from '../../dist/pipeline/model/index.js';
import {
  createDefaultSubmissionEvaluator,
  createQueueWorker,
  createSimulatedJudgeSubmission,
} from '../../dist/worker/index.js';
import {
  createFakeModel,
  okCompletion,
  result,
} from '../support/model-fakes.mjs';

const OPEN_MS = Date.parse(STORE_FIXTURE_OPENS_AT) + 60_000;
const FUTURE_DEADLINE = '2027-01-01T00:00:00.000Z';

function makeClock(initialMs = OPEN_MS) {
  let nowMs = initialMs;
  return {
    clock: () => new Date(nowMs),
    advance(ms) {
      nowMs += ms;
    },
  };
}

function makeCostEvaluator(model, store) {
  return createSemanticEvaluator({
    client: model,
    timeoutMs: 5_000,
    getIdentity: async (submission) => {
      const saved = await store.getSubmission(submission.id);
      if (!saved) return [];
      const user = await store.getUser(saved.studentId);
      return user ? [user.displayName, user.username] : [];
    },
  });
}

async function createCappedLab(store, modelCostCapUsd) {
  return store.createLab({
    classId: 'class-1',
    title: 'G4 cost cap lab',
    statement: 'Read n integers and print them sorted.',
    opensAt: STORE_FIXTURE_OPENS_AT,
    deadline: FUTURE_DEADLINE,
    limits: { cpuTimeMs: 1000, memoryMb: 256 },
    tests: [{ id: 't1', input: '3\n3 1 2\n', expectedOutput: '1 2 3\n' }],
    constraints: [
      { id: 'c1', text: 'Do not use `std::sort`.', deduction: 3 },
      { id: 'c2', text: 'Implement merge sort yourself.', deduction: 4 },
    ],
    createdBy: 'ta-1',
    modelCostCapUsd,
  });
}

test('G4: low lab cost cap makes subsequent submission unsure/cost_cap with reason in review queue and keeps hard rules', async () => {
  const { clock, advance } = makeClock();
  const { store } = createInMemoryStore({ seed: createStoreSeed(), clock });
  const lab = await createCappedLab(store, 0.0006);

  const s1 = await store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'int main() { return 0; }\n',
  });
  advance(1_000);
  const s2 = await store.submit({
    labId: lab.id,
    studentId: 'student-2',
    code: '#include <algorithm>\nint main() { int a[2]{2,1}; std::sort(a, a + 2); return 0; }\n',
  });

  // 2000 input + 500 output = $0.00045
  const model = createFakeModel(() =>
    okCompletion([result('c2', 'pass')], {
      inputTokens: 2000,
      outputTokens: 500,
    }),
  );

  const worker = createQueueWorker({
    store,
    workerId: 'g4-worker',
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: makeCostEvaluator(model, store),
    estimatedModelCallCostUsd: 0.0005,
  });

  const first = await worker.runOnce();
  assert.equal(first.outcome, 'completed');
  assert.equal(model.calls.length, 1);

  const second = await worker.runOnce();
  assert.equal(second.outcome, 'completed');
  assert.equal(model.calls.length, 1);

  const s2Verdicts = await store.listVerdicts(s2.id);
  const c1 = s2Verdicts.find((v) => v.constraintId === 'c1');
  const c2 = s2Verdicts.find((v) => v.constraintId === 'c2');
  assert.equal(c1?.verdict, 'violation');
  assert.equal(c1?.source, 'hard_rule');
  assert.equal(c2?.verdict, 'unsure');
  assert.equal(c2?.unsureCause, 'cost_cap');
  assert.deepEqual(c2?.evidence, []);
  assert.match(c2?.reason ?? '', /cost cap/i);

  const queue = await store.listReviewQueue(lab.id);
  const item = queue.find(
    (entry) => entry.submissionId === s2.id && entry.constraintId === 'c2',
  );
  assert.equal(item?.verdict, 'unsure');
  assert.equal(item?.unsureCause, 'cost_cap');
  assert.match(item?.reason ?? '', /cost cap/i);
  assert.equal((await store.listModelCalls(s1.id)).length, 1);
  assert.equal((await store.listModelCalls(s2.id)).length, 0);
});

test('G4: worker reserves the production quote before low-cap dispatch, then releases unused headroom', async () => {
  const { clock, advance } = makeClock();
  const { store } = createInMemoryStore({ seed: createStoreSeed(), clock });
  const lowCapLab = await createCappedLab(store, 0.0006);
  const fundedLab = await createCappedLab(store, 0.011);
  const submit = async (lab, studentId) => {
    advance(1_000);
    return store.submit({
      labId: lab.id,
      studentId,
      code: 'int main() { return 0; }',
    });
  };
  const blocked = await submit(lowCapLab, 'student-1');
  const first = await submit(fundedLab, 'student-1');
  const second = await submit(fundedLab, 'student-2');
  const model = createFakeModel(() =>
    okCompletion([result('c2', 'pass')], {
      inputTokens: 2000,
      outputTokens: 1000,
    }),
  );
  const worker = createQueueWorker({
    store,
    workerId: 'g4-production-budget',
    evaluator: createDefaultSubmissionEvaluator({
      judgeSubmission: createSimulatedJudgeSubmission('AC'),
      evaluateSemanticConstraints: makeCostEvaluator(model, store),
      labBudgetStore: store,
      estimateModelCallCostUsd: estimateWorkerModelCallCostUsd,
    }),
  });

  assert.equal((await worker.runOnce()).outcome, 'completed');
  assert.equal(model.calls.length, 0);
  assert.equal((await store.listModelCalls(blocked.id)).length, 0);
  const blockedVerdict = (await store.listVerdicts(blocked.id)).find(
    (verdict) => verdict.constraintId === 'c2',
  );
  assert.equal(blockedVerdict?.unsureCause, 'cost_cap');
  assert.match(blockedVerdict?.reason ?? '', /needed of \$0\.000600 cap/);

  for (const submission of [first, second]) {
    assert.equal((await worker.runOnce()).outcome, 'completed');
    const charges = await store.listModelCalls(submission.id);
    assert.deepEqual(
      charges.map((charge) => charge.costUsd),
      [0.0007],
    );
  }
  assert.equal(model.calls.length, 2);
});

for (const { name, cap } of [
  { name: 'CLI keeps the production budget quote', cap: 0.0006 },
  { name: 'CLI reserves headroom for SDK retries', cap: 0.005 },
]) {
  test(`G4: ${name}`, async () => {
    const { clock } = makeClock();
    const { store } = createInMemoryStore({ seed: createStoreSeed(), clock });
    const lab = await createCappedLab(store, cap);
    const submission = await store.submit({
      labId: lab.id,
      studentId: 'student-1',
      code: 'int main() { return 0; }',
    });
    const model = createFakeModel(() =>
      okCompletion([result('c2', 'pass')], {
        inputTokens: 2000,
        outputTokens: 1000,
      }),
    );
    const logs = [];
    const logger = createLogger({
      service: 'leetkob-worker',
      destination: {
        write(line) {
          logs.push(JSON.parse(line));
          return true;
        },
      },
    });
    const config = loadWorkerProcessConfig({
      DATABASE_URL: 'postgres://localhost/fixture',
      MODEL_API_KEY: 'sk-test-only-placeholder',
    });
    const worker = createQueueWorker({
      store,
      workerId: 'g4-cli-budget',
      evaluator: buildProcessEvaluator(config, store, logger, {
        createSandboxJudge: () => createSimulatedJudgeSubmission('AC'),
        createModelClient: () => model,
      }),
    });

    assert.equal((await worker.runOnce()).outcome, 'completed');
    assert.equal(model.calls.length, 0);
    assert.deepEqual(await store.listModelCalls(submission.id), []);

    const semantic = (await store.listVerdicts(submission.id)).find(
      (verdict) => verdict.constraintId === 'c2',
    );
    assert.equal(semantic?.verdict, 'unsure');
    assert.equal(semantic?.unsureCause, 'cost_cap');

    const event = logs.find((entry) => entry.event === 'hard_rules.evaluated');
    assert.equal(event?.submissionId, submission.id);
    assert.equal(event?.modelCallSkipped, true);
    assert.equal(event?.modelCallSkipReason, 'cost_cap');
  });
}

test('G4: zero cost cap skips the model from the first submission and marks semantic constraints unsure/cost_cap', async () => {
  const { clock } = makeClock();
  const { store } = createInMemoryStore({ seed: createStoreSeed(), clock });
  const lab = await createCappedLab(store, 0);

  const sub = await store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'int main() { return 0; }\n',
  });

  const model = createFakeModel(() => okCompletion([result('c2', 'pass')]));
  const logs = [];
  const logger = createLogger({
    service: 'leetkob-worker',
    destination: {
      write(line) {
        logs.push(JSON.parse(line));
        return true;
      },
    },
  });
  const worker = createQueueWorker({
    store,
    workerId: 'g4-zero-cap',
    logger,
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: makeCostEvaluator(model, store),
    estimatedModelCallCostUsd: 0.0005,
  });

  const step = await worker.runOnce();
  assert.equal(step.outcome, 'completed');
  assert.equal(model.calls.length, 0);
  const decision = logs.find((log) => log.event === 'hard_rules.evaluated');
  assert.equal(decision?.modelCallSkipped, true);
  assert.equal(decision?.modelCallSkipReason, 'cost_cap');
  assert.deepEqual(decision?.deferredToModel, []);

  const verdicts = await store.listVerdicts(sub.id);
  assert.equal(verdicts.find((v) => v.constraintId === 'c1')?.verdict, 'pass');
  const c2 = verdicts.find((v) => v.constraintId === 'c2');
  assert.equal(c2?.verdict, 'unsure');
  assert.equal(c2?.unsureCause, 'cost_cap');
  assert.match(c2?.reason ?? '', /cost cap/i);
});

test('G4: two concurrent workers cannot exceed the lab cost cap', async () => {
  const { clock, advance } = makeClock();
  const { store } = createInMemoryStore({ seed: createStoreSeed(), clock });
  const lab = await createCappedLab(store, 0.0008);

  const s1 = await store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'int main() { return 0; }\n',
  });
  advance(1_000);
  const s2 = await store.submit({
    labId: lab.id,
    studentId: 'student-2',
    code: 'int main() { return 1; }\n',
  });

  const model = createFakeModel(
    () =>
      new Promise((resolve) => {
        setTimeout(
          () =>
            resolve(
              okCompletion([result('c2', 'pass')], {
                inputTokens: 2000,
                outputTokens: 500,
              }),
            ),
          40,
        );
      }),
  );

  const evaluator = makeCostEvaluator(model, store);
  const w1 = createQueueWorker({
    store,
    workerId: 'concurrent-1',
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: evaluator,
    estimatedModelCallCostUsd: 0.0005,
  });
  const w2 = createQueueWorker({
    store,
    workerId: 'concurrent-2',
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: evaluator,
    estimatedModelCallCostUsd: 0.0005,
  });

  const [r1, r2] = await Promise.all([w1.runOnce(), w2.runOnce()]);
  assert.equal(r1.outcome, 'completed');
  assert.equal(r2.outcome, 'completed');
  assert.equal(model.calls.length, 1);

  const calls = [
    ...(await store.listModelCalls(s1.id)),
    ...(await store.listModelCalls(s2.id)),
  ];
  assert.equal(calls.length, 1);
  const totalCost = calls.reduce((sum, entry) => sum + entry.costUsd, 0);
  assert.ok(totalCost <= 0.0008);

  const allC2 = [
    (await store.listVerdicts(s1.id)).find((v) => v.constraintId === 'c2'),
    (await store.listVerdicts(s2.id)).find((v) => v.constraintId === 'c2'),
  ];
  assert.equal(allC2.filter((v) => v?.verdict === 'pass').length, 1);
  assert.equal(
    allC2.filter((v) => v?.verdict === 'unsure' && v.unsureCause === 'cost_cap')
      .length,
    1,
  );
});

test('G4: failed model call releases its budget reservation so a retry can use the budget', async () => {
  const { clock } = makeClock();
  const { store } = createInMemoryStore({ seed: createStoreSeed(), clock });
  const lab = await createCappedLab(store, 0.0006);

  const sub = await store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'int main() { return 0; }\n',
  });

  let attempt = 0;
  const model = createFakeModel(() => {
    attempt += 1;
    if (attempt === 1) {
      throw new ModelProviderError('upstream 503', {
        status: 503,
        retryable: true,
      });
    }
    return okCompletion([result('c2', 'pass')], {
      inputTokens: 2000,
      outputTokens: 500,
    });
  });

  const worker = createQueueWorker({
    store,
    workerId: 'g4-retry',
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: makeCostEvaluator(model, store),
    estimatedModelCallCostUsd: 0.0005,
  });

  const first = await worker.runOnce();
  assert.equal(first.outcome, 'failed');
  assert.equal(first.willRetry, true);

  const second = await worker.runOnce();
  assert.equal(second.outcome, 'completed');
  assert.equal(model.calls.length, 2);

  const c2 = (await store.listVerdicts(sub.id)).find(
    (v) => v.constraintId === 'c2',
  );
  assert.equal(c2?.verdict, 'pass');
});

test('G4: checker CLI runChecker does not apply per-lab cost caps', async () => {
  const model = createFakeModel(() =>
    okCompletion([result('c2', 'pass')], {
      inputTokens: 2000,
      outputTokens: 500,
    }),
  );
  const resultSet = await runChecker({
    modelOff: false,
    model: { client: model, timeoutMs: 5_000 },
    problems: [
      {
        id: 'sort',
        statement: 'Sort numbers.',
        constraints: [
          { id: 'c1', text: 'Do not use `std::sort`.', deduction: 3 },
          { id: 'c2', text: 'Implement merge sort yourself.', deduction: 4 },
        ],
        solutions: [
          { id: 'sort/s01', code: 'int main() { return 0; }\n' },
          { id: 'sort/s02', code: 'int main() { return 1; }\n' },
        ],
      },
    ],
  });
  assert.equal(model.calls.length, 2);
  assert.equal(
    resultSet.predictions.filter(
      (p) => p.constraint === 'c2' && p.verdict === 'pass',
    ).length,
    2,
  );
});

test('G4 regression: renewLease keeps budget reservation alive past initial leaseMs', async () => {
  const { clock, advance } = makeClock();
  const { store } = createInMemoryStore({ seed: createStoreSeed(), clock });
  const lab = await createCappedLab(store, 0.0006);

  const s1 = await store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'int main() { return 0; }\n',
  });
  advance(1_000);
  const s2 = await store.submit({
    labId: lab.id,
    studentId: 'student-2',
    code: 'int main() { return 1; }\n',
  });

  let signalSlowStarted;
  const slowStarted = new Promise((resolve) => {
    signalSlowStarted = resolve;
  });
  let releaseSlowModel;
  const slowModel = createFakeModel(
    () =>
      new Promise((resolve) => {
        signalSlowStarted();
        releaseSlowModel = resolve;
      }),
  );
  const fastModel = createFakeModel(() =>
    okCompletion([result('c2', 'pass')], {
      inputTokens: 2000,
      outputTokens: 500,
    }),
  );

  let renewW1Lease;
  const slowEval = makeCostEvaluator(slowModel, store);
  const w1 = createQueueWorker({
    store,
    workerId: 'g4-slow-lease',
    leaseMs: 5_000,
    heartbeatIntervalMs: null,
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: async (context, constraints) => {
      renewW1Lease = () => context.renewLease();
      return slowEval(context, constraints);
    },
    estimatedModelCallCostUsd: 0.0005,
  });
  const w2 = createQueueWorker({
    store,
    workerId: 'g4-fast-competitor',
    leaseMs: 5_000,
    heartbeatIntervalMs: null,
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: makeCostEvaluator(fastModel, store),
    estimatedModelCallCostUsd: 0.0005,
  });

  const w1Promise = w1.runOnce();
  await slowStarted;

  // Advance close to initial 5s lease, then renew lease (both job and budget reservation).
  advance(4_000);
  assert.equal(await renewW1Lease(), true);

  // Advance another 3s (7s total > 5s initial leaseMs, still within renewed 9s lease).
  advance(3_000);
  const r2 = await w2.runOnce();
  assert.equal(r2.outcome, 'completed');
  assert.equal(
    fastModel.calls.length,
    0,
    'Worker 2 must not bypass cost cap while Worker 1 lease is renewed',
  );

  const s2c2 = (await store.listVerdicts(s2.id)).find(
    (v) => v.constraintId === 'c2',
  );
  assert.equal(s2c2?.verdict, 'unsure');
  assert.equal(s2c2?.unsureCause, 'cost_cap');

  releaseSlowModel(
    okCompletion([result('c2', 'pass')], {
      inputTokens: 2000,
      outputTokens: 500,
    }),
  );
  const r1 = await w1Promise;
  assert.equal(r1.outcome, 'completed');

  const allCalls = [
    ...(await store.listModelCalls(s1.id)),
    ...(await store.listModelCalls(s2.id)),
  ];
  assert.equal(allCalls.length, 1);
  assert.ok(allCalls[0].costUsd <= 0.0006);
});

test('G4 regression: failed recordModelCall retains reservation until flush succeeds', async () => {
  const { clock, advance } = makeClock();
  const { store } = createInMemoryStore({ seed: createStoreSeed(), clock });
  const lab = await createCappedLab(store, 0.00095);

  const s1 = await store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'int main() { return 0; }\n',
  });
  advance(1_000);
  const s2 = await store.submit({
    labId: lab.id,
    studentId: 'student-2',
    code: 'int main() { return 1; }\n',
  });

  let failRecord = true;
  const baseRecordModelCall = store.recordModelCall.bind(store);
  store.recordModelCall = async (log) => {
    if (failRecord) {
      throw new Error('transient model_calls write failure');
    }
    return baseRecordModelCall(log);
  };

  // 2000 input + 500 output = $0.00045; estimated = $0.0005; cap = $0.00095.
  // While s1's model_call is pending, reserved ($0.0005) + estimated ($0.0005) > $0.00095.
  const model = createFakeModel(() =>
    okCompletion([result('c2', 'pass')], {
      inputTokens: 2000,
      outputTokens: 500,
    }),
  );
  const evaluator = makeCostEvaluator(model, store);
  const w1 = createQueueWorker({
    store,
    workerId: 'g4-pending-1',
    modelCallRetryAttempts: 1,
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: evaluator,
    estimatedModelCallCostUsd: 0.0005,
  });
  const w2 = createQueueWorker({
    store,
    workerId: 'g4-pending-2',
    modelCallRetryAttempts: 1,
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: evaluator,
    estimatedModelCallCostUsd: 0.0005,
  });

  const r1 = await w1.runOnce();
  assert.equal(r1.outcome, 'completed');
  assert.equal(r1.pendingModelCallCount, 1);
  assert.equal(model.calls.length, 1);

  // s2 arrives before s1's model call is persisted: reservation must still block s2.
  const r2 = await w2.runOnce();
  assert.equal(r2.outcome, 'completed');
  assert.equal(
    model.calls.length,
    1,
    'Worker 2 must not call model while Worker 1 model call cost is still pending',
  );
  const s2c2 = (await store.listVerdicts(s2.id)).find(
    (v) => v.constraintId === 'c2',
  );
  assert.equal(s2c2?.verdict, 'unsure');
  assert.equal(s2c2?.unsureCause, 'cost_cap');

  // Once DB write recovers and pending call flushes, actual cost ($0.00045) is recorded
  // and the reservation ($0.0005) is released so a third submission fits under $0.00095.
  failRecord = false;
  const flushed = await w1.flushPendingModelCalls();
  assert.equal(flushed.flushed, 1);
  assert.equal(flushed.remaining, 0);
  assert.equal((await store.listModelCalls(s1.id)).length, 1);

  advance(1_000);
  const s3 = await store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'int main() { return 2; }\n',
  });
  const r3 = await w2.runOnce();
  assert.equal(r3.outcome, 'completed');
  assert.equal(model.calls.length, 2);
  const s3c2 = (await store.listVerdicts(s3.id)).find(
    (v) => v.constraintId === 'c2',
  );
  assert.equal(s3c2?.verdict, 'pass');
});

test('G4 regression: pending budget reservation is renewed across flush retries past leaseMs', async () => {
  const { clock, advance } = makeClock();
  const { store } = createInMemoryStore({ seed: createStoreSeed(), clock });
  const lab = await createCappedLab(store, 0.00095);

  const s1 = await store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'int main() { return 0; }\n',
  });
  advance(1_000);
  const s2 = await store.submit({
    labId: lab.id,
    studentId: 'student-2',
    code: 'int main() { return 1; }\n',
  });

  let failRecord = true;
  const baseRecordModelCall = store.recordModelCall.bind(store);
  store.recordModelCall = async (log) => {
    if (failRecord) {
      throw new Error('persistent model_calls write failure');
    }
    return baseRecordModelCall(log);
  };

  const model = createFakeModel(() =>
    okCompletion([result('c2', 'pass')], {
      inputTokens: 2000,
      outputTokens: 500,
    }),
  );
  const evaluator = makeCostEvaluator(model, store);
  const w1 = createQueueWorker({
    store,
    workerId: 'g4-flush-renew-1',
    leaseMs: 30_000,
    heartbeatIntervalMs: null,
    modelCallRetryAttempts: 1,
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: evaluator,
    estimatedModelCallCostUsd: 0.0005,
  });
  const w2 = createQueueWorker({
    store,
    workerId: 'g4-flush-renew-2',
    leaseMs: 30_000,
    heartbeatIntervalMs: null,
    modelCallRetryAttempts: 1,
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: evaluator,
    estimatedModelCallCostUsd: 0.0005,
  });

  const r1 = await w1.runOnce();
  assert.equal(r1.outcome, 'completed');
  assert.equal(r1.pendingModelCallCount, 1);
  assert.equal(model.calls.length, 1);

  // Advance 20s and attempt flush (still failing) -> reservation lease is renewed for +30s.
  advance(20_000);
  const retryFlush = await w1.flushPendingModelCalls();
  assert.equal(retryFlush.flushed, 0);
  assert.equal(retryFlush.remaining, 1);

  // Advance another 20s (40s total > initial 30s leaseMs): reservation must still block s2.
  advance(20_000);
  const r2 = await w2.runOnce();
  assert.equal(r2.outcome, 'completed');
  assert.equal(
    model.calls.length,
    1,
    'Worker 2 must not call model while Worker 1 model call cost is still pending past initial leaseMs',
  );
  const s2c2 = (await store.listVerdicts(s2.id)).find(
    (v) => v.constraintId === 'c2',
  );
  assert.equal(s2c2?.verdict, 'unsure');
  assert.equal(s2c2?.unsureCause, 'cost_cap');

  failRecord = false;
  const flushed = await w1.flushPendingModelCalls();
  assert.equal(flushed.flushed, 1);
  assert.equal(flushed.remaining, 0);
  assert.equal((await store.listModelCalls(s1.id)).length, 1);

  advance(1_000);
  const s3 = await store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'int main() { return 2; }\n',
  });
  const r3 = await w2.runOnce();
  assert.equal(r3.outcome, 'completed');
  assert.equal(model.calls.length, 2);
  assert.equal(
    (await store.listVerdicts(s3.id)).find((v) => v.constraintId === 'c2')
      ?.verdict,
    'pass',
  );
});

test('G4 regression: failed recordModelCall on retryable provider error retains reservation until flush succeeds', async () => {
  const { clock, advance } = makeClock();
  const { store } = createInMemoryStore({ seed: createStoreSeed(), clock });
  const lab = await createCappedLab(store, 0.0006);

  const s1 = await store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'int main() { return 0; }\n',
  });

  let failRecord = true;
  const baseRecordModelCall = store.recordModelCall.bind(store);
  store.recordModelCall = async (log) => {
    if (failRecord) {
      throw new Error('transient model_calls failure on provider error');
    }
    return baseRecordModelCall(log);
  };

  let callCount = 0;
  const model = createFakeModel(() => {
    callCount += 1;
    if (callCount === 1) {
      throw new ModelProviderError('upstream 503', {
        status: 503,
        retryable: true,
      });
    }
    return okCompletion([result('c2', 'pass')], {
      inputTokens: 2000,
      outputTokens: 500,
    });
  });
  const evaluator = makeCostEvaluator(model, store);
  const w1 = createQueueWorker({
    store,
    workerId: 'g4-err-pending-1',
    modelCallRetryAttempts: 1,
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: evaluator,
    estimatedModelCallCostUsd: 0.0005,
  });
  const w2 = createQueueWorker({
    store,
    workerId: 'g4-err-pending-2',
    modelCallRetryAttempts: 1,
    judgeSubmission: createSimulatedJudgeSubmission('AC'),
    evaluateSemanticConstraints: evaluator,
    estimatedModelCallCostUsd: 0.0005,
  });

  const r1 = await w1.runOnce();
  assert.equal(r1.outcome, 'failed');
  assert.equal(r1.willRetry, true);
  assert.equal(r1.pendingModelCallCount, 1);
  assert.equal(model.calls.length, 1);

  // Worker 2 picks up the requeued job immediately while s1's provider-error log is still unrecorded:
  // reservation must remain held so Worker 2 cannot invoke the model again.
  const r2 = await w2.runOnce();
  assert.equal(r2.outcome, 'completed');
  assert.equal(r2.submissionId, s1.id);
  assert.equal(
    model.calls.length,
    1,
    'Worker 2 must not call model while Worker 1 provider-error model call is pending',
  );
  const s1c2 = (await store.listVerdicts(s1.id)).find(
    (v) => v.constraintId === 'c2',
  );
  assert.equal(s1c2?.verdict, 'unsure');
  assert.equal(s1c2?.unsureCause, 'cost_cap');

  // Once flush records s1's failed call ($0), reservation is released so a new submission fits cap.
  failRecord = false;
  const flushed = await w1.flushPendingModelCalls();
  assert.equal(flushed.flushed, 1);
  assert.equal(flushed.remaining, 0);
  assert.equal((await store.listModelCalls(s1.id)).length, 1);

  advance(1_000);
  const s2 = await store.submit({
    labId: lab.id,
    studentId: 'student-2',
    code: 'int main() { return 1; }\n',
  });
  const r3 = await w1.runOnce();
  assert.equal(r3.outcome, 'completed');
  assert.equal(model.calls.length, 2);
  assert.equal(
    (await store.listVerdicts(s2.id)).find((v) => v.constraintId === 'c2')
      ?.verdict,
    'pass',
  );
});
