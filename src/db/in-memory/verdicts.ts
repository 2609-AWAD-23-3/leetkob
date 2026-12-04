import {
  MAX_LAB_MODEL_COST_CAP_USD,
  type ModelCallLog,
} from '../../shared/domain/index.js';
import type { VerdictStore } from '../verdict-store.js';
import {
  requireId,
  requirePositiveInteger,
  validateModelCallMetrics,
} from '../validation.js';
import { clone, toVerdict, type Context } from './state.js';

const BUDGET_EPSILON = 1e-12;

export function createVerdictStore(ctx: Context): VerdictStore {
  return {
    async listVerdicts(submissionId) {
      return [...ctx.state.verdicts.values()]
        .filter((verdict) => verdict.submissionId === submissionId)
        .map(toVerdict);
    },

    async recordModelCall(log) {
      validateModelCallMetrics(log);
      if (!ctx.state.submissions.has(log.submissionId))
        throw new TypeError('Model call refers to an unknown submission');
      const stored: ModelCallLog = {
        ...clone(log),
        id: ctx.newId(),
        createdAt: ctx.now(),
      };
      ctx.state.modelCalls.push(stored);
      return clone(stored);
    },

    async listModelCalls(submissionId) {
      return ctx.state.modelCalls
        .filter((log) => log.submissionId === submissionId)
        .map(clone);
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
      const lab = ctx.state.labs.get(input.labId);
      if (!lab) throw new TypeError('Lab not found for budget reservation');
      const submission = ctx.state.submissions.get(input.submissionId);
      if (!submission || submission.labId !== input.labId) {
        throw new TypeError('Submission does not belong to lab');
      }

      const nowMs = ctx.nowMs();
      for (const [id, reservation] of ctx.state.labCostReservations) {
        if (
          reservation.labId === input.labId &&
          reservation.expiresAtMs <= nowMs
        ) {
          ctx.state.labCostReservations.delete(id);
        }
      }

      let spentUsd = 0;
      for (const entry of ctx.state.modelCalls) {
        if (
          ctx.state.submissions.get(entry.submissionId)?.labId === input.labId
        ) {
          spentUsd += entry.costUsd;
        }
      }
      let reservedUsd = 0;
      for (const reservation of ctx.state.labCostReservations.values()) {
        if (reservation.labId === input.labId) {
          reservedUsd += reservation.reservedUsd;
        }
      }

      const capUsd = lab.modelCostCapUsd;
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
      ctx.state.labCostReservations.set(reservationId, {
        id: reservationId,
        labId: input.labId,
        submissionId: input.submissionId,
        reservedUsd: input.estimatedCostUsd,
        expiresAtMs: nowMs + input.leaseMs,
      });
      return {
        allowed: true,
        reservationId,
        capUsd,
        spentUsd,
        reservedUsd: reservedUsd + input.estimatedCostUsd,
      };
    },

    async extendLabModelBudgetLease(reservationId, leaseMs) {
      requireId(reservationId, 'reservationId');
      requirePositiveInteger(leaseMs, 'leaseMs');
      const nowMs = ctx.nowMs();
      const reservation = ctx.state.labCostReservations.get(reservationId);
      if (!reservation || reservation.expiresAtMs <= nowMs) {
        return false;
      }
      reservation.expiresAtMs = nowMs + leaseMs;
      return true;
    },

    async releaseLabModelBudget(reservationId) {
      requireId(reservationId, 'reservationId');
      ctx.state.labCostReservations.delete(reservationId);
    },
  };
}
