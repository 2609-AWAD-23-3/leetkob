import { isDeepStrictEqual } from 'node:util';
import type {
  Evidence,
  JudgeVerdict,
  TaDecision,
} from '../shared/domain/index.js';

// Published marks, mark adjustments and appeals (docs/contract/marks-appeals.md).
// Authorization belongs to the API; the Store keeps the data rules and runs
// every write in one locked transaction.

export interface MarkActor {
  id: string;
  displayName: string;
}

export type AppealStatus = 'pending' | 'accepted' | 'rejected';

export interface Appeal {
  id: string;
  submissionId: string;
  labId: string;
  constraintId: string;
  explanation: string;
  status: AppealStatus;
  createdAt: string;
  decidedBy: MarkActor | null;
  decidedAt: string | null;
  decisionReason: string | null;
}

export interface TaAppealRow extends Appeal {
  labTitle: string;
  classId: string;
  className: string;
  student: MarkActor;
}

export interface Deduction {
  constraintId: string;
  constraintText: string;
  deduction: number;
  evidence: Evidence[];
  reason: string | null;
  status: 'active' | 'removed';
  appeal: Appeal | null;
}

export interface MarkEvent {
  kind: 'adjustment' | 'appeal-accepted';
  scoreBefore: number;
  scoreAfter: number;
  reason: string;
  by: MarkActor;
  at: string;
  appealId: string | null;
}

export interface Mark {
  submissionId: string | null;
  judgeVerdict: JudgeVerdict | null;
  baseScore: number;
  computedScore: number;
  score: number;
  deductions: Deduction[];
  history: MarkEvent[];
}

export interface LabMarkRow {
  studentId: string;
  displayName: string;
  submissionId: string | null;
  score: number | null; // null before Publish
  deductionCount: number;
  deductionTotal: number;
  pendingAppealCount: number;
  acceptedAppealCount: number;
  rejectedAppealCount: number;
}

export interface LabMarkRosterRow extends LabMarkRow {
  username: string;
  studentNumber: string | null;
}

// Where a submission belongs, for authorization in the API.
export interface SubmissionPlace {
  submissionId: string;
  labId: string;
  classId: string;
  studentId: string;
  published: boolean;
  counted: boolean;
}

export interface AppealPlace {
  appeal: Appeal;
  classId: string;
  studentId: string;
}

export type CreateAppealResult =
  | { kind: 'created'; appeal: Appeal }
  | { kind: 'not-found' }
  | { kind: 'not-published' }
  | { kind: 'not-counted' }
  | { kind: 'window-closed'; appealDeadline: string }
  | { kind: 'deduction-not-found' }
  | { kind: 'already-exists'; appealId: string };

export type DecideAppealResult =
  | { kind: 'decided'; appeal: Appeal; mark: Mark }
  | { kind: 'not-found' }
  | { kind: 'already-decided'; status: AppealStatus };

export type AdjustMarkResult =
  | { kind: 'adjusted'; mark: Mark }
  | { kind: 'not-found' }
  | { kind: 'not-published' }
  | { kind: 'not-counted' };

export interface MarkStore {
  // The mark of a student's counted submission in a lab; submissionId null
  // when they never submitted. undefined when the lab is unknown.
  getStudentMark(labId: string, studentId: string): Promise<Mark | undefined>;
  getSubmissionMark(submissionId: string): Promise<Mark | undefined>;
  getSubmissionPlace(
    submissionId: string,
  ): Promise<SubmissionPlace | undefined>;
  // One row per student member of the lab's class, by display name.
  listLabMarks(labId: string): Promise<LabMarkRosterRow[] | undefined>;
  // Steps 4-9 of the appeal check order, in one transaction that locks the
  // submission. The caller has checked session, role and ownership. The
  // deadline and createdAt use the clock read on entry, before waiting for
  // the lock, so a request that arrives in time is not late after queueing.
  createAppeal(input: {
    submissionId: string;
    constraintId: string;
    explanation: string;
  }): Promise<CreateAppealResult>;
  getAppeal(appealId: string): Promise<AppealPlace | undefined>;
  // Oldest first.
  listLabAppeals(labId: string, status?: AppealStatus): Promise<Appeal[]>;
  listTaAppeals(taId: string, status: AppealStatus): Promise<TaAppealRow[]>;
  decideAppeal(input: {
    appealId: string;
    taId: string;
    decision: 'accepted' | 'rejected';
    reason: string;
  }): Promise<DecideAppealResult>;
  adjustMark(input: {
    submissionId: string;
    taId: string;
    score: number;
    reason: string;
  }): Promise<AdjustMarkResult>;
}

export const APPEAL_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_REASON_LENGTH = 2000;

const nameCollator = new Intl.Collator('vi', { numeric: true });

// Mark sheet order for the page and the exports: Vietnamese alphabet, with
// "Student 2" before "Student 10". Both Stores sort here, so the order does not
// depend on the database collation.
export function compareStudentNames(
  a: { id: string; displayName: string },
  b: { id: string; displayName: string },
): number {
  return (
    nameCollator.compare(a.displayName, b.displayName) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

export function appealDeadline(publishedAt: string): string {
  return new Date(Date.parse(publishedAt) + APPEAL_WINDOW_MS).toISOString();
}

// 1-2000 code points with at least one non-space character (explanation and
// reasons). Not trimmed: the text is stored as written.
export function isValidReason(value: unknown): value is string {
  if (typeof value !== 'string' || !value.isWellFormed()) return false;
  const length = [...value].length;
  return length >= 1 && length <= MAX_REASON_LENGTH && /\S/u.test(value);
}

// Scores and deductions carry at most two decimal places.
export function roundScore(value: number): number {
  return Math.round(value * 100) / 100;
}

export function scoreAfterDeductions(
  baseScore: number,
  active: number,
): number {
  return roundScore(Math.max(0, baseScore - active));
}

export function isValidScore(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 10 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 1e-9
  );
}

export function requireReason(value: unknown, name: string): string {
  if (!isValidReason(value))
    throw new TypeError(`${name} must be 1-2000 characters with text`);
  return value;
}

// Everything a mark is computed from, read the same way by every Store.
export interface MarkSource {
  submissionId: string | null;
  judgeVerdict: JudgeVerdict | null;
  constraints: { id: string; text: string; deduction: number }[];
  verdicts: Map<
    string,
    {
      verdict: string;
      taDecision: TaDecision | null;
      evidence: Evidence[];
      taEvidence: Evidence[];
      reason: string | null;
    }
  >;
  appeals: Appeal[];
  events: MarkEvent[]; // oldest first
}

// FAQ-04, FAQ-11: base 10 for AC, otherwise 0 and no deductions; a
// deduction is a constraint the TA confirmed as violation; an accepted
// appeal removes it; the published score is the newest event's scoreAfter.
function activeDeductionTotal(deductions: readonly Deduction[]): number {
  return deductions.reduce(
    (total, entry) => total + (entry.status === 'active' ? entry.deduction : 0),
    0,
  );
}

export function summarizeDeductions(deductions: readonly Deduction[]) {
  const appealCounts = { pending: 0, accepted: 0, rejected: 0 };
  let deductionCount = 0;
  for (const entry of deductions) {
    if (entry.status === 'active') deductionCount++;
    if (entry.appeal) appealCounts[entry.appeal.status]++;
  }
  return {
    deductionCount,
    deductionTotal: roundScore(activeDeductionTotal(deductions)),
    pendingAppealCount: appealCounts.pending,
    acceptedAppealCount: appealCounts.accepted,
    rejectedAppealCount: appealCounts.rejected,
  };
}

export function computeMark(source: MarkSource): Mark {
  const baseScore = source.judgeVerdict === 'AC' ? 10 : 0;
  const appeals = new Map(source.appeals.map((a) => [a.constraintId, a]));
  const deductions: Deduction[] = [];
  if (baseScore > 0)
    for (const constraint of source.constraints) {
      const verdict = source.verdicts.get(constraint.id);
      if (verdict?.taDecision !== 'violation') continue;
      const appeal = appeals.get(constraint.id) ?? null;
      const evidence = verdict.taEvidence.length
        ? verdict.taEvidence
        : verdict.evidence;
      const lines = evidence.map((e) => e.line).join(', ');
      // FAQ-08: never forward a rejected proposal or a diagnostic to a student,
      // nor a reason written for other lines than the TA confirmed.
      const sameLines = isDeepStrictEqual(
        new Set(evidence.map((e) => e.line)),
        new Set(verdict.evidence.map((e) => e.line)),
      );
      const reason =
        verdict.verdict === 'violation' && sameLines && verdict.reason?.trim()
          ? verdict.reason
          : appeal?.status === 'accepted'
            ? 'Khoản trừ đã được gỡ sau khiếu nại.'
            : 'TA xác nhận vi phạm ràng buộc “' +
              constraint.text +
              '”' +
              (lines ? ' ở dòng ' + lines : '') +
              '.';
      deductions.push({
        constraintId: constraint.id,
        constraintText: constraint.text,
        deduction: constraint.deduction,
        evidence: structuredClone(evidence),
        reason,
        status: appeal?.status === 'accepted' ? 'removed' : 'active',
        appeal: appeal ? structuredClone(appeal) : null,
      });
    }
  const active = activeDeductionTotal(deductions);
  const computedScore = scoreAfterDeductions(baseScore, active);
  const history = structuredClone(source.events);
  return {
    submissionId: source.submissionId,
    judgeVerdict: source.judgeVerdict,
    baseScore,
    computedScore,
    score: history.at(-1)?.scoreAfter ?? computedScore,
    deductions,
    history,
  };
}
