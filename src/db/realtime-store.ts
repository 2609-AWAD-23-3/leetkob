import type { SubmissionSummary } from './submission-store.js';

export type SubmissionAddress = {
  labId: string;
  studentId: string;
  submissionId: string;
};

export type RealtimeNotice =
  | ({ type: 'submission' | 'mark' } & SubmissionAddress)
  | { type: 'published' | 'review' | 'appeal'; labId: string };

export type RealtimeSignal = RealtimeNotice | { type: 'snapshot' };
export type RealtimeListener = (signal: RealtimeSignal) => void;

export interface RealtimeStore {
  subscribe(listener: RealtimeListener): () => void;
  getSubmissionSummary(
    address: SubmissionAddress,
  ): Promise<SubmissionSummary | undefined>;
}
