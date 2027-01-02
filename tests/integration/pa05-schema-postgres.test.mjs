import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import pg from 'pg';
import { MIGRATIONS } from '../../dist/db/migrations/index.js';
import { createPool, migrate } from '../../dist/db/postgres/client.js';
import { createPostgresStore } from '../../dist/db/postgres/index.js';
import {
  LOAD_CLASS,
  seedLoadAccounts,
} from '../../dist/db/seeds/load-accounts.js';

// PA05-T14: database rules for classes, appeals, mark events and the
// post-Publish lock on review decisions. Each case writes rows with plain SQL
// so the rule is proven by Postgres itself, not by a Store method. Runs only
// with TEST_DATABASE_URL (npm run test:db, CI job postgres-store).
const url = process.env.TEST_DATABASE_URL;

const INVITE_CODE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/;
const UNIQUE = { code: '23505' };
const FOREIGN_KEY = { code: '23503' };
const CHECK = { code: '23514' };
const PROTECTED = { code: '23001' };

if (!url) {
  test(
    'postgres PA05 schema tests',
    { skip: 'TEST_DATABASE_URL is not set' },
    () => {},
  );
} else {
  const run = `t14_${process.pid}_${Date.now().toString(36)}`;
  const schemas = [];
  let fixture;
  let db;

  const connect = async (schema) => {
    const client = new pg.Client({
      connectionString: url,
      options: `-c search_path=${schema}`,
    });
    await client.connect();
    return client;
  };

  before(async () => {
    const schema = `${run}_rules`;
    schemas.push(schema);
    fixture = createPostgresStore({ connectionString: url, schema });
    await fixture.ready;
    db = await connect(schema);
  });

  after(async () => {
    await db?.end();
    await fixture?.store.close();
    const admin = new pg.Client({ connectionString: url });
    await admin.connect();
    for (const schema of schemas)
      await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  });

  // One class, one TA, two students and a lab with two constraints. Student 1
  // has a counted submission with two TA-confirmed decisions: c1 violation
  // (a deduction) and c2 pass (not a deduction).
  beforeEach(async () => {
    await fixture.reset();
    await db.query(`
      INSERT INTO users (id, username, display_name, role, password_hash) VALUES
        ('ta-1', 'ta.one', 'TA One', 'TA', 'x'),
        ('student-1', 'student.one', 'Student One', 'student', 'x'),
        ('student-2', 'student.two', 'Student Two', 'student', 'x');
      INSERT INTO classes (id, name) VALUES ('class-1', 'Class One');
      INSERT INTO class_memberships (user_id, class_id, role) VALUES
        ('ta-1', 'class-1', 'TA'),
        ('student-1', 'class-1', 'student'),
        ('student-2', 'class-1', 'student');
      INSERT INTO labs (id, class_id, title, statement, opens_at, deadline,
          cpu_time_ms, memory_mb, created_by, created_at)
        VALUES ('lab-1', 'class-1', 'Sort', 'Sort numbers',
          '2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z', 1000, 256,
          'ta-1', '2026-12-01T00:00:00Z');
      INSERT INTO lab_constraints (lab_id, id, position, text, deduction) VALUES
        ('lab-1', 'c1', 0, 'Do not call std::sort', 3),
        ('lab-1', 'c2', 1, 'Use recursion', 2);
      INSERT INTO submissions (id, lab_id, student_id, code, submitted_at, status)
        VALUES ('sub-1', 'lab-1', 'student-1', 'int main(){}',
          '2026-12-01T10:00:00Z', 'judged');
      INSERT INTO verdicts (id, submission_id, constraint_id, verdict, evidence,
          reason, source, created_at, ta_decision, ta_evidence, reviewed_by,
          reviewed_at)
        VALUES
          ('v-1', 'sub-1', 'c1', 'violation', '[1]', 'calls sort', 'hard_rule',
            '2026-12-01T10:01:00Z', 'violation', '[1]', 'ta-1',
            '2026-12-02T01:00:00Z'),
          ('v-2', 'sub-1', 'c2', 'pass', '[]', null, 'model',
            '2026-12-01T10:01:00Z', 'pass', '[]', 'ta-1',
            '2026-12-02T01:00:00Z');
    `);
  });

  const publish = () =>
    db.query(`INSERT INTO publications (lab_id, published_at, published_by,
        queue_item_count, pass_decision_count, violation_decision_count)
      VALUES ('lab-1', '2026-12-02T02:00:00Z', 'ta-1', 2, 1, 1)`);

  const appeal = (values = {}) => {
    const row = {
      id: 'appeal-1',
      submission_id: 'sub-1',
      lab_id: 'lab-1',
      constraint_id: 'c1',
      explanation: 'I wrote my own merge sort.',
      created_at: '2026-12-02T03:00:00Z',
      ...values,
    };
    return db.query(
      `INSERT INTO appeals (id, submission_id, lab_id, constraint_id,
          explanation, created_at)
        VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        row.id,
        row.submission_id,
        row.lab_id,
        row.constraint_id,
        row.explanation,
        row.created_at,
      ],
    );
  };

  const markEvent = (values = {}) => {
    const row = {
      id: 'event-1',
      submission_id: 'sub-1',
      lab_id: 'lab-1',
      kind: 'adjustment',
      score_before: 7,
      score_after: 8,
      reason: 'Partial credit for the helper function.',
      changed_by: 'ta-1',
      changed_at: '2026-12-02T04:00:00Z',
      appeal_id: null,
      ...values,
    };
    return db.query(
      `INSERT INTO mark_events (id, submission_id, lab_id, kind, score_before,
          score_after, reason, changed_by, changed_at, appeal_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        row.id,
        row.submission_id,
        row.lab_id,
        row.kind,
        row.score_before,
        row.score_after,
        row.reason,
        row.changed_by,
        row.changed_at,
        row.appeal_id,
      ],
    );
  };

  const decide = (status, values = {}) =>
    db.query(
      `UPDATE appeals SET status = $1, decided_by = $2, decided_at = $3,
          decision_reason = $4
        WHERE id = 'appeal-1'`,
      [
        status,
        values.decided_by ?? 'ta-1',
        values.decided_at ?? '2026-12-03T00:00:00Z',
        values.decision_reason ?? 'The helper is a merge sort.',
      ],
    );

  // Classes and invite codes (classes.md).

  test('classes: a new class gets a valid, unique invite code and created_at', async () => {
    await db.query(`INSERT INTO classes (id, name) VALUES ('class-2', 'Two')`);
    const { rows } = await db.query(
      `SELECT id, invite_code, created_at FROM classes ORDER BY id`,
    );
    assert.equal(rows.length, 2);
    for (const row of rows) {
      assert.match(row.invite_code, INVITE_CODE);
      assert.ok(row.created_at instanceof Date);
    }
    assert.notEqual(rows[0].invite_code, rows[1].invite_code);
  });

  test('classes: a duplicate invite code is rejected', async () => {
    await db.query(
      `INSERT INTO classes (id, name, invite_code) VALUES ('class-2', 'Two', 'ABCD2345')`,
    );
    await assert.rejects(
      db.query(
        `INSERT INTO classes (id, name, invite_code) VALUES ('class-3', 'Three', 'ABCD2345')`,
      ),
      UNIQUE,
    );
  });

  test('classes: invite codes outside the alphabet are rejected', async () => {
    for (const code of ['abcd2345', 'ABCD1234', 'ABCDO234', 'ABC2345', null])
      await assert.rejects(
        db.query(
          `INSERT INTO classes (id, name, invite_code) VALUES ('class-x', 'X', $1)`,
          [code],
        ),
        code === null ? { code: '23502' } : CHECK,
        `invite code ${code}`,
      );
  });

  test('classes: blank or over-long names are rejected', async () => {
    for (const name of ['', '   ', 'x'.repeat(101)])
      await assert.rejects(
        db.query(`INSERT INTO classes (id, name) VALUES ('class-x', $1)`, [
          name,
        ]),
        CHECK,
      );
    await db.query(`INSERT INTO classes (id, name) VALUES ('class-x', $1)`, [
      'x'.repeat(100),
    ]);
  });

  // Appeals (marks-appeals.md, FAQ-13, FAQ-14).

  test('appeals: refused before the lab is published (A1)', async () => {
    await assert.rejects(appeal(), FOREIGN_KEY);
    await publish();
    await appeal();
    const { rows } = await db.query(`SELECT status FROM appeals`);
    assert.deepEqual(rows, [{ status: 'pending' }]);
  });

  test('appeals: one appeal per deduction, whatever its status', async () => {
    await publish();
    await appeal();
    await assert.rejects(appeal({ id: 'appeal-2' }), UNIQUE);
    await decide('rejected');
    await assert.rejects(appeal({ id: 'appeal-3' }), UNIQUE);
  });

  test('appeals: only a TA-confirmed violation can be appealed', async () => {
    await publish();
    await assert.rejects(appeal({ constraint_id: 'c2' }), PROTECTED);
    await assert.rejects(appeal({ constraint_id: 'c9' }), FOREIGN_KEY);
  });

  test('appeals: lab must match the submission', async () => {
    await db.query(`
      INSERT INTO labs (id, class_id, title, statement, opens_at, deadline,
          cpu_time_ms, memory_mb, created_by, created_at)
        VALUES ('lab-2', 'class-1', 'Other', 'Other', '2026-12-01T00:00:00Z',
          '2026-12-02T00:00:00Z', 1000, 256, 'ta-1', '2026-12-01T00:00:00Z');
      INSERT INTO lab_constraints (lab_id, id, position, text, deduction)
        VALUES ('lab-2', 'c1', 0, 'Other rule', 1);
      INSERT INTO publications (lab_id, published_at, published_by,
          queue_item_count, pass_decision_count, violation_decision_count)
        VALUES ('lab-2', '2026-12-02T02:00:00Z', 'ta-1', 0, 0, 0);
    `);
    await publish();
    await assert.rejects(appeal({ lab_id: 'lab-2' }), FOREIGN_KEY);
  });

  test('appeals: explanation needs 1-2000 characters with a non-space', async () => {
    await publish();
    for (const explanation of ['', '  \n\t ', 'x'.repeat(2001)])
      await assert.rejects(appeal({ explanation }), CHECK);
    await appeal({ explanation: 'x'.repeat(2000) });
  });

  test('appeals: a decision stores who, when and why together (A3)', async () => {
    await publish();
    await appeal();
    await assert.rejects(
      db.query(`UPDATE appeals SET status = 'accepted' WHERE id = 'appeal-1'`),
      CHECK,
    );
    await assert.rejects(decide('accepted', { decision_reason: '   ' }), CHECK);
    await assert.rejects(
      db.query(`UPDATE appeals SET decided_by = 'ta-1', decided_at = now(),
          decision_reason = 'ok' WHERE id = 'appeal-1'`),
      CHECK,
    );
    await assert.rejects(
      decide('accepted', { decided_at: '2026-12-02T02:59:59Z' }),
      CHECK,
    );
    await decide('accepted');
    const { rows } = await db.query(
      `SELECT status, decided_by, decision_reason FROM appeals`,
    );
    assert.deepEqual(rows, [
      {
        status: 'accepted',
        decided_by: 'ta-1',
        decision_reason: 'The helper is a merge sort.',
      },
    ]);
  });

  test('appeals: a decided appeal cannot change or be reopened (FAQ-14)', async () => {
    await publish();
    await appeal();
    await decide('rejected');
    await assert.rejects(decide('accepted'), PROTECTED);
    await assert.rejects(
      db.query(`UPDATE appeals SET status = 'pending', decided_by = NULL,
          decided_at = NULL, decision_reason = NULL WHERE id = 'appeal-1'`),
      PROTECTED,
    );
    await assert.rejects(
      db.query(
        `UPDATE appeals SET decision_reason = 'changed' WHERE id = 'appeal-1'`,
      ),
      PROTECTED,
    );
    await assert.rejects(db.query(`DELETE FROM appeals`), PROTECTED);
  });

  test('appeals: a pending appeal keeps its submission, constraint and text', async () => {
    await publish();
    await appeal();
    await assert.rejects(
      db.query(
        `UPDATE appeals SET explanation = 'new text' WHERE id = 'appeal-1'`,
      ),
      PROTECTED,
    );
    await assert.rejects(db.query(`DELETE FROM appeals`), PROTECTED);
  });

  // Mark events (FAQ-12, FAQ-13): history only grows.

  test('mark events: refused before the lab is published', async () => {
    await assert.rejects(markEvent(), FOREIGN_KEY);
    await publish();
    await markEvent();
  });

  test('mark events: rows cannot be updated or deleted', async () => {
    await publish();
    await markEvent();
    await assert.rejects(
      db.query(`UPDATE mark_events SET score_after = 9`),
      PROTECTED,
    );
    await assert.rejects(db.query(`DELETE FROM mark_events`), PROTECTED);
    const { rows } = await db.query(
      `SELECT score_before, score_after FROM mark_events`,
    );
    assert.deepEqual(rows, [{ score_before: '7', score_after: '8' }]);
  });

  test('mark events: scores are 0-10 with at most two decimals', async () => {
    await publish();
    const bad = [
      { score_after: 10.01 },
      { score_after: -0.01 },
      { score_after: '7.125' },
      { score_before: 11 },
    ];
    for (const [index, values] of bad.entries())
      await assert.rejects(
        markEvent({ id: `bad-${index}`, ...values }),
        CHECK,
        JSON.stringify(values),
      );
    await markEvent({ id: 'event-a', score_before: 0, score_after: 0 });
    await markEvent({ id: 'event-b', score_before: 10, score_after: '7.25' });
  });

  test('mark events: kind matches the appeal link', async () => {
    await publish();
    await appeal();
    await decide('accepted');
    await assert.rejects(markEvent({ kind: 'appeal-accepted' }), CHECK);
    await assert.rejects(markEvent({ appeal_id: 'appeal-1' }), CHECK);
    await assert.rejects(markEvent({ kind: 'reopen' }), CHECK);
    await assert.rejects(markEvent({ reason: ' ' }), CHECK);
    await markEvent({
      kind: 'appeal-accepted',
      appeal_id: 'appeal-1',
      score_before: 7,
      score_after: 10,
    });
    await assert.rejects(
      markEvent({
        id: 'event-2',
        kind: 'appeal-accepted',
        appeal_id: 'appeal-1',
      }),
      UNIQUE,
    );
  });

  test('mark events: the appeal must belong to the same submission', async () => {
    await db.query(`
      INSERT INTO submissions (id, lab_id, student_id, code, submitted_at, status)
        VALUES ('sub-2', 'lab-1', 'student-2', 'int main(){}',
          '2026-12-01T11:00:00Z', 'judged');
    `);
    await publish();
    await appeal();
    await decide('accepted');
    await assert.rejects(
      markEvent({
        submission_id: 'sub-2',
        kind: 'appeal-accepted',
        appeal_id: 'appeal-1',
      }),
      FOREIGN_KEY,
    );
  });

  // Review decisions are frozen at Publish (FAQ-10, marks-appeals.md 6).

  test('verdicts: TA decisions change freely before Publish', async () => {
    await db.query(
      `UPDATE verdicts SET ta_decision = 'pass', ta_evidence = '[]' WHERE id = 'v-1'`,
    );
    const { rows } = await db.query(
      `SELECT ta_decision FROM verdicts WHERE id = 'v-1'`,
    );
    assert.deepEqual(rows, [{ ta_decision: 'pass' }]);
  });

  test('verdicts: decisions and checker results are frozen after Publish', async () => {
    await publish();
    const changes = [
      `ta_decision = 'pass'`,
      `ta_evidence = '[2]'`,
      `reviewed_by = NULL`,
      `reviewed_at = '2026-12-02T05:00:00Z'`,
      `verdict = 'pass'`,
      `evidence = '[2]'`,
      `reason = 'changed'`,
    ];
    for (const change of changes)
      await assert.rejects(
        db.query(`UPDATE verdicts SET ${change} WHERE id = 'v-1'`),
        PROTECTED,
        change,
      );
    await assert.rejects(
      db.query(`DELETE FROM verdicts WHERE id = 'v-1'`),
      PROTECTED,
    );
    const { rows } = await db.query(
      `SELECT ta_decision, ta_evidence FROM verdicts WHERE id = 'v-1'`,
    );
    assert.deepEqual(rows, [{ ta_decision: 'violation', ta_evidence: [1] }]);
  });

  test('verdicts: after Publish a late job may still add verdicts and fingerprints may change', async () => {
    await db.query(`
      INSERT INTO submissions (id, lab_id, student_id, code, submitted_at, status)
        VALUES ('sub-old', 'lab-1', 'student-1', 'int main(){}',
          '2026-12-01T09:00:00Z', 'judging');
    `);
    await publish();
    await db.query(`INSERT INTO verdicts (id, submission_id, constraint_id,
        verdict, evidence, reason, source, created_at)
      VALUES ('v-old', 'sub-old', 'c1', 'pass', '[]', null, 'model',
        '2026-12-02T06:00:00Z')`);
    await db.query(
      `UPDATE verdicts SET review_input_fingerprint = 'fp' WHERE id = 'v-1'`,
    );
  });

  test('mark events: appeal-accepted needs an accepted appeal', async () => {
    await publish();
    await appeal();
    const accepted = {
      kind: 'appeal-accepted',
      appeal_id: 'appeal-1',
      score_before: 7,
      score_after: 10,
    };
    await assert.rejects(markEvent(accepted), PROTECTED);
    await decide('rejected');
    await assert.rejects(markEvent(accepted), PROTECTED);
    await assert.rejects(markEvent({ ...accepted, appeal_id: 'nope' }), {
      code: '23503',
    });
  });

  const reviewDecision = () =>
    db.query(`INSERT INTO review_decisions (item_id, changed_by, changed_at,
        previous, next, evidence, original_verdict)
      VALUES ('v-1', 'ta-1', '2026-12-02T01:00:00Z', null, 'violation', '[1]',
        'violation')`);

  test('review decisions: history only grows', async () => {
    await reviewDecision();
    await reviewDecision();
    await assert.rejects(
      db.query(`UPDATE review_decisions SET next = 'pass'`),
      PROTECTED,
    );
    await assert.rejects(db.query(`DELETE FROM review_decisions`), PROTECTED);
    const { rows } = await db.query(
      `SELECT count(*)::int AS n FROM review_decisions`,
    );
    assert.deepEqual(rows, [{ n: 2 }]);
  });

  test('review decisions: none added after Publish', async () => {
    await reviewDecision();
    await publish();
    await assert.rejects(reviewDecision(), PROTECTED);
  });

  test('publications: Publish cannot be changed or undone', async () => {
    await publish();
    await assert.rejects(
      db.query(`UPDATE publications SET published_at = now()`),
      PROTECTED,
    );
    await assert.rejects(db.query(`DELETE FROM publications`), PROTECTED);
    const { rows } = await db.query(
      `SELECT count(*)::int AS n FROM publications`,
    );
    assert.deepEqual(rows, [{ n: 1 }]);
  });

  // Store reset (tests and setup) still empties the new tables.

  test('reset: empties appeals and mark events', async () => {
    await publish();
    await appeal();
    await decide('accepted');
    await markEvent({
      kind: 'appeal-accepted',
      appeal_id: 'appeal-1',
      score_before: 7,
      score_after: 10,
    });
    await fixture.reset();
    for (const table of ['appeals', 'mark_events', 'classes']) {
      const { rows } = await db.query(
        `SELECT count(*)::int AS n FROM ${table}`,
      );
      assert.deepEqual(rows, [{ n: 0 }], table);
    }
  });

  // Load-test seed (T08): re-runs add nothing and keep the invite code.

  test('load seed: creates 81 accounts once and keeps the class invite code', async () => {
    const schema = `${run}_load_seed`;
    schemas.push(schema);
    const pool = createPool(url, schema);
    const password = 'load-strong-deploy-pass-6';
    const count = async (sql) => (await pool.query(sql)).rows[0].n;
    try {
      await migrate(pool, schema);
      assert.deepEqual(await seedLoadAccounts(pool, password), {
        added: 81,
        skipped: 0,
        updated: 0,
      });
      const code = (
        await pool.query(`SELECT invite_code FROM classes WHERE id = $1`, [
          LOAD_CLASS.id,
        ])
      ).rows[0].invite_code;
      assert.match(code, INVITE_CODE);
      assert.deepEqual(
        await seedLoadAccounts(pool, password, { resetPasswords: true }),
        { added: 0, skipped: 81, updated: 0 },
      );
      assert.equal(await count(`SELECT count(*)::int AS n FROM users`), 81);
      assert.equal(
        await count(
          `SELECT count(*)::int AS n FROM class_memberships WHERE class_id = '${LOAD_CLASS.id}' AND role = 'student'`,
        ),
        80,
      );
      assert.equal(
        (
          await pool.query(`SELECT invite_code FROM classes WHERE id = $1`, [
            LOAD_CLASS.id,
          ])
        ).rows[0].invite_code,
        code,
      );
      assert.deepEqual(
        await seedLoadAccounts(pool, 'another-strong-load-pass', {
          resetPasswords: true,
        }),
        { added: 0, skipped: 0, updated: 81 },
      );
    } finally {
      await pool.end();
    }
  });

  test('load seed: a username taken by another account rolls everything back', async () => {
    const schema = `${run}_load_conflict`;
    schemas.push(schema);
    const pool = createPool(url, schema);
    try {
      await migrate(pool, schema);
      await pool.query(`INSERT INTO users (id, username, display_name, role,
          password_hash) VALUES ('someone', 'pa5.load40', 'Someone', 'student', 'x')`);
      await assert.rejects(
        seedLoadAccounts(pool, 'load-strong-deploy-pass-6'),
        /conflicts/,
      );
      const { rows } = await pool.query(
        `SELECT (SELECT count(*)::int FROM users) AS users,
                (SELECT count(*)::int FROM classes) AS classes`,
      );
      assert.deepEqual(rows, [{ users: 1, classes: 0 }]);
    } finally {
      await pool.end();
    }
  });

  // Upgrade of a deployment database that already has classes (PA03/PA04).

  test('upgrade: existing classes get invite codes and keep their data', async () => {
    const schema = `${run}_upgrade`;
    schemas.push(schema);
    const old = await connect(schema);
    const pool = createPool(url, schema);
    try {
      await old.query(`CREATE SCHEMA ${schema}`);
      await old.query(`CREATE TABLE schema_migrations (
        id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
      const previous = MIGRATIONS.filter(({ id }) => id < '0010');
      for (const migration of previous) {
        await old.query(migration.sql);
        await old.query('INSERT INTO schema_migrations (id) VALUES ($1)', [
          migration.id,
        ]);
      }
      await old.query(`INSERT INTO classes (id, name) VALUES
        ('old-1', 'Old One'), ('old-2', 'Old Two'), ('old-3', 'Old Three')`);
      const applied = await migrate(pool, schema);
      assert.deepEqual(applied, [
        '0010_pa05_classes_appeals_marks',
        '0011_lab_deadline_changes',
        '0012_lab_content_changes',
        '0013_user_contact_details',
        '0014_constraint_changes',
        '0015_submission_requeues',
        '0016_job_enqueued_at',
      ]);
      const { rows } = await old.query(
        `SELECT id, name, invite_code FROM classes ORDER BY id`,
      );
      assert.deepEqual(
        rows.map(({ id, name }) => ({ id, name })),
        [
          { id: 'old-1', name: 'Old One' },
          { id: 'old-2', name: 'Old Two' },
          { id: 'old-3', name: 'Old Three' },
        ],
      );
      for (const row of rows) assert.match(row.invite_code, INVITE_CODE);
      assert.equal(new Set(rows.map((row) => row.invite_code)).size, 3);
    } finally {
      await old.end();
      await pool.end();
    }
  });
}
