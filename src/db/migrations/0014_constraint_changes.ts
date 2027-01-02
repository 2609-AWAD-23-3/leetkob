import type { Migration } from './types.js';

export const migration0014: Migration = {
  id: '0014_constraint_changes',
  sql: `
ALTER TABLE lab_content_changes ADD COLUMN constraint_changes jsonb;
-- Keep an immutable target for the decision log when a proposal is retired.
CREATE TABLE review_items (
 id text PRIMARY KEY,
 submission_id text NOT NULL REFERENCES submissions(id),
 constraint_id text NOT NULL,
 retired_at timestamptz
);
INSERT INTO review_items(id,submission_id,constraint_id)
 SELECT id,submission_id,constraint_id FROM verdicts;
CREATE FUNCTION track_review_item() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN
 INSERT INTO review_items(id,submission_id,constraint_id) VALUES(NEW.id,NEW.submission_id,NEW.constraint_id);
 ELSE
 UPDATE review_items SET retired_at=now() WHERE id=OLD.id;
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER track_review_item AFTER INSERT OR DELETE ON verdicts
 FOR EACH ROW EXECUTE FUNCTION track_review_item();
ALTER TABLE review_decisions DROP CONSTRAINT review_decisions_item_id_fkey,
 ADD CONSTRAINT review_decisions_item_id_fkey FOREIGN KEY(item_id) REFERENCES review_items(id);
CREATE FUNCTION require_active_review_item() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM 1 FROM verdicts WHERE id=NEW.item_id FOR KEY SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'inactive review item' USING ERRCODE='foreign_key_violation'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER require_active_review_item BEFORE INSERT ON review_decisions
 FOR EACH ROW EXECUTE FUNCTION require_active_review_item();
`,
};
