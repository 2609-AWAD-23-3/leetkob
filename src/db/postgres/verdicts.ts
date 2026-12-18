import {
  MAX_LAB_MODEL_COST_CAP_USD,
  type ConstraintVerdict,
  type ModelCallLog,
} from '../../shared/domain/index.js';
import type { VerdictStore } from '../verdict-store.js';
import {
  requireId,
  requirePositiveInteger,
  validateModelCallMetrics,
} from '../validation.js';
import { isoRequired, transaction, type PostgresContext } from './client.js';

const BUDGET_EPSILON = 1e-12;

export interface VerdictRow {
  review_input_fingerprint: string | null;
  id: string;
  submission_id: string;
  constraint_id: string;
  verdict: ConstraintVerdict['verdict'];
  evidence: ConstraintVerdict['evidence'];
  unsure_cause: ConstraintVerdict['unsureCause'];
  reason: string | null;
  source: ConstraintVerdict['source'];
  created_at: Date;
  ta_decision: 'pass' | 'violation' | null;
  ta_evidence: ConstraintVerdict['evidence'];
  reviewed_by: string | null;
  reviewed_at: Date | null;
}

export function toVerdict(row: VerdictRow): ConstraintVerdict {
  return {
    submissionId: row.submission_id,
    constraintId: row.constraint_id,
    verdict: row.verdict,
    evidence: row.evidence,
    unsureCause: row.unsure_cause,
    reason: row.reason,
    source: row.source,
    createdAt: isoRequired(row.created_at),
  };
}

function toModelCall(row: Record<string, unknown>): ModelCallLog {
  return {
    id: row.id as string,
    submissionId: row.submission_id as string,
    constraintIds: row.constraint_ids as string[],
    provider: row.provider as string,
    model: row.model as string,
    requestId: row.request_id as string | null,
    inputTokens: row.input_tokens as number,
    outputTokens: row.output_tokens as number,
    latencyMs: row.latency_ms as number,
    costUsd: row.cost_usd as number,
    outcome: row.outcome as ModelCallLog['outcome'],
    createdAt: isoRequired(row.created_at as Date),
  };
}

export function createVerdictStore(ctx: PostgresContext): VerdictStore {
  const { pool } = ctx;
  return {
    async listVerdicts(submissionId) {
      await ctx.ready;
      const { rows } = await pool.query<VerdictRow>(
        'SELECT * FROM verdicts WHERE submission_id = $1 ORDER BY seq',
        [submissionId],
      );
      return rows.map(toVerdict);
    },

    async recordModelCall(log) {
      await ctx.ready;
      validateModelCallMetrics(log);
      const exists = await pool.query(
        'SELECT 1 FROM submissions WHERE id = $1',
        [log.submissionId],
      );
      if (!exists.rowCount)
        throw new TypeError('Model call refers to an unknown submission');
      const { rows } = await pool.query(
        `INSERT INTO model_calls (id, submission_id, constraint_ids, provider,
           model, request_id, input_tokens, output_tokens, latency_ms, cost_usd,
           outcome, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
        [
          ctx.newId(),
          log.submissionId,
          JSON.stringify(log.constraintIds),
          log.provider,
          log.model,
          log.requestId,
          log.inputTokens,
          log.outputTokens,
          log.latencyMs,
          log.costUsd,
          log.outcome,
          ctx.now(),
        ],
      );
      return toModelCall(rows[0]);
    },

    async listModelCalls(submissionId) {
      await ctx.ready;
      const { rows } = await pool.query(
        'SELECT * FROM model_calls WHERE submission_id = $1 ORDER BY seq',
        [submissionId],
      );
      return rows.map(toModelCall);
    },

    async reserveLabModelBudget(input) {
      requireId(input.labId, 'labId');
      requireId(input.submissionId, 'submissionId');
      if (
        typeof input.estimatedCostUsd !== 'number' ||
        !Number.isFinite(input.estimatedCostUsd) ||
        input.estimatedCostUsd < 0 ||
        input.estimatedCostUsd > MAX_LAB_MODEL_COST_CAP_USD
      ) {
        throw new TypeError(
          `estimatedCostUsd must be finite and in [0, ${MAX_LAB_MODEL_COST_CAP_USD}]`,
        );
      }
      requirePositiveInteger(input.leaseMs, 'leaseMs');
      await ctx.ready;

      return transaction(pool, async (client) => {
        const lockKey = JSON.stringify(['pa04-t03-lab-budget', input.labId]);
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [lockKey],
        );

        const labRes = await client.query<{ model_cost_cap_usd: number }>(
          'SELECT model_cost_cap_usd FROM labs WHERE id = $1',
          [input.labId],
        );
        const labRow = labRes.rows[0];
        if (!labRow) {
          throw new TypeError('Lab not found for budget reservation');
        }
        const subRes = await client.query(
          'SELECT 1 FROM submissions WHERE id = $1 AND lab_id = $2',
          [input.submissionId, input.labId],
        );
        if (!subRes.rowCount) {
          throw new TypeError('Submission does not belong to lab');
        }

        const nowMs = ctx.nowMs();
        const nowIso = new Date(nowMs).toISOString();
        await client.query(
          'DELETE FROM lab_cost_reservations WHERE lab_id = $1 AND expires_at <= $2::timestamptz',
          [input.labId, nowIso],
        );

        const spentRes = await client.query<{ spent: number }>(
          `SELECT COALESCE(SUM(m.cost_usd), 0)::double precision AS spent
           FROM model_calls m
           JOIN submissions s ON s.id = m.submission_id
           WHERE s.lab_id = $1`,
          [input.labId],
        );
        const reservedRes = await client.query<{ reserved: number }>(
          `SELECT COALESCE(SUM(reserved_usd), 0)::double precision AS reserved
           FROM lab_cost_reservations
           WHERE lab_id = $1`,
          [input.labId],
        );

        const capUsd = labRow.model_cost_cap_usd;
        const spentUsd = spentRes.rows[0]?.spent ?? 0;
        const reservedUsd = reservedRes.rows[0]?.reserved ?? 0;

        if (
          spentUsd + reservedUsd >= capUsd - BUDGET_EPSILON ||
          spentUsd + reservedUsd + input.estimatedCostUsd >
            capUsd + BUDGET_EPSILON
        ) {
          return {
            allowed: false,
            reservationId: null,
            capUsd,
            spentUsd,
            reservedUsd,
          };
        }

        const reservationId = ctx.newId();
        const expiresAtIso = new Date(nowMs + input.leaseMs).toISOString();
        await client.query(
          `INSERT INTO lab_cost_reservations (id, lab_id, submission_id, reserved_usd, expires_at, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            reservationId,
            input.labId,
            input.submissionId,
            input.estimatedCostUsd,
            expiresAtIso,
            nowIso,
          ],
        );
        return {
          allowed: true,
          reservationId,
          capUsd,
          spentUsd,
          reservedUsd: reservedUsd + input.estimatedCostUsd,
        };
      });
    },

    async extendLabModelBudgetLease(reservationId, leaseMs) {
      requireId(reservationId, 'reservationId');
      requirePositiveInteger(leaseMs, 'leaseMs');
      await ctx.ready;
      const nowMs = ctx.nowMs();
      const nowIso = new Date(nowMs).toISOString();
      const expiresAtIso = new Date(nowMs + leaseMs).toISOString();
      const result = await pool.query(
        `UPDATE lab_cost_reservations
         SET expires_at = $2::timestamptz
         WHERE id = $1 AND expires_at > $3::timestamptz`,
        [reservationId, expiresAtIso, nowIso],
      );
      return (result.rowCount ?? 0) > 0;
    },

    async releaseLabModelBudget(reservationId) {
      requireId(reservationId, 'reservationId');
      await ctx.ready;
      await pool.query('DELETE FROM lab_cost_reservations WHERE id = $1', [
        reservationId,
      ]);
    },
  };
}
