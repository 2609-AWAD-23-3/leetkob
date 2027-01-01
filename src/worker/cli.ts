import { writeSync } from 'node:fs';
import type { Store } from '../db/index.js';
import type { PostgresStoreOptions } from '../db/postgres/index.js';
import {
  createLogger,
  type Logger,
  loadTelemetryConfig,
  updateLabSpendMetricsSnapshot,
  updateQueueMetricsSnapshot,
} from '../observability/index.js';
import { initTelemetry } from '../observability/telemetry.js';
import {
  buildPrompt,
  buildResultSchema,
  computeHaikuCostUsd,
  createAnthropicModelClient,
  createSemanticEvaluator,
  DEFAULT_MAX_OUTPUT_TOKENS,
  IDENTITY_PLACEHOLDER,
  MODEL_MAX_RETRIES,
  readModelConfig,
  splitLines,
  type ModelConfig,
} from '../pipeline/model/index.js';
import { DEFAULT_SANDBOX_IMAGE } from '../sandbox/index.js';
import type { Constraint, JudgeVerdict } from '../shared/domain/index.js';
import {
  createSandboxJudgeSubmission,
  createStoreIdentityResolver,
} from './adapters.js';
import {
  createDefaultSubmissionEvaluator,
  createQueueWorker,
  createSimulatedJudgeSubmission,
  DEFAULT_WORKER_LEASE_MS,
  DEFAULT_WORKER_MAX_ATTEMPTS,
  DEFAULT_WORKER_POLL_INTERVAL_MS,
  DEFAULT_WORKER_RETRY_BACKOFF_MS,
} from './runner.js';
import type {
  SubmissionEvaluator,
  WorkerJobContext,
  WorkerStepResult,
} from './types.js';

const SUPPORTED_VERDICTS = new Set<JudgeVerdict>([
  'AC',
  'WA',
  'TLE',
  'MLE',
  'RE',
  'CE',
]);

export interface WorkerProcessConfig {
  readonly connectionString: string;
  readonly schema?: string | undefined;
  readonly workerId?: string | undefined;
  readonly leaseMs: number;
  readonly maxAttempts: number;
  readonly pollIntervalMs: number;
  readonly retryBackoffMs: number;
  readonly maxJobs?: number | undefined;
  readonly exitWhenIdle: boolean;
  readonly clockIso?: string | undefined;
  readonly sandboxImage: string;
  readonly dockerCommand: string;
  readonly modelConfig?: ModelConfig | undefined;
  readonly allowSimulatedJudge: boolean;
  readonly simulateCrashAfterClaim: boolean;
  readonly simulateFailError?: string | undefined;
  readonly simulateJudgeVerdict?: JudgeVerdict | undefined;
  readonly simulateEvalDelayMs?: number | undefined;
  readonly modelCallJournalPath?: string | undefined;
}

export interface WorkerProcessRunResult {
  readonly workerId: string;
  readonly results: readonly WorkerStepResult[];
}

function parseOptionalPositiveInt(
  raw: string | undefined,
  name: string,
): number | undefined {
  if (raw === undefined || raw.trim() === '') {
    return undefined;
  }
  if (!/^[0-9]+$/.test(raw.trim())) {
    throw new TypeError(`${name} must be a positive integer`);
  }
  const value = Number(raw.trim());
  if (!Number.isInteger(value) || value <= 0) {
    throw new TypeError(`${name} must be a positive integer`);
  }
  return value;
}

function parseOptionalNonNegativeInt(
  raw: string | undefined,
  name: string,
): number | undefined {
  if (raw === undefined || raw.trim() === '') {
    return undefined;
  }
  if (!/^[0-9]+$/.test(raw.trim())) {
    throw new TypeError(`${name} must be a non-negative integer`);
  }
  const value = Number(raw.trim());
  if (!Number.isInteger(value) || value < 0) {
    throw new TypeError(`${name} must be a non-negative integer`);
  }
  return value;
}

export function loadWorkerProcessConfig(
  env: NodeJS.ProcessEnv = process.env,
): WorkerProcessConfig {
  const connectionString = env.DATABASE_URL ?? env.TEST_DATABASE_URL ?? '';
  if (!connectionString.trim()) {
    throw new Error(
      'DATABASE_URL or TEST_DATABASE_URL must be set to start the queue worker',
    );
  }

  const schema = env.DATABASE_SCHEMA?.trim() || undefined;
  const workerId = env.WORKER_ID?.trim() || undefined;
  const leaseMs =
    parseOptionalPositiveInt(env.WORKER_LEASE_MS, 'WORKER_LEASE_MS') ??
    DEFAULT_WORKER_LEASE_MS;
  const maxAttempts =
    parseOptionalPositiveInt(env.WORKER_MAX_ATTEMPTS, 'WORKER_MAX_ATTEMPTS') ??
    DEFAULT_WORKER_MAX_ATTEMPTS;
  const pollIntervalMs =
    parseOptionalPositiveInt(
      env.WORKER_POLL_INTERVAL_MS,
      'WORKER_POLL_INTERVAL_MS',
    ) ?? DEFAULT_WORKER_POLL_INTERVAL_MS;
  const retryBackoffMs =
    parseOptionalNonNegativeInt(
      env.WORKER_RETRY_BACKOFF_MS,
      'WORKER_RETRY_BACKOFF_MS',
    ) ?? DEFAULT_WORKER_RETRY_BACKOFF_MS;
  const maxJobs = parseOptionalPositiveInt(
    env.WORKER_MAX_JOBS,
    'WORKER_MAX_JOBS',
  );
  const exitWhenIdle =
    env.WORKER_EXIT_WHEN_IDLE === '1' || env.WORKER_EXIT_WHEN_IDLE === 'true';

  const clockIso = env.WORKER_CLOCK_ISO?.trim() || undefined;
  if (clockIso !== undefined && !Number.isFinite(Date.parse(clockIso))) {
    throw new TypeError('WORKER_CLOCK_ISO must be a valid ISO timestamp');
  }

  const allowSimulatedJudge =
    env.WORKER_ALLOW_SIMULATED_JUDGE === '1' ||
    env.WORKER_ALLOW_SIMULATED_JUDGE === 'true';
  const simulateCrashAfterClaim =
    env.WORKER_SIMULATE_CRASH_AFTER_CLAIM === '1' ||
    env.WORKER_SIMULATE_CRASH_AFTER_CLAIM === 'true';
  const simulateFailError = env.WORKER_SIMULATE_FAIL_ERROR?.trim() || undefined;

  const rawSimulateVerdict = env.WORKER_SIMULATE_JUDGE_VERDICT?.trim();
  let simulateJudgeVerdict: JudgeVerdict | undefined;
  if (rawSimulateVerdict !== undefined && rawSimulateVerdict !== '') {
    const candidate = rawSimulateVerdict as JudgeVerdict;
    if (!SUPPORTED_VERDICTS.has(candidate)) {
      throw new TypeError(
        'WORKER_SIMULATE_JUDGE_VERDICT must be one of AC, WA, TLE, MLE, RE, CE',
      );
    }
    if (!allowSimulatedJudge) {
      throw new Error(
        'WORKER_SIMULATE_JUDGE_VERDICT requires WORKER_ALLOW_SIMULATED_JUDGE=1 (explicit test simulation mode)',
      );
    }
    simulateJudgeVerdict = candidate;
  }

  const sandboxImage = env.SANDBOX_IMAGE?.trim() || DEFAULT_SANDBOX_IMAGE;
  const dockerCommand = env.DOCKER_COMMAND?.trim() || 'docker';

  let modelConfig: ModelConfig | undefined;
  if (
    !simulateCrashAfterClaim &&
    simulateFailError === undefined &&
    (!allowSimulatedJudge || simulateJudgeVerdict === undefined)
  ) {
    modelConfig = readModelConfig(env);
  }

  const simulateEvalDelayMs = parseOptionalPositiveInt(
    env.WORKER_SIMULATE_EVAL_DELAY_MS,
    'WORKER_SIMULATE_EVAL_DELAY_MS',
  );
  const modelCallJournalPath =
    env.WORKER_MODEL_CALL_JOURNAL_PATH?.trim() || undefined;

  return {
    connectionString,
    schema,
    workerId,
    leaseMs,
    maxAttempts,
    pollIntervalMs,
    retryBackoffMs,
    maxJobs,
    exitWhenIdle,
    clockIso,
    sandboxImage,
    dockerCommand,
    modelConfig,
    allowSimulatedJudge,
    simulateCrashAfterClaim,
    simulateFailError,
    simulateJudgeVerdict,
    simulateEvalDelayMs,
    modelCallJournalPath,
  };
}

export function estimateWorkerModelCallCostUsd(
  context: WorkerJobContext,
  constraints: readonly Constraint[],
): number {
  const code = context.submission.code;
  const lineCount = splitLines(code).length;
  const prompt = buildPrompt({
    statement: context.lab.statement,
    constraints,
    sanitizedCode: '',
  });
  const schema = buildResultSchema(
    constraints.map((constraint) => constraint.id),
  );
  // Estimate one token per UTF-8 byte, allowing for identity replacement,
  // line numbers, JSON escaping and provider message framing.
  const sourceBytes =
    Buffer.byteLength(JSON.stringify(code), 'utf8') *
    IDENTITY_PLACEHOLDER.length;
  const lineNumberBytes = lineCount * (String(lineCount).length + 4);
  const promptBytes = Buffer.byteLength(
    JSON.stringify({ system: prompt.system, user: prompt.user, schema }),
    'utf8',
  );
  const inputTokens = Math.min(
    1_000_000,
    promptBytes + sourceBytes + lineNumberBytes + 1024,
  );
  return (
    computeHaikuCostUsd(inputTokens, DEFAULT_MAX_OUTPUT_TOKENS) *
    (1 + MODEL_MAX_RETRIES)
  );
}

export function buildProcessEvaluator(
  config: WorkerProcessConfig,
  store: Pick<
    Store,
    | 'getUserProfile'
    | 'getSubmission'
    | 'reserveLabModelBudget'
    | 'releaseLabModelBudget'
  >,
  logger: Logger,
  {
    createSandboxJudge = createSandboxJudgeSubmission,
    createModelClient = createAnthropicModelClient,
  }: {
    createSandboxJudge?: typeof createSandboxJudgeSubmission;
    createModelClient?: typeof createAnthropicModelClient;
  } = {},
): SubmissionEvaluator {
  const realEvaluator =
    config.modelConfig !== undefined
      ? createDefaultSubmissionEvaluator({
          judgeSubmission: createSandboxJudge({
            imageTag: config.sandboxImage,
            dockerCommand: config.dockerCommand,
          }),
          evaluateSemanticConstraints: createSemanticEvaluator({
            client: createModelClient(config.modelConfig),
            timeoutMs: config.modelConfig.timeoutMs,
            getIdentity: createStoreIdentityResolver(store),
          }),
          labBudgetStore: store,
          estimateModelCallCostUsd: estimateWorkerModelCallCostUsd,
          budgetLeaseMs: config.leaseMs,
          logger,
        })
      : null;

  const simulatedEvaluator =
    config.allowSimulatedJudge && config.simulateJudgeVerdict !== undefined
      ? createDefaultSubmissionEvaluator({
          judgeSubmission: createSimulatedJudgeSubmission(
            config.simulateJudgeVerdict,
          ),
          logger,
        })
      : null;

  const defaultEvaluator = realEvaluator ?? simulatedEvaluator;

  return async (context) => {
    if (config.simulateEvalDelayMs !== undefined) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, config.simulateEvalDelayMs);
        timer.unref();
      });
    }

    if (config.simulateCrashAfterClaim) {
      writeSync(
        1,
        `${JSON.stringify({
          event: 'crash_after_claim',
          jobId: context.job.id,
          submissionId: context.submission.id,
          leaseToken: context.job.leaseToken,
          attempts: context.job.attempts,
        })}\n`,
      );
      process.exit(137);
    }

    if (config.simulateFailError !== undefined) {
      throw new Error(config.simulateFailError);
    }

    if (!defaultEvaluator) {
      throw new Error(
        'Queue worker requires a real judge adapter; simulated judging is disabled',
      );
    }

    return defaultEvaluator(context);
  };
}

export async function runWorkerProcess(
  env: NodeJS.ProcessEnv = process.env,
): Promise<WorkerProcessRunResult> {
  const telemetryConfig = loadTelemetryConfig('leetkob-worker', env);
  const config = loadWorkerProcessConfig(env);
  // Initialize OpenTelemetry before importing Postgres so pg instrumentation patches apply.
  const telemetry = await initTelemetry({ serviceName: 'leetkob-worker', env });
  const logger = createLogger({
    service: 'leetkob-worker',
    level: telemetryConfig.logLevel,
    // Write CLI logs to stderr so stdout remains clean for explicit process events.
    destination: process.stderr,
  });
  const { createPostgresStore } = await import('../db/postgres/index.js');
  const storeOptions: PostgresStoreOptions = {
    connectionString: config.connectionString,
  };
  if (config.schema !== undefined) {
    storeOptions.schema = config.schema;
  }
  if (config.clockIso !== undefined) {
    const fixedTimeMs = Date.parse(config.clockIso);
    storeOptions.clock = () => new Date(fixedTimeMs);
  }

  const { store, ready } = createPostgresStore(storeOptions);
  let metricsTimer: NodeJS.Timeout | null = null;
  const refreshMetrics = async (): Promise<void> => {
    try {
      if (store.getQueueMetrics) {
        updateQueueMetricsSnapshot(await store.getQueueMetrics());
      }
      if (store.listLabSpendMetrics) {
        updateLabSpendMetricsSnapshot(await store.listLabSpendMetrics());
      }
    } catch (error) {
      logger.warn(
        {
          event: 'worker.metrics_poll_failed',
          error: error instanceof Error ? error.message : String(error),
        },
        'Failed to refresh queue and lab spend metrics',
      );
    }
  };
  try {
    await ready;
    await refreshMetrics();
    metricsTimer = setInterval(() => {
      void refreshMetrics();
    }, 15_000);
    metricsTimer.unref();

    const worker = createQueueWorker({
      store,
      workerId: config.workerId,
      leaseMs: config.leaseMs,
      maxAttempts: config.maxAttempts,
      pollIntervalMs: config.pollIntervalMs,
      retryBackoffMs: config.retryBackoffMs,
      modelCallJournalPath: config.modelCallJournalPath,
      evaluator: buildProcessEvaluator(config, store, logger),
      logger,
      onError: (error) => {
        logger.error(
          {
            event: 'worker.error',
            error: error instanceof Error ? error.message : String(error),
          },
          'Worker error',
        );
      },
    });

    if (config.exitWhenIdle || config.maxJobs !== undefined) {
      const results = await worker.drain(
        config.maxJobs !== undefined ? { maxJobs: config.maxJobs } : undefined,
      );
      await refreshMetrics();
      return {
        workerId: worker.workerId,
        results,
      };
    }

    await new Promise<void>((resolve) => {
      let stopping = false;
      const shutdown = (): void => {
        if (stopping) {
          return;
        }
        stopping = true;
        process.removeListener('SIGINT', shutdown);
        process.removeListener('SIGTERM', shutdown);
        void worker.stop().then(resolve, resolve);
      };
      process.once('SIGINT', shutdown);
      process.once('SIGTERM', shutdown);
      worker.start();
    });

    return {
      workerId: worker.workerId,
      results: [],
    };
  } finally {
    if (metricsTimer) {
      clearInterval(metricsTimer);
    }
    await store.close();
    await telemetry.shutdown();
  }
}
