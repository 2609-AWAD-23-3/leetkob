import { isDeepStrictEqual } from 'node:util';
import type {
  Lab,
  LabContent,
  NewLab,
  LabSummary,
} from '../shared/domain/index.js';
import { requireReason } from './mark-store.js';
import {
  requireExactKeys,
  requireTimestamp,
  isCents,
  validateLabContent,
} from './validation.js';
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

const contentFields = ['statement', 'tests', 'constraints'] as const;
type LabContentField = (typeof contentFields)[number];
type LabContentBlock = 'published' | 'has-submissions';

type Rule = LabContent['constraints'][number];
export interface ConstraintChange {
  before: Rule | null;
  after: Rule | null;
}
export function constraintChanges(
  previous: Rule[],
  next: Rule[],
): ConstraintChange[] {
  const changes: ConstraintChange[] = [];
  for (const id of new Set([...previous, ...next].map((rule) => rule.id))) {
    const before = previous.find((rule) => rule.id === id) ?? null;
    const after = next.find((rule) => rule.id === id) ?? null;
    if (before?.text !== after?.text || before?.deduction !== after?.deduction)
      changes.push({ before, after });
  }
  return changes;
}
// Two decimals at most for every deduction this edit sets; one that stays as it
// was stored is not the edit's business.
export function changedDeductionsAreCents(
  changes: readonly ConstraintChange[],
): boolean {
  return changes.every(
    ({ before, after }) =>
      !after ||
      after.deduction === before?.deduction ||
      isCents(after.deduction),
  );
}
export interface LabContentChange {
  constraintChanges?: ConstraintChange[];
  revision: number;
  fields: LabContentField[];
  changedAt: string;
  changedBy: { id: string; displayName: string };
}

export interface LabContentSnapshot {
  content: LabContent;
  revision: number;
  blockedBy: LabContentBlock | null;
  constraintsLimited: boolean;
  history: LabContentChange[];
}

export type LabContentResult =
  | { kind: 'saved'; revision: number }
  | {
      kind:
        | 'not-found'
        | LabContentBlock
        | 'stale'
        | 'invalid-deduction'
        | 'constraint-locked';
    };

export function validateLabContentEdit(body: Record<string, unknown>) {
  requireExactKeys(body, [...contentFields, 'revision'], 'body');
  const { revision } = body;
  if (
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    revision < 0
  )
    throw new TypeError('revision must be a nonnegative integer');
  validateLabContent(body, { cents: false });
  return {
    content: {
      statement: body.statement,
      tests: body.tests.map(({ id, input, expectedOutput }) => ({
        id,
        input,
        expectedOutput,
      })),
      constraints: body.constraints.map(({ id, text, deduction }) => ({
        id,
        text,
        deduction,
      })),
    },
    revision,
  };
}

export function labContent({
  statement,
  tests,
  constraints,
}: LabContent): LabContent {
  return { statement, tests, constraints };
}

export function changedLabFields(
  before: LabContent,
  after: LabContent,
): LabContentField[] {
  return contentFields.filter(
    (field) => !isDeepStrictEqual(before[field], after[field]),
  );
}

export function constraintsMayChange(
  lab: Lab,
  next: LabContent['constraints'],
  now: string,
): boolean {
  if (now < lab.opensAt) return true;
  // FAQ-07: once the lab opens, only existing constraints may remain and their
  // deductions may stay the same or decrease. Clarifying wording is up to the TA.
  const previous = new Map(
    lab.constraints.map(({ id, deduction }) => [id, deduction]),
  );
  return next.every(
    ({ id, deduction }) => deduction <= (previous.get(id) ?? 0),
  );
}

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
  getLabContent(labId: string): Promise<LabContentSnapshot | undefined>;
  editLabContent(
    labId: string,
    changedBy: string,
    input: ReturnType<typeof validateLabContentEdit>,
  ): Promise<LabContentResult>;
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
