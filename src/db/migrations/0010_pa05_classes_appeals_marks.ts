import type { Migration } from './types.js';

// PA05-T14: schema for classes and invite codes (docs/contract/classes.md),
// appeals and mark history (docs/contract/marks-appeals.md), and the freeze of
// review decisions at Publish. Rules from the contracts are enforced here as
// constraints and triggers, so a bug in a Store cannot break them.
//
// Trigger errors use SQLSTATE 23001 (restrict_violation): "this row is
// protected". FK, UNIQUE and CHECK keep their usual codes.
//
// Not stored, derived instead (docs/architecture/data-model.md):
// - counted submission: COUNTED_SUBMISSIONS_SQL (FAQ-02);
// - deductions: verdicts with ta_decision = 'violation', frozen at Publish;
// - removed deduction: an accepted appeal for it;
// - appeal deadline: publications.published_at + 7 days;
// - published score: score_after of the newest mark event, otherwise
//   max(0, base − active deductions).
export const migration0010: Migration = {
  id: '0010_pa05_classes_appeals_marks',
  sql: `
-- Classes: invite code and creation time --------------------------------

-- 8 characters from the alphabet of classes.md (no I, L, O, 0, 1). The API
-- generates codes itself; this default covers rows inserted without one
-- (existing classes, seeds) so the column can be NOT NULL.
CREATE FUNCTION leetkob_new_invite_code() RETURNS text
  LANGUAGE sql VOLATILE AS $fn$
    SELECT string_agg(
      substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1),
      '')
    FROM generate_series(1, 8)
  $fn$;

ALTER TABLE classes ADD COLUMN invite_code text;
UPDATE classes SET invite_code = leetkob_new_invite_code();
ALTER TABLE classes
  ALTER COLUMN invite_code SET DEFAULT leetkob_new_invite_code(),
  ALTER COLUMN invite_code SET NOT NULL,
  ADD CONSTRAINT classes_invite_code_key UNIQUE (invite_code),
  ADD CONSTRAINT classes_invite_code_check
    CHECK (invite_code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$'),
  ADD CONSTRAINT classes_name_check
    CHECK (char_length(btrim(name)) BETWEEN 1 AND 100);

-- Existing classes get the migration time; the API writes its own clock.
ALTER TABLE classes ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();

-- TA list of a class, member counts, mark sheet.
CREATE INDEX class_memberships_class_role ON class_memberships (class_id, role);

-- Targets for composite foreign keys below (id is already unique).
ALTER TABLE submissions
  ADD CONSTRAINT submissions_id_lab_key UNIQUE (id, lab_id);

-- Appeals: one per deduction, only after Publish ---------------------------

CREATE TABLE appeals (
  id              text PRIMARY KEY,
  submission_id   text NOT NULL,
  lab_id          text NOT NULL REFERENCES publications (lab_id),
  constraint_id   text NOT NULL,
  explanation     text NOT NULL,
  status          text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at      timestamptz NOT NULL,
  decided_by      text REFERENCES users (id),
  decided_at      timestamptz,
  decision_reason text,
  seq             bigserial NOT NULL,
  FOREIGN KEY (submission_id, lab_id) REFERENCES submissions (id, lab_id),
  FOREIGN KEY (lab_id, constraint_id) REFERENCES lab_constraints (lab_id, id),
  FOREIGN KEY (submission_id, constraint_id)
    REFERENCES verdicts (submission_id, constraint_id),
  UNIQUE (submission_id, constraint_id),
  UNIQUE (id, submission_id),
  CHECK (char_length(explanation) BETWEEN 1 AND 2000
    AND explanation ~ '[^[:space:]]'),
  CHECK (decision_reason IS NULL OR (char_length(decision_reason) BETWEEN 1 AND 2000
    AND decision_reason ~ '[^[:space:]]')),
  -- Pending has no decision; a decision has who, when and why (A3).
  CHECK ((status = 'pending') = (decided_by IS NULL)),
  CHECK ((decided_by IS NULL) = (decided_at IS NULL)),
  CHECK ((decided_by IS NULL) = (decision_reason IS NULL)),
  CHECK (decided_at IS NULL OR decided_at >= created_at)
);
CREATE INDEX appeals_lab_status ON appeals (lab_id, status, created_at);

-- Only a TA-confirmed violation is a deduction (FAQ-09, FAQ-13). A missing
-- verdict is left to the foreign key.
CREATE FUNCTION leetkob_appeal_insert() RETURNS trigger
  LANGUAGE plpgsql AS $fn$
BEGIN
  IF EXISTS (
    SELECT 1 FROM verdicts
    WHERE submission_id = NEW.submission_id
      AND constraint_id = NEW.constraint_id
      AND ta_decision IS DISTINCT FROM 'violation'
  ) THEN
    RAISE EXCEPTION 'appeal %: constraint % is not a deduction of submission %',
      NEW.id, NEW.constraint_id, NEW.submission_id
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER appeals_insert BEFORE INSERT ON appeals
  FOR EACH ROW EXECUTE FUNCTION leetkob_appeal_insert();

-- The only allowed change is one decision of a pending appeal. No reopening
-- (FAQ-14), no edits, no deletes.
CREATE FUNCTION leetkob_appeal_change() RETURNS trigger
  LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'appeal %: appeals are never deleted', OLD.id
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'appeal %: already %, it cannot change', OLD.id, OLD.status
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF (NEW.id, NEW.submission_id, NEW.lab_id, NEW.constraint_id,
      NEW.explanation, NEW.created_at, NEW.seq)
     IS DISTINCT FROM
     (OLD.id, OLD.submission_id, OLD.lab_id, OLD.constraint_id,
      OLD.explanation, OLD.created_at, OLD.seq) THEN
    RAISE EXCEPTION 'appeal %: only the decision may be written', OLD.id
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER appeals_change BEFORE UPDATE OR DELETE ON appeals
  FOR EACH ROW EXECUTE FUNCTION leetkob_appeal_change();

-- Mark events: append-only history of published marks ----------------------

CREATE TABLE mark_events (
  id            text PRIMARY KEY,
  submission_id text NOT NULL,
  lab_id        text NOT NULL REFERENCES publications (lab_id),
  kind          text NOT NULL CHECK (kind IN ('adjustment', 'appeal-accepted')),
  score_before  numeric NOT NULL
    CHECK (score_before BETWEEN 0 AND 10 AND scale(score_before) <= 2),
  score_after   numeric NOT NULL
    CHECK (score_after BETWEEN 0 AND 10 AND scale(score_after) <= 2),
  reason        text NOT NULL
    CHECK (char_length(reason) BETWEEN 1 AND 2000 AND reason ~ '[^[:space:]]'),
  changed_by    text NOT NULL REFERENCES users (id),
  changed_at    timestamptz NOT NULL,
  appeal_id     text UNIQUE,
  seq           bigserial NOT NULL,
  FOREIGN KEY (submission_id, lab_id) REFERENCES submissions (id, lab_id),
  FOREIGN KEY (appeal_id, submission_id) REFERENCES appeals (id, submission_id),
  CHECK ((kind = 'appeal-accepted') = (appeal_id IS NOT NULL))
);
CREATE INDEX mark_events_submission ON mark_events (submission_id, seq);

-- TRUNCATE stays possible for the test and setup reset of the Store.
CREATE FUNCTION leetkob_mark_events_append_only() RETURNS trigger
  LANGUAGE plpgsql AS $fn$
BEGIN
  RAISE EXCEPTION 'mark event %: history is append-only', OLD.id
    USING ERRCODE = 'restrict_violation';
END
$fn$;
CREATE TRIGGER mark_events_append_only BEFORE UPDATE OR DELETE ON mark_events
  FOR EACH ROW EXECUTE FUNCTION leetkob_mark_events_append_only();

-- An appeal-accepted event records an appeal that is already accepted. A
-- missing appeal is left to the foreign key.
CREATE FUNCTION leetkob_mark_event_insert() RETURNS trigger
  LANGUAGE plpgsql AS $fn$
BEGIN
  IF NEW.appeal_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM appeals WHERE id = NEW.appeal_id AND status <> 'accepted'
  ) THEN
    RAISE EXCEPTION 'mark event %: appeal % is not accepted', NEW.id, NEW.appeal_id
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER mark_events_insert BEFORE INSERT ON mark_events
  FOR EACH ROW EXECUTE FUNCTION leetkob_mark_event_insert();

-- Publish is final (FAQ-12: no unpublish) --------------------------------

CREATE FUNCTION leetkob_publication_final() RETURNS trigger
  LANGUAGE plpgsql AS $fn$
BEGIN
  RAISE EXCEPTION 'publication of lab %: Publish cannot be changed or undone',
    OLD.lab_id
    USING ERRCODE = 'restrict_violation';
END
$fn$;
CREATE TRIGGER publications_final BEFORE UPDATE OR DELETE ON publications
  FOR EACH ROW EXECUTE FUNCTION leetkob_publication_final();

-- Review decisions are frozen at Publish -----------------------------------

-- Review history only grows (plan 2a, FAQ-10) and stops at Publish.
CREATE FUNCTION leetkob_review_decision_history() RETURNS trigger
  LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'review decision %: history is append-only', OLD.seq
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM verdicts v
      JOIN submissions s ON s.id = v.submission_id
      JOIN publications p ON p.lab_id = s.lab_id
    WHERE v.id = NEW.item_id
  ) THEN
    RAISE EXCEPTION 'review decision on %: the lab is published', NEW.item_id
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER review_decisions_history
  BEFORE INSERT OR UPDATE OR DELETE ON review_decisions
  FOR EACH ROW EXECUTE FUNCTION leetkob_review_decision_history();

-- Deductions and marks are read from verdicts. After Publish they only change
-- through appeals and mark adjustments, which keep a history. Every column is
-- frozen except the ones listed as writable, so a column added later is frozen
-- by default. A late job of a superseded submission may still INSERT verdicts,
-- and review_input_fingerprint may still be written
-- (docs/contract/review-queue.md).
CREATE FUNCTION leetkob_verdict_freeze() RETURNS trigger
  LANGUAGE plpgsql AS $fn$
BEGIN
  IF EXISTS (
    SELECT 1 FROM submissions s JOIN publications p ON p.lab_id = s.lab_id
    WHERE s.id = OLD.submission_id
  ) AND (
    TG_OP = 'DELETE' OR
    to_jsonb(NEW) - 'review_input_fingerprint'
      IS DISTINCT FROM to_jsonb(OLD) - 'review_input_fingerprint'
  ) THEN
    RAISE EXCEPTION 'verdict %: the lab is published, its review is frozen', OLD.id
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER verdicts_freeze BEFORE UPDATE OR DELETE ON verdicts
  FOR EACH ROW EXECUTE FUNCTION leetkob_verdict_freeze();
`,
};
