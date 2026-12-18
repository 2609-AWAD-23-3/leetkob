import type {
  ConstraintVerdict,
  ModelCallLog,
  NewModelCallLog,
} from '../shared/domain/index.js';

export interface LabBudgetReservationInput {
  readonly labId: string;
  readonly submissionId: string;
  readonly estimatedCostUsd: number;
  readonly leaseMs: number;
}

export interface LabBudgetReservationResult {
  readonly allowed: boolean;
  readonly reservationId: string | null;
  readonly capUsd: number;
  readonly spentUsd: number;
  readonly reservedUsd: number;
}

// Used by PA03-T08, PA03-T11, and PA04-T03 (G4). Verdicts are written through JobQueue.complete.
export interface VerdictStore {
  listVerdicts(submissionId: string): Promise<ConstraintVerdict[]>;
  recordModelCall(log: NewModelCallLog): Promise<ModelCallLog>;
  listModelCalls(submissionId: string): Promise<ModelCallLog[]>;
  reserveLabModelBudget(
    input: LabBudgetReservationInput,
  ): Promise<LabBudgetReservationResult>;
  extendLabModelBudgetLease(
    reservationId: string,
    leaseMs: number,
  ): Promise<boolean>;
  releaseLabModelBudget(reservationId: string): Promise<void>;
}
