export type Role = 'student' | 'TA' | 'admin';
export type User = {
  id: string;
  username: string;
  displayName: string;
  role: Role;
};
export type AdminUser = User & { studentNumber?: string | null };
export type AdminUserProfile = AdminUser & {
  email: string | null;
  studentNumber: string | null;
};
export type Membership = {
  userId: string;
  classId: string;
  role: 'student' | 'TA';
};
export type OwnProfile = User & { email?: string };
export type Me = { user: OwnProfile; memberships: Membership[] };
export type Login = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: string;
  user: User;
};

export type Version = {
  commit: string;
  shortCommit: string;
  tag: string | null;
  builtAt: string;
};
export type ClassTaContact = { id: string; displayName: string };
export type StudentClass = {
  id: string;
  name: string;
  createdAt: string;
  tas: ClassTaContact[];
};
export type Phase = 'draft' | 'open' | 'closed';
export type StudentLabStatus = {
  submitted: boolean;
  lastStatus: SubmissionStatus | null;
  lastVerdict: JudgeVerdict | null;
  counted: CountedSubmission | null;
  published: boolean;
  score: number | null;
  pendingAppeals: number;
};
export type LabSummary = {
  id: string;
  classId: string;
  title: string;
  opensAt: string;
  deadline: string;
  phase: Phase;
  createdAt: string;
  publishedAt: string | null;
  mine?: StudentLabStatus;
};
export type Lab = Omit<LabSummary, 'createdAt' | 'publishedAt' | 'mine'> & {
  statement: string;
  contentChangedAt?: string;
  limits: { cpuTimeMs: number; memoryMb: number };
  constraints: { id: string; text: string; deduction: number }[];
};

export type JudgeVerdict = 'AC' | 'WA' | 'TLE' | 'MLE' | 'RE' | 'CE';
export type SubmissionStatus = 'queued' | 'judging' | 'judged' | 'failed';
export type SubmissionSummary = {
  id: string;
  labId: string;
  studentId: string;
  submittedAt: string;
  status: SubmissionStatus;
  verdict: JudgeVerdict | null;
};
export type Submission = Omit<SubmissionSummary, 'verdict'> & {
  code: string;
  judgeResult: {
    verdict: JudgeVerdict;
    tests: { testId: string; verdict: Exclude<JudgeVerdict, 'CE'> }[];
  } | null;
};
export type CountedSubmission = { submissionId: string; final: boolean };
export type SubmissionPage = {
  submissions: SubmissionSummary[];
  nextCursor: string | null;
  counted: CountedSubmission | null;
};
export type SubmissionEvent =
  | {
      type: 'snapshot';
      data: {
        labId: string;
        submissions: SubmissionSummary[];
        counted: CountedSubmission | null;
      };
    }
  | {
      type: 'submission';
      data: SubmissionSummary & { counted: CountedSubmission | null };
    }
  | {
      type: 'published';
      data: {
        labId: string;
        publishedAt: string;
        counted: CountedSubmission | null;
      };
    }
  | { type: 'mark'; data: { labId: string; submissionId: string } };

type MarkActor = { id: string; displayName: string };
export type AppealStatus = 'pending' | 'accepted' | 'rejected';
export type Appeal = {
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
};
export type MarkDeduction = {
  constraintId: string;
  constraintText: string;
  deduction: number;
  evidence: { line: number; text: string }[];
  reason: string | null;
  status: 'active' | 'removed';
  appeal: Appeal | null;
};
export type Mark = {
  submissionId: string | null;
  judgeVerdict: JudgeVerdict | null;
  baseScore: number;
  computedScore: number;
  score: number;
  deductions: MarkDeduction[];
  history: {
    kind: 'adjustment' | 'appeal-accepted';
    scoreBefore: number;
    scoreAfter: number;
    reason: string;
    by: MarkActor;
    at: string;
    appealId: string | null;
  }[];
};
export type MyMark =
  | { labId: string; published: false }
  | {
      labId: string;
      published: true;
      publishedAt: string;
      appealDeadline: string;
      mark: Mark;
    };

// PA05-T05: classes (docs/contract/classes.md), TA views of labs, the review
// queue (review-queue.md), Publish (publish.md) and marks (marks-appeals.md).
export type ClassInfo = StudentClass & {
  inviteCode?: string;
  taCount?: number;
  studentCount?: number;
};
export type TaLab = Lab & {
  tests: { id: string; input: string; expectedOutput: string }[];
  modelCostCapUsd: number;
  createdAt: string;
};
export type LabContent = Pick<TaLab, 'statement' | 'tests' | 'constraints'>;
export type LabContentSnapshot = {
  content: LabContent;
  revision: number;
  blockedBy: 'published' | 'has-submissions' | null;
  constraintsLimited: boolean;
  history: {
    revision: number;
    fields: (keyof LabContent)[];
    constraintChanges?: {
      before: LabContent['constraints'][number] | null;
      after: LabContent['constraints'][number] | null;
    }[];
    changedAt: string;
    changedBy: { id: string; displayName: string };
  }[];
};
export type NewLab = {
  title: string;
  statement: string;
  opensAt?: string;
  deadline: string;
  limits: { cpuTimeMs: number; memoryMb: number };
  modelCostCapUsd: number;
  tests?: TaLab['tests'];
  constraints?: Lab['constraints'];
};

export type ReviewVerdict = 'pass' | 'violation' | 'unsure';
export type ReviewItem = {
  id: string;
  labId: string;
  submissionId: string;
  studentId: string;
  constraintId: string;
  constraintText: string;
  deduction: number;
  verdict: ReviewVerdict;
  source: 'hard_rule' | 'model';
  evidence: { line: number; text: string }[];
  unsureCause: string | null;
  reason: string | null;
  createdAt: string;
  taDecision: 'pass' | 'violation' | null;
  taEvidence: { line: number; text: string }[];
  reviewedBy: string | null;
  reviewedAt: string | null;
};
export type ReviewState = {
  queueItemCount: number;
  passDecisionCount: number;
  violationDecisionCount: number;
  pendingCount: number;
  samplingReady: boolean;
};
export type ReviewBlocker = { submissionId: string; studentId: string } & (
  | { kind: 'queued' | 'judging' | 'failed' }
  | { kind: 'missing-verdict'; constraintId: string }
  | { kind: 'pending-review'; constraintId: string; reviewItemId: string }
);
export type ReviewHistoryEntry = {
  originalVerdict: ReviewVerdict;
  itemId: string;
  changedBy: string;
  changedByDisplayName: string | null;
  changedAt: string;
  previous: ReviewItem['taDecision'];
  next: NonNullable<ReviewItem['taDecision']>;
  evidence: ReviewItem['taEvidence'];
};
export type LabRequeue = {
  submissionId: string;
  studentId: string;
  requestedBy: string;
  requestedByDisplayName: string;
  requestedAt: string;
};
export type ReviewQueue = {
  labId: string;
  classId: string;
  published: boolean;
  publishedAt: string | null;
  state: ReviewState;
  items: ReviewItem[];
  beforeDeadline: boolean;
  blockers: ReviewBlocker[];
};
export type LabPublication = {
  labId: string;
  classId: string;
  status: 'published';
  publishedAt: string;
  publishedBy: string;
  summary: Omit<ReviewState, 'pendingCount' | 'samplingReady'>;
};

export type LabMarkRow = {
  studentId: string;
  displayName: string;
  submissionId: string | null;
  score: number | null;
  deductionCount: number;
  deductionTotal: number;
  pendingAppealCount: number;
  acceptedAppealCount: number;
  rejectedAppealCount: number;
};

export type LabDeadlineChange = {
  previousDeadline: string;
  deadline: string;
  changedAt: string;
  changedBy: { id: string; displayName: string };
  reason: string;
};
export type LabMarks = {
  labId: string;
  published: boolean;
  publishedAt: string | null;
  appealDeadline: string | null;
  marks: LabMarkRow[];
};
