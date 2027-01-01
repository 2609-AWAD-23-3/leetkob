import type { Migration } from './types.js';

export const migration0015: Migration = {
  id: '0015_submission_requeues',
  sql: `
ALTER TABLE jobs
  ADD COLUMN requeued_by text REFERENCES users(id),
  ADD COLUMN requeued_at timestamptz,
  ADD CONSTRAINT jobs_requeue_actor_time CHECK ((requeued_by IS NULL) = (requeued_at IS NULL));
CREATE INDEX jobs_requeue_history ON jobs(submission_id, seq)
  WHERE requeued_by IS NOT NULL;
`,
};
