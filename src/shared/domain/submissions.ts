// queued: waiting for a worker; judging: a worker holds the job;
// judged: judge result stored; failed: retries exhausted (system error).
export type SubmissionStatus = 'queued' | 'judging' | 'judged' | 'failed';

// Judge verdict codes used by the FAQ glossary.
export type JudgeVerdict = 'AC' | 'WA' | 'TLE' | 'MLE' | 'RE' | 'CE';

export interface TestResult {
  testId: string;
  verdict: Exclude<JudgeVerdict, 'CE'>;
}

// Students see the overall verdict and per-test verdicts, never test input/output (FAQ-02).
export interface JudgeResult {
  verdict: JudgeVerdict;
  tests: TestResult[]; // in lab test order; empty when verdict is CE
}

export interface Submission {
  id: string;
  labId: string;
  studentId: string;
  code: string;
  submittedAt: string; // time the server received it (FAQ-03)
  status: SubmissionStatus;
  judgeResult: JudgeResult | null;
}

// What a student sees. Only a constraint recheck queues a submission that
// already has a judge result; that result stays valid, so neither the recheck
// nor a failure of it replaces 'judged'. Staff always get the stored status.
export function studentStatus<Status extends SubmissionStatus | null>(
  status: Status,
  verdict: JudgeVerdict | null | undefined,
): Status | 'judged' {
  return verdict === 'AC' ? 'judged' : status;
}

export interface Job {
  id: string;
  submissionId: string;
  attempts: number;
  leaseOwner: string | null; // worker id, for logs and monitoring
  leaseToken: string | null; // identifies one claim; required to finish it
  leaseExpiresAt: string | null;
  lastError: string | null;
  traceContext?: string | null; // W3C traceparent captured when enqueued
  // Set when finished work entered the queue again (TA recovery, constraint
  // recheck). Absent: waiting since the submission's submittedAt.
  enqueuedAt?: string;
}
