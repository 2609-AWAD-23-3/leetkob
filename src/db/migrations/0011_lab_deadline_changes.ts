import type { Migration } from './types.js';

export const migration0011: Migration = {
  id: '0011_lab_deadline_changes',
  sql: `
CREATE TABLE lab_deadline_changes (
  lab_id text NOT NULL REFERENCES labs (id),
  previous_deadline timestamptz NOT NULL,
  deadline timestamptz NOT NULL,
  changed_at timestamptz NOT NULL,
  changed_by text NOT NULL REFERENCES users (id),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 2000),
  PRIMARY KEY (lab_id, deadline),
  CHECK (deadline > previous_deadline AND deadline > changed_at)
);
`,
};
