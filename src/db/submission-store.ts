import type {
  Submission,
  SubmissionStatus,
  JudgeVerdict,
} from '../shared/domain/index.js';

export type SubmissionSummary = Pick<
  Submission,
  'id' | 'labId' | 'studentId' | 'submittedAt' | 'status'
> & { verdict: JudgeVerdict | null };
export interface CountedSubmission {
  submissionId: string;
  final: boolean;
}
export interface SubmissionPosition {
  submittedAt: string;
  seq: string;
}
export interface SubmissionListQuery {
  labId: string;
  studentId?: string;
  status?: SubmissionStatus;
  limit: number;
  after?: SubmissionPosition;
}
export interface SubmissionPage {
  submissions: SubmissionSummary[];
  next: SubmissionPosition | null;
  counted: CountedSubmission | null;
}
export type SubmissionIntakeResult =
  | { kind: 'created' | 'replayed'; submission: Submission }
  | { kind: 'conflict' }
  | { kind: 'not-open' }
  | { kind: 'not-found' };

// Recorded only on jobs created by an explicit TA action.
export interface SubmissionRequeue {
  requestedBy: string;
  requestedAt: string;
}
// One TA recovery, as the TAs of the class see it.
export interface LabRequeue extends SubmissionRequeue {
  submissionId: string;
  studentId: string;
  requestedByDisplayName: string;
}
export interface SubmissionStore {
  submitIdempotently(
    input: {
      labId: string;
      studentId: string;
      code: string;
      traceContext?: string | null;
    },
    key: string,
  ): Promise<SubmissionIntakeResult>;
  listSubmissionSummaries(query: SubmissionListQuery): Promise<SubmissionPage>;
  getCountedSubmission(
    labId: string,
    studentId: string,
  ): Promise<CountedSubmission | null>;
  // Stores a 'queued' submission and its judge job in one atomic step.
  // submittedAt captures the store clock on entry (server receive time,
  // FAQ-03), before awaiting readiness or database I/O. It is never supplied
  // by the client. Deadline, size, ownership and open-window checks (labPhase)
  // belong to the API before calling this.
  submit(input: {
    labId: string;
    studentId: string;
    code: string;
    traceContext?: string | null;
  }): Promise<Submission>;
  getSubmission(submissionId: string): Promise<Submission | undefined>;
  // Newest first.
  listSubmissions(labId: string, studentId: string): Promise<Submission[]>;
  // The last submission received while the lab was open (opensAt <= t <
  // deadline) of each student, whatever its result (FAQ-02). Before the deadline this is the provisional latest one.
  listCountedSubmissions(labId: string): Promise<Submission[]>;
  // Queues a new judge job for a 'failed' submission; false otherwise.
  requeue(
    submissionId: string,
    traceContext?: string | null,
    requestedBy?: string,
  ): Promise<boolean>;
  // Queues every counted 'failed' submission of an unpublished lab in one
  // step and returns their IDs in submission order; empty when there are none.
  requeueFailed(
    labId: string,
    requestedBy: string,
    traceContext?: string | null,
  ): Promise<string[]>;
  // Newest first. Manual recoveries only.
  listLabRequeues(labId: string): Promise<LabRequeue[]>;
  // Internal audit only. Automatic retries are not manual requeues.
  listSubmissionRequeues(submissionId: string): Promise<SubmissionRequeue[]>;
}
