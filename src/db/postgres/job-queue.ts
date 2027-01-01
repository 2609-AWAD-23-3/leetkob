import type { Job } from '../../shared/domain/index.js';
import type { ExhaustedWork, JobQueue } from '../job-queue.js';
import { COUNTED_SUBMISSIONS_SQL } from './submissions.js';
import {
  copyJudgeResult,
  copyNewVerdict,
  requireId,
  requirePositiveInteger,
  validateJudgeResult,
  validateNewVerdict,
} from '../validation.js';
import {
  iso,
  isoRequired,
  transaction,
  type PostgresContext,
} from './client.js';
import { notifySubmissionChanged } from './realtime.js';

const EXHAUSTED_ERROR = 'max attempts reached without completion';

interface JobRow {
  id: string;
  submission_id: string;
  attempts: number;
  lease_owner: string | null;
  lease_token: string | null;
  lease_expires_at: Date | null;
  last_error: string | null;
  done: boolean;
  trace_context: string | null;
  enqueued_at: Date | null;
}

function toJob(row: JobRow): Job {
  return {
    id: row.id,
    submissionId: row.submission_id,
    attempts: row.attempts,
    leaseOwner: row.lease_owner,
    leaseToken: row.lease_token,
    leaseExpiresAt: iso(row.lease_expires_at),
    lastError: row.last_error,
    traceContext: row.trace_context ?? null,
    ...(row.enqueued_at && { enqueuedAt: isoRequired(row.enqueued_at) }),
  };
}

// Lock first, then check the injected clock. A connection or row-lock wait
// must not let an expired lease use the time from before that wait.
const HELD_JOB_SQL = `
  SELECT * FROM jobs
  WHERE id = $1 AND NOT done AND lease_token = $2
  FOR UPDATE`;

function leaseIsLive(job: JobRow, nowMs: number): boolean {
  return (
    job.lease_expires_at !== null && job.lease_expires_at.getTime() > nowMs
  );
}

export function createJobQueue(ctx: PostgresContext): JobQueue {
  const { pool } = ctx;
  return {
    async claim({ workerId, leaseMs, maxAttempts, onExhausted }) {
      await ctx.ready;
      requireId(workerId, 'workerId');
      requirePositiveInteger(leaseMs, 'leaseMs');
      requirePositiveInteger(maxAttempts, 'maxAttempts');
      const ended: ExhaustedWork[] = [];
      const next = await transaction(pool, async (client) => {
        for (;;) {
          const now = ctx.now();
          // SKIP LOCKED lets concurrent workers take different jobs.
          const { rows } = await client.query<JobRow>(
            `SELECT * FROM jobs
             WHERE NOT done AND (lease_expires_at IS NULL OR lease_expires_at <= $1)
             ORDER BY seq LIMIT 1 FOR UPDATE SKIP LOCKED`,
            [now],
          );
          const job = rows[0];
          if (!job) return undefined;
          if (job.attempts >= maxAttempts) {
            // A worker that crashed on every attempt never called fail.
            await client.query(
              `UPDATE jobs SET done = true, lease_owner = NULL, lease_token = NULL,
                 lease_expires_at = NULL, last_error = $2 WHERE id = $1`,
              [job.id, job.last_error ?? EXHAUSTED_ERROR],
            );
            const update = await client.query<{ submitted_at: Date }>(
              `UPDATE submissions SET status = 'failed' WHERE id = $1 AND status <> 'failed'
               RETURNING submitted_at`,
              [job.submission_id],
            );
            if (update.rows[0]) {
              await notifySubmissionChanged(
                client,
                job.submission_id,
                ctx.realtimeChannel,
              );
              ended.push({
                jobId: job.id,
                submissionId: job.submission_id,
                submittedAt: isoRequired(update.rows[0].submitted_at),
                reentered: job.enqueued_at !== null,
              });
            }
            continue;
          }
          const claimed = await client.query<JobRow>(
            `UPDATE jobs SET lease_owner = $2, lease_token = $4, lease_expires_at = $3,
               attempts = attempts + 1 WHERE id = $1 RETURNING *`,
            [
              job.id,
              workerId,
              new Date(ctx.nowMs() + leaseMs).toISOString(),
              ctx.newId(),
            ],
          );
          const update = await client.query(
            `UPDATE submissions SET status = 'judging' WHERE id = $1 AND status <> 'judging'`,
            [job.submission_id],
          );
          if (update.rowCount)
            await notifySubmissionChanged(
              client,
              job.submission_id,
              ctx.realtimeChannel,
            );
          return toJob(claimed.rows[0] as JobRow);
        }
      });
      // Only now is the 'failed' status committed.
      if (onExhausted) for (const work of ended) onExhausted(work);
      return next;
    },

    async extendLease({ jobId, leaseToken, leaseMs }) {
      await ctx.ready;
      requirePositiveInteger(leaseMs, 'leaseMs');
      return transaction(pool, async (client) => {
        const { rows } = await client.query<JobRow>(HELD_JOB_SQL, [
          jobId,
          leaseToken,
        ]);
        const job = rows[0];
        const nowMs = ctx.nowMs();
        if (!job || !leaseIsLive(job, nowMs)) return false;
        await client.query(
          'UPDATE jobs SET lease_expires_at = $2 WHERE id = $1',
          [job.id, new Date(nowMs + leaseMs).toISOString()],
        );
        return true;
      });
    },

    async complete({ jobId, leaseToken, judgeResult, verdicts }) {
      await ctx.ready;
      return transaction(pool, async (client) => {
        const lab = (
          await client.query<{ lab_id: string; submission_id: string }>(
            'SELECT s.lab_id, s.id AS submission_id FROM jobs j JOIN submissions s ON s.id = j.submission_id WHERE j.id = $1',
            [jobId],
          )
        ).rows[0];
        if (!lab) return false;
        // Same order as Publish: lab before job/submission/verdict locks.
        await client.query('SELECT 1 FROM labs WHERE id = $1 FOR UPDATE', [
          lab.lab_id,
        ]);
        if (
          (
            await client.query('SELECT 1 FROM publications WHERE lab_id = $1', [
              lab.lab_id,
            ])
          ).rowCount
        ) {
          // Publish freezes the counted grade, while an older in-flight job
          // may still report its judge status to the student (FAQ-02).
          const counted = await client.query<{ id: string }>(
            COUNTED_SUBMISSIONS_SQL,
            [lab.lab_id],
          );
          if (counted.rows.some((s) => s.id === lab.submission_id))
            return false;
        }
        const held = await client.query<JobRow>(HELD_JOB_SQL, [
          jobId,
          leaseToken,
        ]);
        const job = held.rows[0];
        if (!job || !leaseIsLive(job, ctx.nowMs())) return false;
        const { rows } = await client.query<{ id: string; lab_id: string }>(
          'SELECT id, lab_id FROM submissions WHERE id = $1 FOR UPDATE',
          [job.submission_id],
        );
        const submission = rows[0];
        if (!submission) throw new TypeError('Job refers to missing data');
        const constraintRows = await client.query<{
          id: string;
          retained: boolean;
        }>(
          `SELECT c.id,EXISTS(SELECT 1 FROM verdicts v WHERE v.submission_id=$2 AND v.constraint_id=c.id) AS retained FROM lab_constraints c WHERE c.lab_id=$1`,
          [submission.lab_id, submission.id],
        );
        // Same checks as the in-memory store, all before any write.
        validateJudgeResult(judgeResult);
        if (!Array.isArray(verdicts))
          throw new TypeError('verdicts must be an array');
        const constraintIds = new Set(constraintRows.rows.map((r) => r.id));
        const seen = new Set<string>();
        for (const verdict of verdicts) {
          validateNewVerdict(verdict);
          if (verdict.submissionId !== submission.id)
            throw new TypeError('Verdict belongs to another submission');
          if (!constraintIds.has(verdict.constraintId))
            throw new TypeError('Verdict refers to an unknown constraint');
          if (seen.has(verdict.constraintId))
            throw new TypeError('Duplicate verdict for a constraint');
          seen.add(verdict.constraintId);
        }
        if (judgeResult.verdict === 'AC') {
          if (
            constraintRows.rows.some(
              (row) => !row.retained && !seen.has(row.id),
            )
          )
            throw new TypeError(
              'An AC submission needs one verdict per constraint',
            );
        } else if (verdicts.length > 0) {
          throw new TypeError('Only an AC submission is reviewed (FAQ-04)');
        }
        // The submission lock may also have waited. Recheck before writes.
        const nowMs = ctx.nowMs();
        if (!leaseIsLive(job, nowMs)) return false;
        const now = new Date(nowMs).toISOString();
        for (const raw of verdicts) {
          const verdict = copyNewVerdict(raw);
          await client.query(
            `INSERT INTO verdicts (id, submission_id, constraint_id, verdict,
               evidence, unsure_cause, reason, source, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             ON CONFLICT (submission_id, constraint_id) DO NOTHING`,
            [
              ctx.newId(),
              verdict.submissionId,
              verdict.constraintId,
              verdict.verdict,
              JSON.stringify(verdict.evidence),
              verdict.unsureCause,
              verdict.reason,
              verdict.source,
              now,
            ],
          );
        }
        await client.query(
          `UPDATE submissions SET judge_result = $2, status = 'judged' WHERE id = $1`,
          [submission.id, JSON.stringify(copyJudgeResult(judgeResult))],
        );
        await client.query(
          `UPDATE jobs SET done = true, lease_owner = NULL, lease_token = NULL,
             lease_expires_at = NULL WHERE id = $1`,
          [job.id],
        );
        await notifySubmissionChanged(
          client,
          submission.id,
          ctx.realtimeChannel,
        );
        return true;
      });
    },

    async fail({ jobId, leaseToken, error, maxAttempts }) {
      await ctx.ready;
      requirePositiveInteger(maxAttempts, 'maxAttempts');
      return transaction(pool, async (client) => {
        const held = await client.query<JobRow>(HELD_JOB_SQL, [
          jobId,
          leaseToken,
        ]);
        const job = held.rows[0];
        if (!job || !leaseIsLive(job, ctx.nowMs())) return false;
        const exhausted = job.attempts >= maxAttempts;
        await client.query(
          `UPDATE jobs SET done = $2, lease_owner = NULL, lease_token = NULL,
             lease_expires_at = NULL, last_error = $3 WHERE id = $1`,
          [job.id, exhausted, String(error)],
        );
        await client.query('UPDATE submissions SET status = $2 WHERE id = $1', [
          job.submission_id,
          exhausted ? 'failed' : 'queued',
        ]);
        await notifySubmissionChanged(
          client,
          job.submission_id,
          ctx.realtimeChannel,
        );
        return true;
      });
    },

    async getQueueMetrics() {
      await ctx.ready;
      const { rows } = await pool.query<{
        depth: number;
        oldest_age: number;
      }>(
        `SELECT COUNT(*)::int AS depth,
           COALESCE(EXTRACT(EPOCH FROM ($1::timestamptz - MIN(COALESCE(j.enqueued_at, s.submitted_at)))), 0)::double precision AS oldest_age
         FROM jobs j
         JOIN submissions s ON s.id = j.submission_id
         WHERE NOT j.done`,
        [ctx.now()],
      );
      const row = rows[0];
      return {
        depth: row?.depth ?? 0,
        oldestJobAgeSeconds: Math.max(0, row?.oldest_age ?? 0),
      };
    },

    async listLabSpendMetrics() {
      await ctx.ready;
      const { rows } = await pool.query<{
        lab_id: string;
        spend_usd: number;
        cap_usd: number | null;
      }>(
        `SELECT l.id AS lab_id,
           COALESCE(SUM(m.cost_usd), 0)::double precision AS spend_usd,
           l.model_cost_cap_usd::double precision AS cap_usd
         FROM labs l
         LEFT JOIN submissions s ON s.lab_id = l.id
         LEFT JOIN model_calls m ON m.submission_id = s.id
         GROUP BY l.id, l.model_cost_cap_usd
         ORDER BY l.id`,
      );
      return rows.map((row) => ({
        labId: row.lab_id,
        spendUsd: row.spend_usd,
        capUsd: row.cap_usd,
      }));
    },
  };
}
