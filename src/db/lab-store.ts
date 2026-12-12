import type { Lab, NewLab, LabSummary } from '../shared/domain/index.js';
import { requireReason } from './mark-store.js';
import { requireTimestamp } from './validation.js';
import type {
  CountedSubmission,
  SubmissionSummary,
} from './submission-store.js';

export interface LabDeadlineChange {
  previousDeadline: string;
  deadline: string;
  changedAt: string;
  changedBy: { id: string; displayName: string };
  reason: string;
}

export type LabDeadlineResult =
  | { kind: 'extended'; change: LabDeadlineChange }
  | { kind: 'not-found' | 'published' | 'invalid-time' };

export function validateDeadlineExtension(deadline: unknown, reason: unknown) {
  requireTimestamp(deadline, 'deadline');
  const text = requireReason(reason, 'reason');
  if (text.includes('\0')) throw new TypeError('reason must not contain NUL');
  return { deadline, reason: text.trim() };
}
export interface StudentLabStatus {
  submitted: boolean;
  lastStatus: SubmissionSummary['status'] | null;
  lastVerdict: SubmissionSummary['verdict'];
  counted: CountedSubmission | null;
  published: boolean;
  score: number | null;
  pendingAppeals: number;
}

export type ClassLabSummary = LabSummary & {
  publishedAt: string | null;
  mine?: StudentLabStatus;
};

export type LabCreationResult =
  | { kind: 'created' | 'replayed'; lab: Lab }
  | { kind: 'conflict' }
  | { kind: 'invalid-time' };

// Used by PA03-T04 (create and read labs) and PA03-T09.
export interface LabStore {
  getLabSummary(labId: string): Promise<LabSummary | undefined>;
  createLabIdempotently(input: NewLab, key: string): Promise<LabCreationResult>;
  listLabSummariesForClass(
    classId: string,
    studentId?: string,
  ): Promise<ClassLabSummary[]>;
  // Throws TypeError for invalid input: unknown class or creator, bad limits
  // or deductions, opensAt not before deadline, or any field beyond the
  // documented ones. Without opensAt the lab opens at createdAt.
  createLab(input: NewLab): Promise<Lab>;
  getLab(labId: string): Promise<Lab | undefined>;
  listLabDeadlineChanges(labId: string): Promise<LabDeadlineChange[]>;
  extendLabDeadline(
    labId: string,
    changedBy: string,
    deadline: string,
    reason: string,
  ): Promise<LabDeadlineResult>;
  // Labs of the classes the user belongs to, in every phase. The API hides
  // 'draft' labs from students with labPhase (src/shared/domain/labs.ts).
  listLabsForUser(userId: string): Promise<Lab[]>;
}
