import type {
  Evidence,
  ReviewDecisionLog,
  ReviewItem,
  TaDecision,
} from '../shared/domain/index.js';
import type { ReviewState } from './types.js';

export interface ReviewSnapshot {
  state: ReviewState;
  items: ReviewItem[];
  beforeDeadline: boolean;
  blockers: ReviewBlocker[];
}

export type ReviewBlocker = { submissionId: string; studentId: string } & (
  | { kind: 'queued' | 'judging' | 'failed' }
  | { kind: 'missing-verdict'; constraintId: string }
  | { kind: 'pending-review'; reviewItemId: string; constraintId: string }
);

export function pendingReviewBlockers(
  items: readonly ReviewItem[],
): ReviewBlocker[] {
  return items
    .filter((item) => item.taDecision === null)
    .map((item) => ({
      kind: 'pending-review',
      submissionId: item.submissionId,
      studentId: item.studentId,
      reviewItemId: item.id,
      constraintId: item.constraintId,
    }));
}

// Mandatory queue versus all verdicts of counted, Accepted submissions.
export interface ReviewStore {
  getReviewSnapshot(labId: string): Promise<ReviewSnapshot | undefined>;
  listReviewItems(labId: string): Promise<ReviewItem[]>;
  listReviewQueue(labId: string): Promise<ReviewItem[]>;
  getReviewItem(itemId: string): Promise<ReviewItem | undefined>;
  // undefined when the lab is unknown. pendingCount also counts counted
  // submissions that are not judged yet ('queued', 'judging', 'failed') and
  // missing verdicts, so Publish waits for the whole pipeline.
  getReviewState(labId: string): Promise<ReviewState | undefined>;
  // Sets or changes the TA decision and logs every change of decision,
  // evidence or reviewer (FAQ-10). The reviewer must be an existing user and
  // evidence must be valid { line >= 1, text } items, otherwise TypeError.
  // Outside-sample items remain accessible; replaced submissions do not.
  decide(input: {
    itemId: string;
    decision: TaDecision;
    taId: string;
    evidence?: Evidence[];
  }): Promise<ReviewItem | undefined>;
  // Confirms only unreviewed sampled pass verdicts; returns the count.
  confirmPasses(input: { labId: string; taId: string }): Promise<number>;
  listDecisionLog(itemId: string): Promise<ReviewDecisionLog[]>;
}
