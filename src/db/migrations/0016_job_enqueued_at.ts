import type { Migration } from './types.js';

export const migration0016: Migration = {
  id: '0016_job_enqueued_at',
  sql: `
-- When work re-entered the queue. NULL: the first attempt, waiting since
-- submissions.submitted_at.
ALTER TABLE jobs ADD COLUMN enqueued_at timestamptz;
`,
};
