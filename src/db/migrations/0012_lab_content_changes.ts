import type { Migration } from './types.js';

export const migration0012: Migration = {
  id: '0012_lab_content_changes',
  sql: `
CREATE TABLE lab_content_changes (
  lab_id text NOT NULL REFERENCES labs (id),
  revision integer NOT NULL CHECK (revision > 0),
  fields text[] NOT NULL CHECK (
    cardinality(fields) BETWEEN 1 AND 3
    AND fields <@ ARRAY['statement', 'tests', 'constraints']::text[]
  ),
  changed_at timestamptz NOT NULL,
  changed_by text NOT NULL REFERENCES users (id),
  PRIMARY KEY (lab_id, revision)
);
`,
};
