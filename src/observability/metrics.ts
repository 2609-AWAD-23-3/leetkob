import {
  metrics,
  type Counter,
  type Histogram,
  type MeterProvider,
  type ObservableGauge,
} from '@opentelemetry/api';

export interface QueueMetricsSnapshot {
  readonly depth: number;
  readonly oldestJobAgeSeconds: number;
}

export interface LabSpendMetricSnapshot {
  readonly labId: string;
  readonly spendUsd: number;
  readonly capUsd: number | null;
}

let queueSnapshot: QueueMetricsSnapshot = {
  depth: 0,
  oldestJobAgeSeconds: 0,
};
let labSpendSnapshot: readonly LabSpendMetricSnapshot[] = [];

interface BoundInstruments {
  provider: MeterProvider;
  httpRequestDuration: Histogram;
  queueDepth: ObservableGauge;
  queueOldestAge: ObservableGauge;
  judgeDuration: Histogram;
  modelCallsTotal: Counter;
  modelCallDuration: Histogram;
  verdictsTotal: Counter;
  labSpendUsd: ObservableGauge;
  labCapUsd: ObservableGauge;
  submissionResultLatency: Histogram;
}

let bound: BoundInstruments | null = null;

function ensureInstruments(): BoundInstruments {
  const provider = metrics.getMeterProvider();
  if (bound && bound.provider === provider) {
    return bound;
  }

  const meter = metrics.getMeter('leetkob');

  const httpRequestDuration = meter.createHistogram(
    'http_server_request_duration_seconds',
    {
      description: 'Duration of HTTP requests handled by leetkob-api',
      unit: 's',
      advice: {
        explicitBucketBoundaries: [
          0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10,
        ],
      },
    },
  );
  const queueDepth = meter.createObservableGauge('leetkob_queue_depth', {
    description: 'Number of unfinished jobs in the queue',
  });
  const queueOldestAge = meter.createObservableGauge(
    'leetkob_queue_oldest_job_age_seconds',
    {
      description: 'Age in seconds of the oldest unfinished job in the queue',
      unit: 's',
    },
  );
  const judgeDuration = meter.createHistogram(
    'leetkob_judge_duration_seconds',
    {
      description: 'Duration of sandbox C++ judging in seconds',
      unit: 's',
      advice: {
        explicitBucketBoundaries: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60],
      },
    },
  );
  const modelCallsTotal = meter.createCounter('leetkob_model_calls_total', {
    description: 'Total number of model evaluation calls by outcome and model',
  });
  const modelCallDuration = meter.createHistogram(
    'leetkob_model_call_duration_seconds',
    {
      description: 'Duration of semantic model evaluation calls in seconds',
      unit: 's',
      advice: {
        explicitBucketBoundaries: [0.1, 0.25, 0.5, 1, 2.5, 5, 10, 20, 30, 60],
      },
    },
  );
  const verdictsTotal = meter.createCounter('leetkob_verdicts_total', {
    description: 'Total constraint verdicts emitted by verdict and source',
  });
  const labSpendUsd = meter.createObservableGauge(
    'leetkob_lab_model_spend_usd',
    {
      description: 'Total recorded model spend in USD per lab',
      unit: 'USD',
    },
  );
  const labCapUsd = meter.createObservableGauge('leetkob_lab_model_cap_usd', {
    description: 'Configured model cost cap in USD per lab',
    unit: 'USD',
  });
  const submissionResultLatency = meter.createHistogram(
    'leetkob_submission_result_latency_seconds',
    {
      description:
        'End-to-end latency in seconds from submission receipt to final judge result',
      unit: 's',
      advice: {
        explicitBucketBoundaries: [
          0.5, 1, 2.5, 5, 10, 20, 30, 45, 60, 90, 120, 300, 600,
        ],
      },
    },
  );

  queueDepth.addCallback((observable) => {
    observable.observe(queueSnapshot.depth);
  });
  queueOldestAge.addCallback((observable) => {
    observable.observe(queueSnapshot.oldestJobAgeSeconds);
  });
  labSpendUsd.addCallback((observable) => {
    for (const entry of labSpendSnapshot) {
      observable.observe(entry.spendUsd, { lab_id: entry.labId });
    }
  });
  labCapUsd.addCallback((observable) => {
    for (const entry of labSpendSnapshot) {
      if (entry.capUsd !== null) {
        observable.observe(entry.capUsd, { lab_id: entry.labId });
      }
    }
  });

  bound = {
    provider,
    httpRequestDuration,
    queueDepth,
    queueOldestAge,
    judgeDuration,
    modelCallsTotal,
    modelCallDuration,
    verdictsTotal,
    labSpendUsd,
    labCapUsd,
    submissionResultLatency,
  };
  return bound;
}

export function bindTelemetryMetrics(): void {
  ensureInstruments();
}

export function resetTelemetryMetricsSnapshots(): void {
  queueSnapshot = { depth: 0, oldestJobAgeSeconds: 0 };
  labSpendSnapshot = [];
  bound = null;
}

export function updateQueueMetricsSnapshot(
  snapshot: QueueMetricsSnapshot,
): void {
  ensureInstruments();
  queueSnapshot = {
    depth: Math.max(0, snapshot.depth),
    oldestJobAgeSeconds: Math.max(0, snapshot.oldestJobAgeSeconds),
  };
}

export function updateLabSpendMetricsSnapshot(
  entries: readonly LabSpendMetricSnapshot[],
): void {
  ensureInstruments();
  labSpendSnapshot = entries.map((entry) => ({ ...entry }));
}

export function recordHttpRequestDuration(input: {
  readonly method: string;
  readonly route: string;
  readonly statusCode: number;
  readonly durationSeconds: number;
}): void {
  ensureInstruments().httpRequestDuration.record(
    Math.max(0, input.durationSeconds),
    {
      'http.request.method': input.method,
      'http.route': input.route,
      'http.response.status_code': input.statusCode,
    },
  );
}

export function recordJudgeDuration(input: {
  readonly verdict: string;
  readonly durationSeconds: number;
}): void {
  ensureInstruments().judgeDuration.record(Math.max(0, input.durationSeconds), {
    verdict: input.verdict,
  });
}

export function recordModelCallMetrics(input: {
  readonly outcome: string;
  readonly model: string;
  readonly durationSeconds: number;
}): void {
  const instruments = ensureInstruments();
  const attributes = {
    outcome: input.outcome,
    model: input.model,
  };
  instruments.modelCallsTotal.add(1, attributes);
  instruments.modelCallDuration.record(
    Math.max(0, input.durationSeconds),
    attributes,
  );
}

export function recordVerdictMetric(input: {
  readonly verdict: string;
  readonly source: string;
}): void {
  ensureInstruments().verdictsTotal.add(1, {
    verdict: input.verdict,
    source: input.source,
  });
}

export function recordSubmissionResultLatency(input: {
  readonly status: 'judged' | 'failed';
  readonly latencySeconds: number;
}): void {
  ensureInstruments().submissionResultLatency.record(
    Math.max(0, input.latencySeconds),
    { status: input.status },
  );
}
