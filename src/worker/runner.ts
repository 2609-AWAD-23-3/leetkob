import { SpanStatusCode, trace } from '@opentelemetry/api';
import { randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import {
  createLogger,
  extractTraceContext,
  recordJudgeDuration,
  recordModelCallMetrics,
  recordSubmissionResultLatency,
  recordVerdictMetric,
  type Logger,
} from '../observability/index.js';
import { runHardRules } from '../pipeline/hard-rules/index.js';
import {
  ModelConfigError,
  ModelProviderError,
} from '../pipeline/model/errors.js';
import {
  MAX_LAB_MODEL_COST_CAP_USD,
  type JudgeVerdict,
  type NewConstraintVerdict,
  type NewModelCallLog,
} from '../shared/domain/index.js';
import type { LabBudgetReservationResult } from '../db/index.js';
import type {
  DefaultEvaluatorOptions,
  JudgeSubmissionFn,
  LabBudgetStore,
  QueueWorker,
  QueueWorkerOptions,
  SubmissionEvaluator,
  WorkerJobContext,
  WorkerStepResult,
} from './types.js';

export const DEFAULT_WORKER_LEASE_MS = 30_000;
export const DEFAULT_WORKER_MAX_ATTEMPTS = 3;
export const DEFAULT_WORKER_POLL_INTERVAL_MS = 200;
export const DEFAULT_WORKER_RETRY_BACKOFF_MS = 500;
export const DEFAULT_WORKER_MAX_RETRY_BACKOFF_MS = 30_000;
export const DEFAULT_MODEL_CALL_RETRY_ATTEMPTS = 2;
export const DEFAULT_ESTIMATED_MODEL_CALL_COST_USD = 0.0005;

export function computeRetryBackoffMs(
  attempts: number,
  baseMs: number = DEFAULT_WORKER_RETRY_BACKOFF_MS,
  maxMs: number = DEFAULT_WORKER_MAX_RETRY_BACKOFF_MS,
): number {
  if (baseMs <= 0 || maxMs <= 0) {
    return 0;
  }
  const exponent = Math.max(0, attempts - 1);
  return Math.min(maxMs, baseMs * 2 ** exponent);
}

const WORKER_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const workerTracer = trace.getTracer('leetkob-worker');

function requirePositiveInt(value: number, field: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new TypeError(`${field} must be a positive integer`);
  }
  return value;
}

function resolveWorkerId(workerId: string | undefined): string {
  if (workerId === undefined) {
    return `worker-${randomUUID().slice(0, 12)}`;
  }
  if (!WORKER_ID_PATTERN.test(workerId)) {
    throw new TypeError(
      `workerId must match ${WORKER_ID_PATTERN.source} (got "${workerId}")`,
    );
  }
  return workerId;
}

function resolveHeartbeatIntervalMs(
  heartbeatIntervalMs: number | null | undefined,
  leaseMs: number,
): number | null {
  if (heartbeatIntervalMs === null || heartbeatIntervalMs === 0) {
    return null;
  }
  if (heartbeatIntervalMs === undefined) {
    return Math.max(25, Math.floor(leaseMs / 3));
  }
  if (!Number.isFinite(heartbeatIntervalMs) || heartbeatIntervalMs < 0) {
    throw new TypeError(
      'heartbeatIntervalMs must be positive, 0, or null to disable',
    );
  }
  return heartbeatIntervalMs;
}

function resolveJournalPath(journalPath: string | undefined): string | null {
  if (journalPath === undefined) {
    return null;
  }
  const trimmed = journalPath.trim();
  if (!trimmed) {
    throw new TypeError('modelCallJournalPath must be a non-empty string');
  }
  return trimmed;
}

function readPendingJournal(journalPath: string | null): NewModelCallLog[] {
  if (!journalPath || !existsSync(journalPath)) {
    return [];
  }
  const raw = readFileSync(journalPath, 'utf8').trim();
  if (!raw) {
    return [];
  }
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new TypeError(
      `Model call journal at "${journalPath}" must contain a JSON array`,
    );
  }
  return [...(parsed as NewModelCallLog[])];
}

function writePendingJournal(
  journalPath: string | null,
  entries: readonly NewModelCallLog[],
): void {
  if (!journalPath) {
    return;
  }
  if (entries.length === 0) {
    rmSync(journalPath, { force: true });
    return;
  }
  mkdirSync(path.dirname(journalPath), { recursive: true });
  const tmpPath = `${journalPath}.${process.pid}.${randomUUID()}.tmp`;
  writeFileSync(tmpPath, JSON.stringify(entries), 'utf8');
  renameSync(tmpPath, journalPath);
}

/**
 * Explicit simulated judge adapter intended solely for unit/integration tests
 * before PA03-T11 wires the real Docker sandbox runner. Never used by default.
 */
export function createSimulatedJudgeSubmission(
  simulatedVerdict: JudgeVerdict = 'AC',
): JudgeSubmissionFn {
  return async ({ lab }) => {
    if (simulatedVerdict === 'CE') {
      return { verdict: 'CE', tests: [] };
    }
    return {
      verdict: simulatedVerdict,
      tests: lab.tests.map((testCase) => ({
        testId: testCase.id,
        verdict: simulatedVerdict,
      })),
    };
  };
}

function resolveEstimatedModelCallCostUsd(value: number | undefined): number {
  const resolved = value ?? DEFAULT_ESTIMATED_MODEL_CALL_COST_USD;
  if (
    typeof resolved !== 'number' ||
    !Number.isFinite(resolved) ||
    resolved < 0 ||
    resolved > MAX_LAB_MODEL_COST_CAP_USD
  ) {
    throw new TypeError(
      `estimatedModelCallCostUsd must be finite and in [0, ${MAX_LAB_MODEL_COST_CAP_USD}]`,
    );
  }
  return resolved;
}

function formatCostCapReason(
  reservation: LabBudgetReservationResult,
  estimatedCostUsd: number,
): string {
  return (
    `Lab model cost cap reached ($${reservation.spentUsd.toFixed(6)} spent, ` +
    `$${reservation.reservedUsd.toFixed(6)} already reserved, ` +
    `$${estimatedCostUsd.toFixed(6)} needed of $${reservation.capUsd.toFixed(6)} cap); ` +
    'semantic evaluation skipped for TA review.'
  );
}

async function releaseLabBudgetSafely(
  budgetStore: LabBudgetStore | undefined,
  reservationId: string | null,
  onError?: (error: unknown) => void,
): Promise<void> {
  if (!budgetStore || !reservationId) {
    return;
  }
  try {
    await budgetStore.releaseLabModelBudget(reservationId);
  } catch (error) {
    onError?.(error);
  }
}

export function createDefaultSubmissionEvaluator(
  options: DefaultEvaluatorOptions,
): SubmissionEvaluator {
  if (typeof options?.judgeSubmission !== 'function') {
    throw new Error(
      'Submission evaluator requires an explicit judgeSubmission; simulated judging is disabled by default',
    );
  }
  const { judgeSubmission, labBudgetStore } = options;
  const estimatedCostUsd = resolveEstimatedModelCallCostUsd(
    options.estimatedModelCallCostUsd,
  );
  const budgetLeaseMs = requirePositiveInt(
    options.budgetLeaseMs ?? DEFAULT_WORKER_LEASE_MS,
    'budgetLeaseMs',
  );

  return async (context: WorkerJobContext) => {
    const judgeStart = performance.now();
    // FAQ-07 keeps tests immutable after intake. A constraint recheck
    // reuses the original AC and only evaluates missing constraints.
    const judgeResult =
      context.submission.judgeResult?.verdict === 'AC'
        ? context.submission.judgeResult
        : await workerTracer.startActiveSpan(
            'sandbox.judge',
            {
              attributes: {
                'leetkob.submission_id': context.submission.id,
                'leetkob.lab_id': context.lab.id,
              },
            },
            async (span) => {
              try {
                const result = await judgeSubmission(context);
                span.setAttributes({
                  'leetkob.judge_verdict': result.verdict,
                  'leetkob.test_count': result.tests.length,
                });
                return result;
              } catch (error) {
                span.recordException(
                  error instanceof Error ? error : new Error(String(error)),
                );
                span.setStatus({ code: SpanStatusCode.ERROR });
                throw error;
              } finally {
                span.end();
              }
            },
          );
    // A reused AC never ran the sandbox.
    if (judgeResult !== context.submission.judgeResult)
      recordJudgeDuration({
        verdict: judgeResult.verdict,
        durationSeconds: (performance.now() - judgeStart) / 1000,
      });
    if (judgeResult.verdict !== 'AC') {
      // Non-AC submissions are neither reviewed nor verified by constraints (FAQ-04).
      return {
        judgeResult,
        verdicts: [],
        modelCalls: [],
      };
    }

    const hardResult = workerTracer.startActiveSpan(
      'hard_rules',
      {
        attributes: {
          'leetkob.submission_id': context.submission.id,
          'leetkob.lab_id': context.lab.id,
        },
      },
      (span) => {
        try {
          const result = runHardRules({
            code: context.submission.code,
            constraints: context.lab.constraints,
          });
          const decidedIds = result.verdicts.map((v) => v.constraintId);
          span.setAttributes({
            'leetkob.hard_rules.decided_count': decidedIds.length,
            'leetkob.hard_rules.decided_constraint_ids': decidedIds.join(','),
          });
          return result;
        } finally {
          span.end();
        }
      },
    );
    options.onHardRulesDecision?.({
      submissionId: context.submission.id,
      labId: context.lab.id,
      decisionLog: hardResult.decisionLog,
    });

    const verdictsByConstraintId = new Map<string, NewConstraintVerdict>();
    for (const hv of hardResult.verdicts) {
      verdictsByConstraintId.set(hv.constraintId, {
        submissionId: context.submission.id,
        constraintId: hv.constraintId,
        verdict: hv.verdict,
        evidence: hv.evidence.map((entry) => ({
          line: entry.line,
          text: entry.text,
        })),
        unsureCause: null,
        reason: null,
        source: 'hard_rule',
      });
    }

    const semanticConstraints = context.lab.constraints.filter(
      (constraint) => !verdictsByConstraintId.has(constraint.id),
    );
    const decidedConstraintIds = [...verdictsByConstraintId.keys()];
    const semanticConstraintIds = semanticConstraints.map((c) => c.id);
    const evaluateSemanticConstraints = options.evaluateSemanticConstraints;
    const shouldEvaluate =
      semanticConstraints.length > 0 &&
      evaluateSemanticConstraints !== undefined;
    let modelCalls: readonly NewModelCallLog[] = [];
    let budgetReservationId: string | null = null;
    let costCapReason: string | null = null;

    if (shouldEvaluate && labBudgetStore !== undefined) {
      const reservationCostUsd = resolveEstimatedModelCallCostUsd(
        options.estimateModelCallCostUsd?.(context, semanticConstraints) ??
          estimatedCostUsd,
      );
      const reservation = await labBudgetStore.reserveLabModelBudget({
        labId: context.lab.id,
        submissionId: context.submission.id,
        estimatedCostUsd: reservationCostUsd,
        leaseMs: budgetLeaseMs,
      });
      budgetReservationId = reservation.reservationId;
      if (budgetReservationId !== null) {
        context.onBudgetReserved?.(budgetReservationId);
      }
      if (!reservation.allowed) {
        costCapReason = formatCostCapReason(reservation, reservationCostUsd);
      }
    }

    options.logger?.info(
      {
        event: 'hard_rules.evaluated',
        submissionId: context.submission.id,
        labId: context.lab.id,
        decidedByHardRule: decidedConstraintIds,
        deferredToModel:
          shouldEvaluate && costCapReason === null ? semanticConstraintIds : [],
        modelCallSkipped: !shouldEvaluate || costCapReason !== null,
        ...(costCapReason === null ? {} : { modelCallSkipReason: 'cost_cap' }),
      },
      'Hard rules evaluated',
    );

    if (shouldEvaluate) {
      if (costCapReason !== null) {
        for (const constraint of semanticConstraints) {
          verdictsByConstraintId.set(constraint.id, {
            submissionId: context.submission.id,
            constraintId: constraint.id,
            verdict: 'unsure',
            evidence: [],
            unsureCause: 'cost_cap',
            reason: costCapReason,
            source: 'model',
          });
        }
      } else {
        try {
          const semanticOutput = await workerTracer.startActiveSpan(
            'model.call',
            {
              attributes: {
                'leetkob.submission_id': context.submission.id,
                'leetkob.lab_id': context.lab.id,
                'leetkob.constraint_ids': semanticConstraintIds.join(','),
              },
            },
            async (span) => {
              const callStart = performance.now();
              try {
                const output = await evaluateSemanticConstraints(
                  context,
                  semanticConstraints,
                );
                const calls = output.modelCalls ?? [];
                const firstCall = calls[0];
                if (firstCall) {
                  const totalIn = calls.reduce(
                    (sum, c) => sum + c.inputTokens,
                    0,
                  );
                  const totalOut = calls.reduce(
                    (sum, c) => sum + c.outputTokens,
                    0,
                  );
                  const totalCost = calls.reduce(
                    (sum, c) => sum + c.costUsd,
                    0,
                  );
                  span.setAttributes({
                    'gen_ai.request.model': firstCall.model,
                    'gen_ai.usage.input_tokens': totalIn,
                    'gen_ai.usage.output_tokens': totalOut,
                    'leetkob.cost_usd': totalCost,
                    'leetkob.outcome': firstCall.outcome,
                  });
                }
                for (const call of calls) {
                  recordModelCallMetrics({
                    outcome: call.outcome,
                    model: call.model,
                    durationSeconds: call.latencyMs / 1000,
                  });
                }
                if (calls.length === 0) {
                  recordModelCallMetrics({
                    outcome: 'ok',
                    model: 'unknown',
                    durationSeconds: (performance.now() - callStart) / 1000,
                  });
                }
                return output;
              } catch (error) {
                if (
                  error instanceof ModelProviderError &&
                  error.modelCall !== undefined
                ) {
                  span.setAttributes({
                    'gen_ai.request.model': error.modelCall.model,
                    'gen_ai.usage.input_tokens': error.modelCall.inputTokens,
                    'gen_ai.usage.output_tokens': error.modelCall.outputTokens,
                    'leetkob.cost_usd': error.modelCall.costUsd,
                    'leetkob.outcome': error.modelCall.outcome,
                  });
                  recordModelCallMetrics({
                    outcome: error.modelCall.outcome,
                    model: error.modelCall.model,
                    durationSeconds: error.modelCall.latencyMs / 1000,
                  });
                } else {
                  recordModelCallMetrics({
                    outcome: 'provider_error',
                    model: 'unknown',
                    durationSeconds: (performance.now() - callStart) / 1000,
                  });
                }
                span.recordException(
                  error instanceof Error ? error : new Error(String(error)),
                );
                span.setStatus({ code: SpanStatusCode.ERROR });
                throw error;
              } finally {
                span.end();
              }
            },
          );
          const semanticIdSet = new Set(semanticConstraints.map((c) => c.id));
          for (const sv of semanticOutput.verdicts) {
            if (
              semanticIdSet.has(sv.constraintId) &&
              !verdictsByConstraintId.has(sv.constraintId)
            ) {
              verdictsByConstraintId.set(sv.constraintId, sv);
            }
          }
          modelCalls = semanticOutput.modelCalls ?? [];
        } catch (error) {
          const workerWillHandlePendingModelCall =
            error instanceof ModelProviderError &&
            error.modelCall !== undefined &&
            context.onBudgetReserved !== undefined;
          if (!workerWillHandlePendingModelCall) {
            await releaseLabBudgetSafely(labBudgetStore, budgetReservationId);
          }
          throw error;
        }
      }
    }

    const verdicts: NewConstraintVerdict[] = [];
    for (const constraint of context.lab.constraints) {
      const decided = verdictsByConstraintId.get(constraint.id);
      if (decided !== undefined) {
        verdicts.push(decided);
      } else {
        verdicts.push({
          submissionId: context.submission.id,
          constraintId: constraint.id,
          verdict: 'unsure',
          evidence: [],
          unsureCause: 'model_unsure',
          reason: 'Semantic model evaluation deferred or unavailable',
          source: 'model',
        });
      }
    }

    return {
      judgeResult,
      verdicts,
      modelCalls,
      ...(budgetReservationId !== null ? { budgetReservationId } : {}),
    };
  };
}

export function createQueueWorker(options: QueueWorkerOptions): QueueWorker {
  const { store } = options;
  const workerId = resolveWorkerId(options.workerId);
  const leaseMs = requirePositiveInt(
    options.leaseMs ?? DEFAULT_WORKER_LEASE_MS,
    'leaseMs',
  );
  const maxAttempts = requirePositiveInt(
    options.maxAttempts ?? DEFAULT_WORKER_MAX_ATTEMPTS,
    'maxAttempts',
  );
  const pollIntervalMs =
    options.pollIntervalMs ?? DEFAULT_WORKER_POLL_INTERVAL_MS;
  if (!Number.isFinite(pollIntervalMs) || pollIntervalMs <= 0) {
    throw new TypeError('pollIntervalMs must be a positive finite number');
  }
  const retryBackoffMs =
    options.retryBackoffMs ?? DEFAULT_WORKER_RETRY_BACKOFF_MS;
  if (!Number.isFinite(retryBackoffMs) || retryBackoffMs < 0) {
    throw new TypeError('retryBackoffMs must be a non-negative finite number');
  }
  const maxRetryBackoffMs =
    options.maxRetryBackoffMs ?? DEFAULT_WORKER_MAX_RETRY_BACKOFF_MS;
  if (!Number.isFinite(maxRetryBackoffMs) || maxRetryBackoffMs < 0) {
    throw new TypeError(
      'maxRetryBackoffMs must be a non-negative finite number',
    );
  }
  const heartbeatIntervalMs = resolveHeartbeatIntervalMs(
    options.heartbeatIntervalMs,
    leaseMs,
  );
  const modelCallRetryAttempts = requirePositiveInt(
    options.modelCallRetryAttempts ?? DEFAULT_MODEL_CALL_RETRY_ATTEMPTS,
    'modelCallRetryAttempts',
  );
  const journalPath = resolveJournalPath(options.modelCallJournalPath);
  const estimatedModelCallCostUsd = resolveEstimatedModelCallCostUsd(
    options.estimatedModelCallCostUsd,
  );
  const labBudgetStore: LabBudgetStore | undefined =
    typeof store.reserveLabModelBudget === 'function' &&
    typeof store.releaseLabModelBudget === 'function'
      ? {
          reserveLabModelBudget: store.reserveLabModelBudget.bind(store),
          releaseLabModelBudget: store.releaseLabModelBudget.bind(store),
          ...(typeof store.extendLabModelBudgetLease === 'function'
            ? {
                extendLabModelBudgetLease:
                  store.extendLabModelBudgetLease.bind(store),
              }
            : {}),
        }
      : undefined;

  if (
    options.evaluator === undefined &&
    options.judgeSubmission === undefined
  ) {
    throw new Error(
      'Queue worker requires an explicit evaluator or judgeSubmission; simulated judging is disabled by default',
    );
  }
  const logger: Logger =
    options.logger ??
    createLogger({ service: 'leetkob-worker', level: 'silent' });
  const evaluator =
    options.evaluator ??
    createDefaultSubmissionEvaluator({
      judgeSubmission: options.judgeSubmission!,
      evaluateSemanticConstraints: options.evaluateSemanticConstraints,
      onHardRulesDecision: options.onHardRulesDecision,
      labBudgetStore,
      estimatedModelCallCostUsd,
      budgetLeaseMs: leaseMs,
      logger,
    });

  const pendingModelCalls: NewModelCallLog[] = readPendingJournal(journalPath);
  // In-memory mapping from reservationId <-> pending model call entries.
  // Limitation: if the worker process restarts while entries remain in pendingJournal,
  // this in-memory map is lost — the journal still flushes on restart, while any orphaned
  // reservation expires naturally after leaseMs.
  const pendingBudgetReleases = new Map<string, Set<NewModelCallLog>>();
  const entryToReservation = new Map<NewModelCallLog, string>();
  const persistPendingModelCalls = (): void => {
    try {
      writePendingJournal(journalPath, pendingModelCalls);
    } catch (error) {
      options.onError?.(error);
    }
  };

  let flushChain: Promise<{
    readonly flushed: number;
    readonly remaining: number;
  }> = Promise.resolve({
    flushed: 0,
    remaining: pendingModelCalls.length,
  });

  const runFlush = async (): Promise<{
    readonly flushed: number;
    readonly remaining: number;
  }> => {
    let flushed = 0;
    let idx = 0;
    while (idx < pendingModelCalls.length) {
      const entry = pendingModelCalls[idx];
      if (!entry) {
        pendingModelCalls.splice(idx, 1);
        continue;
      }
      let recorded = false;
      let lastError: unknown = null;
      for (let attempt = 0; attempt < modelCallRetryAttempts; attempt += 1) {
        try {
          await store.recordModelCall(entry);
          recorded = true;
          break;
        } catch (error) {
          lastError = error;
        }
      }
      if (recorded) {
        pendingModelCalls.splice(idx, 1);
        persistPendingModelCalls();
        flushed += 1;
        const reservationId = entryToReservation.get(entry);
        if (reservationId !== undefined) {
          entryToReservation.delete(entry);
          const entries = pendingBudgetReleases.get(reservationId);
          if (entries !== undefined) {
            entries.delete(entry);
            if (entries.size === 0) {
              pendingBudgetReleases.delete(reservationId);
              await releaseLabBudgetSafely(
                labBudgetStore,
                reservationId,
                options.onError,
              );
            }
          }
        }
      } else {
        options.onError?.(lastError);
        idx += 1;
      }
    }
    if (
      pendingBudgetReleases.size > 0 &&
      labBudgetStore?.extendLabModelBudgetLease !== undefined
    ) {
      for (const reservationId of pendingBudgetReleases.keys()) {
        try {
          const extended = await labBudgetStore.extendLabModelBudgetLease(
            reservationId,
            leaseMs,
          );
          if (!extended) {
            options.onError?.(
              new Error(
                `Pending budget reservation ${reservationId} expired before model call flush succeeded`,
              ),
            );
          }
        } catch (error) {
          options.onError?.(error);
        }
      }
    }
    return {
      flushed,
      remaining: pendingModelCalls.length,
    };
  };

  const flushPendingModelCalls = (): Promise<{
    readonly flushed: number;
    readonly remaining: number;
  }> => {
    const next = flushChain.then(runFlush, runFlush);
    flushChain = next;
    return next;
  };

  const queueModelCallsForFlush = async (
    calls: readonly NewModelCallLog[],
    reservationId: string | null,
  ): Promise<void> => {
    if (calls.length === 0) {
      return;
    }
    if (reservationId !== null) {
      let entries = pendingBudgetReleases.get(reservationId);
      if (!entries) {
        entries = new Set();
        pendingBudgetReleases.set(reservationId, entries);
      }
      for (const call of calls) {
        entries.add(call);
        entryToReservation.set(call, reservationId);
      }
    }
    pendingModelCalls.push(...calls);
    persistPendingModelCalls();
    await flushPendingModelCalls();
  };

  let running = false;
  let loopPromise: Promise<void> | null = null;
  let sleepTimer: NodeJS.Timeout | null = null;
  let wakeSleep: (() => void) | null = null;

  const waitForTimer = (delayMs: number): Promise<void> =>
    new Promise<void>((resolve) => {
      if (!running) {
        resolve();
        return;
      }
      wakeSleep = () => {
        wakeSleep = null;
        if (sleepTimer) {
          clearTimeout(sleepTimer);
          sleepTimer = null;
        }
        resolve();
      };
      // Keep the polling timer referenced while the background loop is active so
      // an idle Postgres pool connection timeout cannot let the worker process exit.
      sleepTimer = setTimeout(() => {
        if (wakeSleep) {
          wakeSleep();
        }
      }, delayMs);
    });

  const waitForNextPoll = (): Promise<void> => waitForTimer(pollIntervalMs);

  const waitForRetryBackoff = async (delayMs: number): Promise<void> => {
    if (options.sleep) {
      await options.sleep(delayMs);
      return;
    }
    await waitForTimer(delayMs);
  };

  const runOnce = async (): Promise<WorkerStepResult> => {
    if (pendingModelCalls.length > 0) {
      await flushPendingModelCalls();
    }

    const job = await store.claim({
      workerId,
      leaseMs,
      maxAttempts,
      // ADR 0004: no worker holds this job any more, so its sample is taken here.
      onExhausted: ({ submittedAt, reentered }) => {
        if (!reentered)
          recordSubmissionResultLatency({
            status: 'failed',
            latencySeconds: (Date.now() - Date.parse(submittedAt)) / 1000,
          });
      },
    });
    if (!job) {
      return { processed: false };
    }
    const claimedAtMs = Date.now();
    const leaseToken = job.leaseToken;
    if (!leaseToken) {
      return {
        processed: true,
        jobId: job.id,
        submissionId: job.submissionId,
        attempts: job.attempts,
        outcome: 'stale_lease',
        error: 'Claimed job did not include a leaseToken',
      };
    }

    const submission = await store.getSubmission(job.submissionId);
    const lab = submission ? await store.getLab(submission.labId) : undefined;
    if (!submission || !lab) {
      const missingError = !submission
        ? `Submission "${job.submissionId}" not found`
        : `Lab "${submission.labId}" not found for submission "${submission.id}"`;
      const failed = await store.fail({
        jobId: job.id,
        leaseToken,
        error: missingError,
        maxAttempts,
      });
      return {
        processed: true,
        jobId: job.id,
        submissionId: job.submissionId,
        attempts: job.attempts,
        outcome: failed ? 'failed' : 'stale_lease',
        error: missingError,
      };
    }

    const parentContext = extractTraceContext(job.traceContext);
    return workerTracer.startActiveSpan(
      'job.process',
      {
        attributes: {
          'leetkob.job_id': job.id,
          'leetkob.submission_id': submission.id,
          'leetkob.lab_id': lab.id,
          'leetkob.attempt': job.attempts,
        },
      },
      parentContext,
      async (jobSpan): Promise<WorkerStepResult> => {
        const processStartPerf = performance.now();
        const submittedMs = Date.parse(submission.submittedAt);
        // ADR 0004: each submission is one SLO sample, from intake to its
        // first final status. Work that re-enters the queue adds none.
        const reentered = job.enqueuedAt !== undefined;
        const enqueuedMs = reentered
          ? Date.parse(job.enqueuedAt!)
          : submittedMs;
        const waitStartMs =
          Number.isFinite(enqueuedMs) && enqueuedMs <= claimedAtMs
            ? enqueuedMs
            : claimedAtMs;
        const waitSpan = workerTracer.startSpan('queue.wait', {
          startTime: waitStartMs,
          attributes: {
            'leetkob.job_id': job.id,
            'leetkob.submission_id': submission.id,
          },
        });
        waitSpan.end(claimedAtMs);

        logger.info(
          {
            event: 'job.claimed',
            jobId: job.id,
            submissionId: submission.id,
            labId: lab.id,
            attempt: job.attempts,
          },
          'Worker claimed job',
        );

        const computeSubmissionLatencySeconds = (): number => {
          const nowMs = Date.now();
          if (Number.isFinite(submittedMs) && nowMs >= submittedMs) {
            return (nowMs - submittedMs) / 1000;
          }
          return (performance.now() - processStartPerf) / 1000;
        };

        const abortController = new AbortController();
        let leaseLost = false;
        let renewalChain: Promise<boolean> = Promise.resolve(true);

        let budgetReservationId: string | null = null;

        const renewLease = (): Promise<boolean> => {
          renewalChain = renewalChain.then(async (stillValid) => {
            if (!stillValid || leaseLost || abortController.signal.aborted) {
              return false;
            }
            try {
              const extended = await store.extendLease({
                jobId: job.id,
                leaseToken,
                leaseMs,
              });
              if (!extended) {
                leaseLost = true;
                abortController.abort(new Error('Worker job lease expired'));
              } else if (
                budgetReservationId !== null &&
                labBudgetStore?.extendLabModelBudgetLease !== undefined
              ) {
                const budgetExtended =
                  await labBudgetStore.extendLabModelBudgetLease(
                    budgetReservationId,
                    leaseMs,
                  );
                if (!budgetExtended) {
                  options.onError?.(
                    new Error(
                      `Budget reservation ${budgetReservationId} expired during lease renewal`,
                    ),
                  );
                }
              }
              return extended;
            } catch (error) {
              options.onError?.(error);
              return true;
            }
          });
          return renewalChain;
        };

        let heartbeatTimer: NodeJS.Timeout | null = null;
        if (heartbeatIntervalMs !== null) {
          heartbeatTimer = setInterval(() => {
            void renewLease();
          }, heartbeatIntervalMs);
          heartbeatTimer.unref();
        }

        const context: WorkerJobContext = {
          job,
          submission,
          lab,
          signal: abortController.signal,
          renewLease,
          onBudgetReserved: (reservationId) => {
            budgetReservationId = reservationId;
          },
        };

        let completed = false;
        let judgeVerdict: JudgeVerdict;
        let verdictCount = 0;
        let evaluatedModelCalls: readonly NewModelCallLog[] = [];

        try {
          let evaluationContext = context;
          if (submission.judgeResult?.verdict === 'AC' && store.listVerdicts) {
            const kept = new Set(
              (await store.listVerdicts(submission.id)).map(
                (v) => v.constraintId,
              ),
            );
            evaluationContext = {
              ...context,
              lab: {
                ...lab,
                constraints: lab.constraints.filter((c) => !kept.has(c.id)),
              },
            };
          }
          const output = await evaluator(evaluationContext);
          budgetReservationId =
            output.budgetReservationId ?? budgetReservationId;
          if (heartbeatTimer) {
            clearInterval(heartbeatTimer);
            heartbeatTimer = null;
          }
          await renewalChain;

          const verdicts =
            output.judgeResult.verdict === 'AC'
              ? [...(output.verdicts ?? [])]
              : [];
          completed = await workerTracer.startActiveSpan(
            'verdict.persist',
            {
              attributes: {
                'leetkob.job_id': job.id,
                'leetkob.submission_id': submission.id,
                'leetkob.verdict_count': verdicts.length,
              },
            },
            async (span) => {
              try {
                return await store.complete({
                  jobId: job.id,
                  leaseToken,
                  judgeResult: output.judgeResult,
                  verdicts,
                });
              } catch (err) {
                span.recordException(
                  err instanceof Error ? err : new Error(String(err)),
                );
                span.setStatus({ code: SpanStatusCode.ERROR });
                throw err;
              } finally {
                span.end();
              }
            },
          );
          if (!completed) {
            await releaseLabBudgetSafely(
              labBudgetStore,
              budgetReservationId,
              options.onError,
            );
            return {
              processed: true,
              jobId: job.id,
              submissionId: submission.id,
              attempts: job.attempts,
              outcome: 'stale_lease',
            };
          }
          for (const v of verdicts) {
            recordVerdictMetric({ verdict: v.verdict, source: v.source });
          }
          if (!reentered)
            recordSubmissionResultLatency({
              status: 'judged',
              latencySeconds: computeSubmissionLatencySeconds(),
            });
          judgeVerdict = output.judgeResult.verdict;
          verdictCount = verdicts.length;
          evaluatedModelCalls = output.modelCalls ?? [];
        } catch (error) {
          if (heartbeatTimer) {
            clearInterval(heartbeatTimer);
            heartbeatTimer = null;
          }
          await renewalChain;

          const message =
            error instanceof Error
              ? error.message || error.name
              : String(error);
          jobSpan.recordException(
            error instanceof Error ? error : new Error(message),
          );
          jobSpan.setStatus({ code: SpanStatusCode.ERROR, message });

          if (leaseLost) {
            await releaseLabBudgetSafely(
              labBudgetStore,
              budgetReservationId,
              options.onError,
            );
            return {
              processed: true,
              jobId: job.id,
              submissionId: submission.id,
              attempts: job.attempts,
              outcome: 'stale_lease',
              error: message,
            };
          }

          if (
            error instanceof ModelProviderError &&
            error.modelCall !== undefined
          ) {
            await queueModelCallsForFlush(
              [error.modelCall],
              budgetReservationId,
            );
          }
          if (
            budgetReservationId !== null &&
            !pendingBudgetReleases.has(budgetReservationId)
          ) {
            await releaseLabBudgetSafely(
              labBudgetStore,
              budgetReservationId,
              options.onError,
            );
          }

          const nonRetryable =
            error instanceof ModelConfigError ||
            (error instanceof ModelProviderError && error.retryable === false);
          const effectiveMaxAttempts = nonRetryable
            ? Math.min(maxAttempts, job.attempts)
            : maxAttempts;

          const failed = await store.fail({
            jobId: job.id,
            leaseToken,
            error: message,
            maxAttempts: effectiveMaxAttempts,
          });
          const willRetry =
            failed && !nonRetryable && job.attempts < effectiveMaxAttempts;
          if (failed && !willRetry) {
            if (!reentered)
              recordSubmissionResultLatency({
                status: 'failed',
                latencySeconds: computeSubmissionLatencySeconds(),
              });
            logger.error(
              {
                event: 'job.failed',
                jobId: job.id,
                submissionId: submission.id,
                labId: lab.id,
                attempt: job.attempts,
                error: message,
              },
              'Job failed after exhausting attempts',
            );
          } else if (willRetry) {
            logger.warn(
              {
                event: 'job.retry_scheduled',
                jobId: job.id,
                submissionId: submission.id,
                labId: lab.id,
                attempt: job.attempts,
                error: message,
              },
              'Job failed and scheduled for retry',
            );
          }
          return {
            processed: true,
            jobId: job.id,
            submissionId: submission.id,
            attempts: job.attempts,
            outcome: failed ? 'failed' : 'stale_lease',
            willRetry: failed ? willRetry : false,
            ...(pendingModelCalls.length > 0
              ? { pendingModelCallCount: pendingModelCalls.length }
              : {}),
            error: message,
          };
        } finally {
          if (heartbeatTimer) {
            clearInterval(heartbeatTimer);
          }
          jobSpan.end();
        }

        // Job is already committed in store.complete(): never call store.fail() or report
        // stale_lease if recording model call logs fails transiently afterward.
        await queueModelCallsForFlush(evaluatedModelCalls, budgetReservationId);
        if (
          budgetReservationId !== null &&
          !pendingBudgetReleases.has(budgetReservationId)
        ) {
          await releaseLabBudgetSafely(
            labBudgetStore,
            budgetReservationId,
            options.onError,
          );
        }

        logger.info(
          {
            event: 'job.completed',
            jobId: job.id,
            submissionId: submission.id,
            labId: lab.id,
            judgeVerdict,
            verdictCount,
          },
          'Job completed',
        );

        const baseResult: WorkerStepResult = {
          processed: true,
          jobId: job.id,
          submissionId: submission.id,
          attempts: job.attempts,
          outcome: 'completed',
          judgeVerdict,
          verdictCount,
        };
        if (pendingModelCalls.length > 0) {
          return {
            ...baseResult,
            pendingModelCallCount: pendingModelCalls.length,
          };
        }
        return baseResult;
      },
    );
  };

  const drain = async (drainOptions?: {
    readonly maxJobs?: number | undefined;
  }): Promise<WorkerStepResult[]> => {
    const maxJobs = drainOptions?.maxJobs ?? Number.POSITIVE_INFINITY;
    if (
      maxJobs !== Number.POSITIVE_INFINITY &&
      (!Number.isInteger(maxJobs) || maxJobs <= 0)
    ) {
      throw new TypeError('drain maxJobs must be a positive integer');
    }
    const results: WorkerStepResult[] = [];
    while (results.length < maxJobs) {
      const step = await runOnce();
      if (!step.processed) {
        break;
      }
      results.push(step);
    }
    return results;
  };

  const start = (): void => {
    if (running) {
      return;
    }
    running = true;
    loopPromise = (async () => {
      while (running) {
        try {
          const step = await runOnce();
          if (!running) {
            break;
          }
          if (!step.processed) {
            await waitForNextPoll();
          } else if (step.outcome === 'failed' && step.willRetry) {
            const delayMs = computeRetryBackoffMs(
              step.attempts,
              retryBackoffMs,
              maxRetryBackoffMs,
            );
            if (delayMs > 0) {
              await waitForRetryBackoff(delayMs);
            }
          }
        } catch (error) {
          options.onError?.(error);
          if (!running) {
            break;
          }
          await waitForNextPoll();
        }
      }
    })().finally(() => {
      loopPromise = null;
    });
  };

  const stop = async (): Promise<void> => {
    running = false;
    if (wakeSleep) {
      wakeSleep();
    }
    if (loopPromise) {
      await loopPromise;
    }
    if (pendingModelCalls.length > 0) {
      await flushPendingModelCalls();
    }
  };

  return {
    workerId,
    leaseMs,
    maxAttempts,
    runOnce,
    drain,
    flushPendingModelCalls,
    pendingModelCallCount: () => pendingModelCalls.length,
    start,
    stop,
    isRunning: () => running,
  };
}
