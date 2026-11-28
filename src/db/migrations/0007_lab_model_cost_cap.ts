import type { Migration } from './types.js';

// PA04-T03 (G4): per-lab model cost cap and atomic reservation table so
// concurrent workers never exceed a lab's budget.
export const migration0007: Migration = {
  id: '0007_lab_model_cost_cap',
  sql: `
ALTER TABLE labs
  ADD COLUMN model_cost_cap_usd DOUBLE PRECISION NOT NULL DEFAULT 1.0
  CONSTRAINT labs_model_cost_cap_valid
    CHECK (model_cost_cap_usd >= 0 AND model_cost_cap_usd <= 100);

CREATE TABLE lab_cost_reservations (
  id TEXT PRIMARY KEY,
  lab_id TEXT NOT NULL REFERENCES labs(id),
  submission_id TEXT NOT NULL REFERENCES submissions(id),
  reserved_usd DOUBLE PRECISION NOT NULL CHECK (reserved_usd >= 0 AND reserved_usd <= 100),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX lab_cost_reservations_lab_expires_idx
  ON lab_cost_reservations (lab_id, expires_at);
`,
};
