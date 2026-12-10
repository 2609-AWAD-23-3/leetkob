export type Role = 'student' | 'TA' | 'admin';
export type User = {
  id: string;
  username: string;
  displayName: string;
  role: Role;
};
export type Membership = {
  userId: string;
  classId: string;
  role: 'student' | 'TA';
};
export type Me = { user: User; memberships: Membership[] };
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
export type ClassName = { id: string; name: string };
export type StudentClass = ClassName & { createdAt: string };
export type Phase = 'draft' | 'open' | 'closed';
export type LabSummary = {
  id: string;
  classId: string;
  title: string;
  opensAt: string;
  deadline: string;
  phase: Phase;
  createdAt: string;
};
export type Lab = Omit<LabSummary, 'createdAt'> & {
  statement: string;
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
