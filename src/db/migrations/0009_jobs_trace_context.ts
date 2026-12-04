import type { Migration } from './types.js';

export const migration0009: Migration = {
  id: '0009_jobs_trace_context',
  sql: `
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS trace_context text;
`,
};
