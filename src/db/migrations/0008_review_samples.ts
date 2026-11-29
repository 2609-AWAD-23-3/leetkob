import type { Migration } from './types.js';

export const migration0008: Migration = {
  id: '0008_review_samples',
  sql: `
CREATE TABLE review_samples (
  lab_id text PRIMARY KEY REFERENCES labs(id),
  fingerprint text NOT NULL,
  pass_ids jsonb NOT NULL CHECK (jsonb_typeof(pass_ids) = 'array')
);
ALTER TABLE verdicts ADD COLUMN review_input_fingerprint text;
ALTER TABLE review_decisions ADD COLUMN original_verdict text
  CHECK (original_verdict IN ('pass', 'violation', 'unsure'));
UPDATE review_decisions d SET original_verdict = v.verdict FROM verdicts v WHERE v.id = d.item_id;
ALTER TABLE review_decisions ALTER COLUMN original_verdict SET NOT NULL;
`,
};
