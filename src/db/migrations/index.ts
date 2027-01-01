// Ordered schema migrations. Each runs once, in a transaction, and is
// recorded in schema_migrations. Never edit a migration that has been
// merged; add a new one instead.
//
// Timestamps are written from the store clock (ISO strings), not now(), so
// tests stay deterministic. CHECK constraints mirror src/db/validation.ts so
// both Store implementations reject the same values.

import type { Migration } from './types.js';
import { migration0001 } from './0001_init.js';
import { migration0002 } from './0002_model_call_metrics.js';
import { migration0003 } from './0003_normalized_username.js';
import { migration0004 } from './0004_lab_creation_idempotency.js';
import { migration0005 } from './0005_submission_intake.js';
import { migration0006 } from './0006_unsure_cause_model_off.js';
import { migration0007 } from './0007_lab_model_cost_cap.js';
import { migration0008 } from './0008_review_samples.js';
import { migration0009 } from './0009_jobs_trace_context.js';
import { migration0010 } from './0010_pa05_classes_appeals_marks.js';
import { migration0011 } from './0011_lab_deadline_changes.js';
import { migration0012 } from './0012_lab_content_changes.js';
import { migration0013 } from './0013_user_contact_details.js';
import { migration0014 } from './0014_constraint_changes.js';
import { migration0015 } from './0015_submission_requeues.js';
import { migration0016 } from './0016_job_enqueued_at.js';
export type { Migration } from './types.js';
export const MIGRATIONS: readonly Migration[] = [
  migration0001,
  migration0002,
  migration0003,
  migration0004,
  migration0005,
  migration0006,
  migration0007,
  migration0008,
  migration0009,
  migration0010,
  migration0011,
  migration0012,
  migration0013,
  migration0014,
  migration0015,
  migration0016,
];
