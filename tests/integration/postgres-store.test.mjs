import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { after, test } from 'node:test';
import pg from 'pg';
import { createStoreSeed } from '../../dist/db/index.js';
import { createPostgresStore } from '../../dist/db/postgres/index.js';
import { createJobQueue } from '../../dist/db/postgres/job-queue.js';
import { MIGRATIONS } from '../../dist/db/migrations/index.js';
import { validateLabContentEdit } from '../../dist/db/lab-store.js';
import { createReviewStore } from '../../dist/db/postgres/reviews.js';
import { createSubmissionStore } from '../../dist/db/postgres/submissions.js';
import { defineHumanGate } from '../support/human-gate.mjs';
import { defineStoreConformance } from '../support/store-conformance.mjs';
import {
  assertAuthFlow,
  assertSelfServiceFlow,
} from '../support/auth-flow.mjs';
import {
  createDemoAccounts,
  seedDemoAccounts,
} from '../../dist/db/seeds/demo-accounts.js';
import { createPool, migrate } from '../../dist/db/postgres/client.js';
import { createApp } from '../../dist/api/app.js';
import { defineSubmissionConformance } from '../support/submission-conformance.mjs';
import { randomUUID } from 'node:crypto';
import { defineLabConformance } from '../support/lab-conformance.mjs';
import { defineClassConformance } from '../support/class-conformance.mjs';
import { defineMarkConformance } from '../support/mark-conformance.mjs';
import {
  AFTER_DEADLINE,
  LAB,
  reviewHarness,
} from '../support/review-queue.mjs';
import { newLab, LAB_KEY, LAB_NOW } from '../support/labs.mjs';
import { EventEmitter, on } from 'node:events';
import {
  notifyMarkChanged,
  notifyRealtime,
  realtimeChannel,
} from '../../dist/db/postgres/realtime.js';

// Runs only when TEST_DATABASE_URL points at a disposable Postgres, for
// example the one from docker/compose.postgres.yml. `npm test` stays free of
// Postgres; `npm run test:db` and the CI postgres-store job set the variable.
const url = process.env.TEST_DATABASE_URL;

if (!url) {
  test(
    'postgres store tests',
    { skip: 'TEST_DATABASE_URL is not set' },
    () => {},
  );
} else {
  const run = `t${process.pid}_${Date.now().toString(36)}`;
  const schemas = [];
  const fixtures = [];
  let counter = 0;

  // Every fixture gets its own schema, so tests never share state.
  const makeFixture = (options, schema = `${run}_${++counter}`) => {
    if (!schemas.includes(schema)) schemas.push(schema);
    const fixture = createPostgresStore({
      connectionString: url,
      schema,
      ...options,
    });
    fixtures.push(fixture);
    return fixture;
  };

  after(async () => {
    // Drop the schemas even when closing a pool fails.
    await Promise.allSettled(fixtures.map((fixture) => fixture.store.close()));
    const admin = new pg.Client({ connectionString: url });
    await admin.connect();
    for (const schema of schemas)
      await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  });

  defineStoreConformance('postgres store', (options) => makeFixture(options));
  defineHumanGate('postgres human gate', (options) => makeFixture(options));
  defineLabConformance('postgres labs', (options) => makeFixture(options));
  defineClassConformance('postgres classes', (options) => makeFixture(options));
  defineMarkConformance('postgres marks', (options) => makeFixture(options));
  defineSubmissionConformance('postgres submissions', (options) =>
    makeFixture(options),
  );

  test('postgres review queue reports a missing verdict separately from pending decisions', async (t) => {
    const h = await reviewHarness(t, { makeStore: makeFixture });
    const pool = createPool(url, schemas.at(-1));
    t.after(() => pool.end());
    const { merge } = await h.seedQueue();
    await pool.query(
      'DELETE FROM verdicts WHERE submission_id = $1 AND constraint_id = $2',
      [merge.id, 'c2'],
    );
    h.setTime(AFTER_DEADLINE);
    const response = await h.queue();
    assert.equal(response.statusCode, 200, response.body);
    const { blockers, state } = response.json();
    assert.deepEqual(
      blockers.filter(({ kind }) => kind === 'missing-verdict'),
      [
        {
          kind: 'missing-verdict',
          submissionId: merge.id,
          studentId: 'student-2',
          constraintId: 'c2',
        },
      ],
    );
    assert.equal(
      blockers.filter(({ kind }) => kind === 'pending-review').length,
      2,
    );
    assert.equal(state.pendingCount, 3);
    assert.equal(state.samplingReady, false);
    assert.equal((await h.publish(undefined, LAB)).statusCode, 409);
  });

  test('postgres realtime publishes committed submission, TA and mark notifications across stores', async (t) => {
    const schema = `${run}_realtime`;
    const deadline = '2026-12-01T00:00:00.000Z';
    let now = LAB_NOW;
    const clock = () => new Date(now);
    const api = makeFixture({ seed: createStoreSeed(), clock }, schema);
    await api.ready;
    const worker = makeFixture({ clock }, schema);
    await worker.ready;
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    t.after(() => client.end());
    const notices = new EventEmitter();
    const iterable = on(notices, 'notice', {
      signal: AbortSignal.timeout(10000),
    });
    const unsubscribe = api.store.subscribe((notice) =>
      notices.emit('notice', notice),
    );
    t.after(async () => {
      unsubscribe();
      await iterable.return();
    });
    const next = async () => (await iterable.next()).value[0];
    assert.deepEqual(await next(), { type: 'snapshot' });
    const lab = await api.store.createLab(
      newLab({
        deadline,
        constraints: [
          { id: 'c1', text: 'Rule one', deduction: 2 },
          { id: 'c2', text: 'Rule two', deduction: 2 },
        ],
      }),
    );
    const submission = await worker.store.submit({
      labId: lab.id,
      studentId: 'student-1',
      code: 'private source',
    });
    const address = {
      labId: lab.id,
      studentId: 'student-1',
      submissionId: submission.id,
    };
    assert.deepEqual(await next(), { type: 'submission', ...address });
    const job = await worker.store.claim({
      workerId: 'worker-test',
      leaseMs: 1000,
      maxAttempts: 1,
    });
    assert.equal(job.submissionId, submission.id);
    assert.deepEqual(await next(), { type: 'submission', ...address });
    await worker.store.complete({
      jobId: job.id,
      leaseToken: job.leaseToken,
      judgeResult: { verdict: 'AC', tests: [{ testId: 't1', verdict: 'AC' }] },
      verdicts: [
        {
          constraintId: 'c1',
          verdict: 'violation',
          evidence: [{ line: 1, text: 'private source' }],
        },
        { constraintId: 'c2', verdict: 'pass', evidence: [] },
      ].map((verdict) => ({
        ...verdict,
        submissionId: submission.id,
        unsureCause: null,
        reason: 'Private judging result',
        source: 'model',
      })),
    });
    assert.deepEqual(await next(), { type: 'submission', ...address });
    assert.deepEqual(await api.store.getSubmissionSummary(address), {
      id: submission.id,
      labId: lab.id,
      studentId: 'student-1',
      submittedAt: submission.submittedAt,
      status: 'judged',
      verdict: 'AC',
    });
    assert.equal(
      await api.store.getSubmissionSummary({
        ...address,
        studentId: 'student-2',
      }),
      undefined,
    );
    const channel = realtimeChannel(schema);
    const labId = lab.id;
    await client.query('BEGIN');
    await notifyRealtime(
      client,
      { type: 'review', labId: 'rolled-back' },
      channel,
    );
    await notifyRealtime(
      client,
      { type: 'appeal', labId: 'rolled-back' },
      channel,
    );
    await client.query('ROLLBACK');
    now = deadline;
    const item = (await api.store.listReviewItems(labId)).find(
      (row) => row.constraintId === 'c1',
    );
    await worker.store.decide({
      itemId: item.id,
      decision: 'violation',
      taId: 'ta-1',
      evidence: [{ line: 1, text: 'private source' }],
    });
    assert.deepEqual(await next(), { type: 'review', labId });
    assert.equal(await worker.store.confirmPasses({ labId, taId: 'ta-1' }), 1);
    assert.deepEqual(await next(), { type: 'review', labId });
    assert.equal(await worker.store.confirmPasses({ labId, taId: 'ta-1' }), 0);
    assert.equal(
      (await worker.store.publishLab({ labId, publishedBy: 'ta-1' })).kind,
      'published',
    );
    assert.deepEqual(await next(), { type: 'published', labId });
    const appealInput = {
      submissionId: submission.id,
      constraintId: 'c1',
      explanation: 'Private explanation.',
    };
    const created = await worker.store.createAppeal(appealInput);
    assert.equal(created.kind, 'created');
    assert.deepEqual(await next(), { type: 'appeal', labId });
    assert.equal(
      (await worker.store.createAppeal(appealInput)).kind,
      'already-exists',
    );
    await client.query('BEGIN');
    await notifyMarkChanged(
      client,
      { ...address, submissionId: 'rolled-back' },
      channel,
    );
    await client.query('ROLLBACK');
    await client.query('BEGIN');
    await notifyMarkChanged(
      client,
      { ...address, ignored: 'not a packet field' },
      channel,
    );
    await client.query('COMMIT');
    assert.deepEqual(await next(), { type: 'mark', ...address });
    const listeners = await client.query(
      'SELECT pid FROM pg_stat_activity WHERE datname=current_database() AND query=$1',
      [`LISTEN ${channel}`],
    );
    assert.equal(listeners.rows.length, 1);
    await client.query('SELECT pg_terminate_backend($1)', [
      listeners.rows[0].pid,
    ]);
    assert.deepEqual(await next(), { type: 'snapshot' });
    await notifyMarkChanged(client, address, channel);
    assert.deepEqual(await next(), { type: 'mark', ...address });
  });

  test('postgres submissions: restart preserves replay and projection excludes source', async () => {
    const schema = `${run}_intake_reopen`;
    const options = { seed: createStoreSeed(), clock: () => new Date(LAB_NOW) };
    const first = makeFixture(options, schema);
    const lab = await first.store.createLab(newLab());
    const input = {
      labId: lab.id,
      studentId: 'student-1',
      code: 'int main(){}',
    };
    const created = await first.store.submitIdempotently(input, LAB_KEY);
    assert.equal(created.kind, 'created');
    await first.store.close();
    const second = makeFixture({ clock: options.clock }, schema);
    await second.ready;
    const replay = await second.store.submitIdempotently(input, LAB_KEY);
    assert.equal(replay.kind, 'replayed');
    assert.equal(replay.submission.id, created.submission.id);
    const db = new pg.Client({
      connectionString: url,
      options: `-c search_path=${schema}`,
    });
    await db.connect();
    try {
      await db.query(
        'ALTER TABLE submissions RENAME COLUMN code TO code_unavailable',
      );
      const page = await second.store.listSubmissionSummaries({
        labId: lab.id,
        limit: 20,
      });
      assert.equal(page.submissions.length, 1);
      assert.equal('code' in page.submissions[0], false);
      await db.query("DELETE FROM class_memberships WHERE user_id='student-1'");
      assert.equal(
        (await second.store.submitIdempotently(input, LAB_KEY)).kind,
        'not-found',
      );
    } finally {
      await db.query(
        'ALTER TABLE submissions RENAME COLUMN code_unavailable TO code',
      );
      await db.end();
    }
  });

  test('postgres labs: a deduction stored before the two-decimal rule survives other edits', async () => {
    const schema = `${run}_legacy_deduction`;
    const f = makeFixture(
      { seed: createStoreSeed(), clock: () => new Date(LAB_NOW) },
      schema,
    );
    const { id } = await f.store.createLab(
      newLab({
        constraints: [
          { id: 'old', text: 'Old rule', deduction: 1 },
          { id: 'new', text: 'New rule', deduction: 3 },
        ],
      }),
    );
    const pool = createPool(url, schema);
    try {
      await pool.query(
        "UPDATE lab_constraints SET deduction = 0.004 WHERE lab_id = $1 AND id = 'old'",
        [id],
      );
    } finally {
      await pool.end();
    }
    const edit = async (change) => {
      const { content, revision } = await f.store.getLabContent(id);
      const input = validateLabContentEdit({
        ...content,
        revision,
        constraints: content.constraints.map((c) => ({
          ...c,
          ...change[c.id],
        })),
      });
      return (await f.store.editLabContent(id, 'ta-1', input)).kind;
    };
    assert.equal(await edit({ new: { deduction: 2.5 } }), 'saved');
    assert.equal(await edit({ old: { text: 'Clearer old rule' } }), 'saved');
    for (const change of [
      { old: { deduction: 0.003 } },
      { new: { deduction: 0.004 } },
    ])
      assert.equal(await edit(change), 'invalid-deduction');
    assert.deepEqual(
      (await f.store.getLab(id)).constraints.map((c) => c.deduction),
      [0.004, 2.5],
    );
    assert.equal(await edit({ old: { deduction: 0.01 } }), 'constraint-locked');
  });

  test('postgres submissions: job/key write failures roll back every intake row', async () => {
    const schema = `${run}_intake_rollback`;
    const f = makeFixture(
      { seed: createStoreSeed(), clock: () => new Date(LAB_NOW) },
      schema,
    );
    const lab = await f.store.createLab(newLab());
    const input = {
      labId: lab.id,
      studentId: 'student-1',
      code: 'int main(){}',
    };
    const db = new pg.Client({
      connectionString: url,
      options: `-c search_path=${schema}`,
    });
    await db.connect();
    try {
      await db.query(
        "CREATE FUNCTION reject_intake() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test injection'; END $$",
      );
      for (const table of ['jobs', 'submission_intake_requests']) {
        await db.query(
          `CREATE TRIGGER fail_intake BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION reject_intake()`,
        );
        await assert.rejects(
          f.store.submitIdempotently(input, LAB_KEY),
          /test injection/,
        );
        for (const name of [
          'submissions',
          'jobs',
          'submission_intake_requests',
        ])
          assert.equal(
            (await db.query(`SELECT count(*)::int AS n FROM ${name}`)).rows[0]
              .n,
            0,
          );
        await db.query(`DROP TRIGGER fail_intake ON ${table}`);
      }
      assert.equal(
        (await f.store.submitIdempotently(input, LAB_KEY)).kind,
        'created',
      );
      assert.equal(
        (await db.query('SELECT count(*)::int AS n FROM jobs')).rows[0].n,
        1,
      );
    } finally {
      await db.end();
    }
  });

  test('postgres submissions: receipt time survives scope lock waiting past deadline', async () => {
    let now = Date.parse(LAB_NOW);
    const schema = `${run}_intake_wait`;
    const f = makeFixture(
      { seed: createStoreSeed(), clock: () => new Date(now) },
      schema,
    );
    const lab = await f.store.createLab(
      newLab({ deadline: '2026-11-22T00:00:01.000Z' }),
    );
    const db = new pg.Client({
      connectionString: url,
      options: `-c search_path=${schema}`,
    });
    await db.connect();
    try {
      await db.query('BEGIN');
      const scope = JSON.stringify([
        't04-submission',
        'student-1',
        lab.id,
        LAB_KEY,
      ]);
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        scope,
      ]);
      const intake = { labId: lab.id, studentId: 'student-1', code: 'x' };
      const pending = f.store.submitIdempotently(intake, LAB_KEY);
      intake.code = 'caller mutation while waiting';
      let waiting = false;
      for (let attempt = 0; attempt < 100; attempt++) {
        waiting = (
          await db.query(`SELECT EXISTS (
          SELECT 1 FROM pg_locks held JOIN pg_locks waiter
            ON held.locktype=waiter.locktype AND held.database=waiter.database
              AND held.classid=waiter.classid AND held.objid=waiter.objid
              AND held.objsubid=waiter.objsubid
          WHERE held.pid=pg_backend_pid() AND held.locktype='advisory'
            AND held.granted AND NOT waiter.granted) AS waiting`)
        ).rows[0].waiting;
        if (waiting) break;
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
      assert.equal(
        waiting,
        true,
        'Intake must actually wait on this test scope lock',
      );
      now += 1000;
      await db.query('COMMIT');
      const result = await pending;
      assert.equal(result.kind, 'created');
      assert.equal(result.submission.submittedAt, LAB_NOW);
      assert.equal(result.submission.code, 'x');
      assert.equal(
        (
          await f.store.submitIdempotently(
            { labId: lab.id, studentId: 'student-1', code: 'other' },
            randomUUID(),
          )
        ).kind,
        'not-open',
      );
    } finally {
      await db.query('ROLLBACK');
      await db.end();
    }
  });

  test('postgres labs: idempotency survives reopening and summary never loads test tables', async (t) => {
    const schema = `${run}_lab_reopen`;
    const options = { seed: createStoreSeed(), clock: () => new Date(LAB_NOW) };
    const first = makeFixture(options, schema);
    const created = await first.store.createLabIdempotently(newLab(), LAB_KEY);
    assert.equal(created.kind, 'created');
    await first.store.close();
    const second = makeFixture({ clock: options.clock }, schema);
    const replay = await second.store.createLabIdempotently(newLab(), LAB_KEY);
    assert.equal(replay.kind, 'replayed');
    assert.equal(replay.lab.id, created.lab.id);
    const db = createPool(url, schema);
    t.after(() => db.end());
    await db.query('ALTER TABLE lab_tests RENAME TO hidden_lab_tests');
    try {
      const summaries = await second.store.listLabSummariesForClass('class-1');
      assert.equal(summaries[0].id, created.lab.id);
      assert.equal('tests' in summaries[0], false);
    } finally {
      await db.query('ALTER TABLE hidden_lab_tests RENAME TO lab_tests');
    }
  });

  test('postgres labs: failure persisting idempotency rolls back all lab data', async (t) => {
    const fixture = makeFixture({
      seed: createStoreSeed(),
      clock: () => new Date(LAB_NOW),
    });
    await fixture.ready;
    const db = createPool(url, schemas.at(-1));
    t.after(() => db.end());
    const before = (await db.query('SELECT count(*)::int AS n FROM labs'))
      .rows[0].n;
    await db.query(
      `CREATE FUNCTION reject_lab_request() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test-only idempotency failure'; END; $$`,
    );
    await db.query(
      'CREATE TRIGGER fail_lab_request BEFORE INSERT ON lab_creation_requests FOR EACH ROW EXECUTE FUNCTION reject_lab_request()',
    );
    const input = newLab({
      constraints: [{ id: 'c1', text: 'Use local variables.', deduction: 1 }],
    });
    await assert.rejects(
      fixture.store.createLabIdempotently(input, LAB_KEY),
      /test-only idempotency failure/,
    );
    assert.equal(
      (await db.query('SELECT count(*)::int AS n FROM labs')).rows[0].n,
      before,
    );
    assert.equal(
      (await db.query('SELECT count(*)::int AS n FROM lab_creation_requests'))
        .rows[0].n,
      0,
    );
    await db.query('DROP TRIGGER fail_lab_request ON lab_creation_requests');
    assert.equal(
      (await fixture.store.createLabIdempotently(input, LAB_KEY)).kind,
      'created',
    );
  });

  test('postgres labs: failure recording an extension preserves the deadline and review sample', async (t) => {
    const fixture = makeFixture({
      seed: createStoreSeed(),
      clock: () => new Date('2026-12-02T00:00:00.000Z'),
    });
    const lab = await fixture.store.createLab(newLab({ opensAt: LAB_NOW }));
    assert.equal(
      (await fixture.store.getReviewState(lab.id)).samplingReady,
      true,
    );
    const db = createPool(url, schemas.at(-1));
    t.after(() => db.end());
    const sample = () =>
      db.query('SELECT * FROM review_samples WHERE lab_id = $1', [lab.id]);
    const before = (await sample()).rows;
    assert.equal(before.length, 1);
    await db.query(`CREATE FUNCTION reject_extension() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'test-only audit failure'; END; $$`);
    await db.query(`CREATE TRIGGER fail_extension BEFORE INSERT ON lab_deadline_changes
      FOR EACH ROW EXECUTE FUNCTION reject_extension()`);
    const extend = () =>
      fixture.store.extendLabDeadline(
        lab.id,
        'ta-1',
        '2026-12-03T00:00:00.000Z',
        'Make-up period',
      );
    await assert.rejects(extend(), /test-only audit failure/);
    assert.equal((await fixture.store.getLab(lab.id)).deadline, lab.deadline);
    assert.deepEqual((await sample()).rows, before);
    assert.deepEqual(await fixture.store.listLabDeadlineChanges(lab.id), []);
    await db.query('DROP TRIGGER fail_extension ON lab_deadline_changes');
    const result = await extend();
    assert.equal(result.kind, 'extended');
    assert.deepEqual(await fixture.store.listLabDeadlineChanges(lab.id), [
      result.change,
    ]);
    assert.equal((await sample()).rowCount, 0);
    await fixture.reset();
    assert.deepEqual(await fixture.store.listLabDeadlineChanges(lab.id), []);
  });

  test('postgres lab content: history is atomic and competing edits use the current revision', async (t) => {
    let now = LAB_NOW;
    const fixture = makeFixture({
      seed: createStoreSeed(),
      clock: () => new Date(now),
    });
    const { store } = fixture;
    const lab = await store.createLab(
      newLab({ opensAt: '2026-11-23T00:00:00.000Z' }),
    );
    const initial = await store.getLabContent(lab.id);
    const db = createPool(url, schemas.at(-1));
    t.after(() => db.end());
    const content = {
      statement: 'Revised statement',
      tests: [{ id: 'new', input: '\n', expectedOutput: '  ' }],
      constraints: [{ id: 'C1', text: 'A constraint', deduction: 2 }],
    };
    const edit = (statement) =>
      store.editLabContent(lab.id, 'ta-1', {
        revision: 0,
        content: { ...content, statement },
      });
    await db.query(`CREATE FUNCTION reject_content_history() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'test-only content audit failure'; END; $$`);
    await db.query(`CREATE TRIGGER reject_content_history BEFORE INSERT ON lab_content_changes
      FOR EACH ROW EXECUTE FUNCTION reject_content_history()`);
    await assert.rejects(
      edit(content.statement),
      /test-only content audit failure/,
    );
    assert.deepEqual(await store.getLab(lab.id), lab);
    assert.deepEqual(await store.getLabContent(lab.id), initial);
    await db.query(
      'DROP TRIGGER reject_content_history ON lab_content_changes',
    );
    const contenders = [content.statement, 'Other competing edit'];
    const results = await Promise.all(contenders.map(edit));
    assert.deepEqual(results.map(({ kind }) => kind).sort(), [
      'saved',
      'stale',
    ]);
    const winner =
      contenders[results.findIndex(({ kind }) => kind === 'saved')];
    const snapshot = await store.getLabContent(lab.id);
    assert.deepEqual(snapshot, {
      content: { ...content, statement: winner },
      revision: 1,
      blockedBy: null,
      constraintsLimited: false,
      history: [
        {
          revision: 1,
          fields: ['statement', 'tests', 'constraints'],
          constraintChanges: [{ before: null, after: content.constraints[0] }],
          changedAt: LAB_NOW,
          changedBy: { id: 'ta-1', displayName: 'TA One' },
        },
      ],
    });
    assert.deepEqual(await store.getLab(lab.id), {
      ...lab,
      ...snapshot.content,
      contentChangedAt: LAB_NOW,
    });
    now = lab.opensAt;
    assert.equal((await store.getLabContent(lab.id)).constraintsLimited, true);
    assert.deepEqual(
      await store.editLabContent(lab.id, 'ta-1', {
        revision: 1,
        content: {
          ...snapshot.content,
          constraints: [{ ...snapshot.content.constraints[0], deduction: 3 }],
        },
      }),
      { kind: 'constraint-locked' },
    );
    now = lab.deadline;
    assert.equal(
      (await store.publishLab({ labId: lab.id, publishedBy: 'ta-1' })).kind,
      'published',
    );
    assert.deepEqual(
      await store.editLabContent(lab.id, 'ta-1', {
        revision: 1,
        content: snapshot.content,
      }),
      { kind: 'published' },
    );
    await fixture.reset();
    assert.equal(await store.getLabContent(lab.id), undefined);
  });

  test('postgres lab content: first submission committed while the edit waits blocks the entire edit', async () => {
    const fixture = makeFixture({
      seed: createStoreSeed(),
      clock: () => new Date(LAB_NOW),
    });
    const { store } = fixture;
    const lab = await store.createLab(newLab());
    const db = new pg.Client({
      connectionString: url,
      options: `-c search_path=${schemas.at(-1)}`,
    });
    await db.connect();
    let edit;
    try {
      // Model an intake transaction which has acquired the lab lock but has
      // not committed its first submission yet.
      await db.query('BEGIN');
      await db.query('SELECT id FROM labs WHERE id = $1 FOR UPDATE', [lab.id]);
      const input = {
        revision: 0,
        content: {
          statement: 'Blocked edit',
          tests: lab.tests,
          constraints: lab.constraints,
        },
      };
      edit = store.editLabContent(lab.id, 'ta-1', input);
      let waiting = false;
      for (let attempt = 0; attempt < 200 && !waiting; attempt++) {
        const { rows } = await db.query(`
          SELECT EXISTS (
            SELECT 1 FROM pg_stat_activity
            WHERE pg_backend_pid() = ANY(pg_blocking_pids(pid))
              AND query LIKE '%FOR UPDATE OF l%'
          ) AS waiting
        `);
        waiting = rows[0].waiting;
        if (!waiting) await new Promise((resolve) => setTimeout(resolve, 10));
      }
      assert.equal(
        waiting,
        true,
        'the edit must wait on the lab before checking submissions',
      );
      await db.query(
        `INSERT INTO submissions (id, lab_id, student_id, code, submitted_at, status)
        VALUES ('first-attempt', $1, 'student-1', 'int main(){}', $2, 'queued')`,
        [lab.id, LAB_NOW],
      );
      await db.query('COMMIT');
      assert.deepEqual(await edit, { kind: 'has-submissions' });
      assert.deepEqual(await store.getLab(lab.id), lab);
      assert.deepEqual((await store.getLabContent(lab.id)).history, []);
    } finally {
      await db.query('ROLLBACK');
      await db.end();
      await edit?.catch(() => {});
    }
  });

  test('postgres auth: invalid text returns 400 and valid Unicode still logs in', async (t) => {
    const fixture = makeFixture({});
    const app = createApp({ auth: { store: fixture.store } });
    t.after(() => app.close());
    const input = {
      username: 'unicode.test',
      password: 'test-only-password-value',
      displayName: 'Unicode Test',
    };
    for (const payload of [
      { ...input, displayName: 'A\u0000B' },
      { ...input, displayName: '\ud800' },
      { ...input, password: 'a'.repeat(14) + '\ud800' },
      { ...input, password: 'a'.repeat(14) + '\ud801' },
    ]) {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload,
      });
      assert.equal(response.statusCode, 400, response.body);
    }
    assert.equal(
      (
        await app.inject({
          method: 'POST',
          url: '/auth/login',
          payload: {
            username: input.username,
            password: 'a'.repeat(14) + '\ud801',
          },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      await fixture.store.findUserByUsername(input.username),
      undefined,
    );
    const valid = {
      ...input,
      displayName: 'Nguyá»…n VÄƒn ðŸ˜€',
      password: 'Máº­t kháº©u ðŸ˜€ dÃ nh cho test',
    };
    assert.equal(
      (
        await app.inject({
          method: 'POST',
          url: '/auth/register',
          payload: valid,
        })
      ).statusCode,
      201,
    );
    assert.equal(
      (
        await app.inject({
          method: 'POST',
          url: '/auth/login',
          payload: { username: valid.username, password: valid.password },
        })
      ).statusCode,
      200,
    );
  });

  test('postgres pool: losing an idle connection keeps the process alive and reconnects', () => {
    const source = `
      import assert from 'node:assert/strict';
      import pg from 'pg';
      import { createPool } from './dist/db/postgres/client.js';
      const admin = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
      const pool = createPool(process.env.TEST_DATABASE_URL);
      await admin.connect();
      try {
        const client = await pool.connect();
        const { rows } = await client.query('SELECT pg_backend_pid() AS pid');
        const ended = new Promise((resolve) => client.once('end', resolve));
        client.release();
        await admin.query('SELECT pg_terminate_backend($1)', [rows[0].pid]);
        await ended;
        const next = await pool.query('SELECT pg_backend_pid() AS pid');
        assert.notEqual(next.rows[0].pid, rows[0].pid);
        console.log('idle-connection-recovered');
      } finally { await pool.end(); await admin.end(); }
    `;
    const child = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', source],
      {
        cwd: new URL('../../', import.meta.url),
        env: process.env,
        encoding: 'utf8',
        timeout: 10_000,
      },
    );
    assert.ifError(child.error);
    assert.equal(child.status, 0, child.stderr);
    assert.match(child.stdout, /idle-connection-recovered/);
    assert.doesNotMatch(child.stderr, /Unhandled 'error' event/);
    assert.match(child.stderr, /idle PostgreSQL connection was lost/);
  });

  test('postgres auth: real HTTP flow stores only token hash', async (t) => {
    const fixture = makeFixture({});
    const { userId, token } = await assertAuthFlow(fixture.store, t);
    const schema = schemas.at(-1);
    const pool = createPool(url, schema);
    try {
      const { rows } = await pool.query(
        'SELECT token_hash FROM sessions WHERE user_id=$1',
        [userId],
      );
      assert.equal(rows.length, 1);
      assert.notEqual(rows[0].token_hash, token);
      assert.match(rows[0].token_hash, /^[a-f0-9]{64}$/);
    } finally {
      await pool.end();
    }
  });

  test('postgres auth: self-service profile and password change', async (t) => {
    const { store } = makeFixture({});
    await assertSelfServiceFlow(store, t);
  });

  test('postgres auth: seed is repeatable, concurrent-safe and preserves credentials', async (t) => {
    const fixture = makeFixture({});
    await fixture.ready;
    const pool = createPool(url, schemas.at(-1));
    t.after(() => pool.end());
    const accounts = createDemoAccounts(() => 'test-only-demo-password');
    const results = await Promise.all([
      seedDemoAccounts(pool, accounts),
      seedDemoAccounts(pool, accounts),
    ]);
    assert.deepEqual(
      results.map((result) => result.added).sort((a, b) => a - b),
      [0, 113],
    );
    const before = (
      await pool.query('SELECT id,password_hash FROM users ORDER BY id')
    ).rows;
    assert.equal(
      (await pool.query('SELECT * FROM class_memberships')).rowCount,
      170,
    );
    assert.equal((await pool.query('SELECT * FROM labs')).rowCount, 0);
    const changed = accounts.map((user) => ({
      ...user,
      password: 'a-different-test-password',
    }));
    assert.deepEqual(await seedDemoAccounts(pool, changed), {
      added: 0,
      skipped: 113,
      updated: 0,
    });
    assert.deepEqual(
      (await pool.query('SELECT id,password_hash FROM users ORDER BY id')).rows,
      before,
    );
    const app = createApp({ auth: { store: fixture.store } });
    t.after(() => app.close());
    for (const username of ['admin.vuong', 'ta01', 'student001']) {
      const login = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { username, password: 'test-only-demo-password' },
      });
      assert.equal(login.statusCode, 200, login.body);
    }
    await fixture.store.createSession({
      tokenHash: 'test-demo-session',
      userId: 'demo-admin-vuong',
      expiresAt: '2099-01-01T00:00:00.000Z',
    });
    const outsider = await fixture.store.createStudent({
      username: 'outside.seed',
      displayName: 'Outside',
      passwordHash: before[0].password_hash,
    });
    const outsideBefore =
      await fixture.store.findUserByUsername('outside.seed');
    const reset = accounts.map((user, index) =>
      index === 0 ? { ...user, password: 'password123' } : user,
    );
    assert.deepEqual(
      await seedDemoAccounts(pool, reset, { resetPasswords: true }),
      { added: 0, updated: 1, skipped: 112 },
    );
    assert.equal(
      await fixture.store.getSessionUser('test-demo-session'),
      undefined,
    );
    assert.deepEqual(
      await fixture.store.findUserByUsername('outside.seed'),
      outsideBefore,
    );
    assert.equal(outsider.kind, 'created');
    assert.equal(
      (
        await app.inject({
          method: 'POST',
          url: '/auth/login',
          payload: { username: 'admin.vuong', password: 'password123' },
        })
      ).statusCode,
      200,
    );
    await pool.query(
      "UPDATE users SET role='student' WHERE id='demo-admin-vy'",
    );
    await assert.rejects(seedDemoAccounts(pool, accounts), /conflicts/);
    assert.equal(
      (await pool.query('SELECT count(*)::int AS count FROM users')).rows[0]
        .count,
      114,
    );
  });

  test('postgres auth: normalized migration refuses collisions without deleting users', async (t) => {
    const schema = `${run}_username_conflict`;
    schemas.push(schema);
    const pool = createPool(url, schema);
    t.after(() => pool.end());
    await pool.query(`CREATE SCHEMA ${schema}`);
    await pool.query(MIGRATIONS[0].sql);
    await pool.query(MIGRATIONS[1].sql);
    await pool.query(
      'CREATE TABLE schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    await pool.query(
      "INSERT INTO schema_migrations (id) VALUES ('0001_init'), ('0002_model_call_metrics')",
    );
    await pool.query(
      "INSERT INTO users (id,username,display_name,role,password_hash) VALUES ('one','Alice','One','student','fake'), ('two',' alice ','Two','student','fake')",
    );
    await assert.rejects(
      migrate(pool, schema),
      /Username normalization conflicts/,
    );
    assert.equal((await pool.query('SELECT * FROM users')).rowCount, 2);
    assert.equal(
      (await pool.query('SELECT * FROM schema_migrations')).rowCount,
      2,
    );
  });

  const at = (iso) => () => new Date(iso);
  const OPEN = '2026-11-09T10:00:00.000Z';

  test('postgres store: data survives closing and reopening the store', async () => {
    const schema = `${run}_reopen`;
    const first = makeFixture(
      { seed: createStoreSeed(), clock: at(OPEN) },
      schema,
    );
    const submission = await first.store.submit({
      labId: 'lab-sort',
      studentId: 'student-1',
      code: 'int main() {}',
    });
    await first.store.close();
    // A new store on the same schema: no seed, migrations already applied.
    const second = makeFixture({ clock: at(OPEN) }, schema);
    assert.deepEqual(
      await second.store.getSubmission(submission.id),
      submission,
    );
    const job = await second.store.claim({
      workerId: 'worker-after-reopen',
      leaseMs: 1000,
      maxAttempts: 3,
    });
    assert.equal(job.submissionId, submission.id);
  });

  const AC = {
    verdict: 'AC',
    tests: [
      { testId: 't1', verdict: 'AC' },
      { testId: 't2', verdict: 'AC' },
    ],
  };
  const passVerdict = (submissionId, constraintId) => ({
    submissionId,
    constraintId,
    verdict: 'pass',
    evidence: [],
    unsureCause: null,
    reason: null,
    source: 'model',
  });

  test('postgres store: concurrent first starts create schema and apply migrations once', async () => {
    const schema = `${run}_first_start`;
    const starts = Array.from({ length: 4 }, () => makeFixture({}, schema));
    await Promise.all(starts.map((fixture) => fixture.ready));
    const db = new pg.Client({
      connectionString: url,
      options: `-c search_path=${schema}`,
    });
    await db.connect();
    try {
      const expected = [
        '0001_init',
        '0002_model_call_metrics',
        '0003_normalized_username',
        '0004_lab_creation_idempotency',
        '0005_submission_intake',
        '0006_unsure_cause_model_off',
        '0007_lab_model_cost_cap',
        '0008_review_samples',
        '0009_jobs_trace_context',
        '0010_pa05_classes_appeals_marks',
        '0011_lab_deadline_changes',
        '0012_lab_content_changes',
        '0013_user_contact_details',
        '0014_constraint_changes',
        '0015_submission_requeues',
        '0016_job_enqueued_at',
      ];
      const applied = await db.query(
        'SELECT id FROM schema_migrations ORDER BY id',
      );
      assert.deepEqual(
        applied.rows.map((row) => row.id),
        expected,
      );
      const reopened = makeFixture({}, schema);
      await reopened.ready;
      assert.equal(
        (await db.query('SELECT * FROM schema_migrations')).rowCount,
        expected.length,
      );
    } finally {
      await db.end();
    }
  });

  test('postgres store: upgrading an existing initial schema preserves its data', async () => {
    const schema = `${run}_upgrade`;
    schemas.push(schema);
    const db = new pg.Client({
      connectionString: url,
      options: `-c search_path=${schema}`,
    });
    await db.connect();
    try {
      await db.query(`CREATE SCHEMA ${schema}`);
      await db.query(MIGRATIONS[0].sql);
      await db.query(`CREATE TABLE schema_migrations (
        id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()
      )`);
      await db.query("INSERT INTO schema_migrations (id) VALUES ('0001_init')");
      await db.query(`INSERT INTO users (id, username, display_name, role, password_hash)
        VALUES ('existing-user', 'existing', 'Existing User', 'student', 'fake-hash')`);
      await db.query(
        "INSERT INTO classes (id,name) VALUES ('existing-class','Existing Class')",
      );
      await db.query(`INSERT INTO labs
        (id,class_id,title,statement,opens_at,deadline,cpu_time_ms,memory_mb,created_by,created_at)
        VALUES ('existing-lab','existing-class','Old lab','Preserve this statement',
          '2026-01-01T00:00:00Z','2026-02-01T00:00:00Z',1000,256,'existing-user','2026-01-01T00:00:00Z')`);
      await db.query(
        "INSERT INTO lab_tests VALUES ('existing-lab','t1',0,'2 3','5')",
      );
      await db.query(
        "INSERT INTO lab_constraints VALUES ('existing-lab','c1',0,'No globals',2)",
      );
      const readOldRows = async () => {
        const rows = [];
        for (const table of ['labs', 'lab_tests', 'lab_constraints'])
          rows.push((await db.query(`SELECT * FROM ${table}`)).rows);
        return rows;
      };
      const before = await readOldRows();
      const fixture = makeFixture({}, schema);
      await fixture.ready;
      assert.equal(
        (await fixture.store.getUser('existing-user')).username,
        'existing',
      );
      const after = await readOldRows();
      assert.deepEqual(after, [
        before[0].map((lab) => ({ ...lab, model_cost_cap_usd: 1 })),
        before[1],
        before[2],
      ]);
      const applied = await db.query(
        'SELECT id FROM schema_migrations ORDER BY id',
      );
      assert.deepEqual(
        applied.rows.map((row) => row.id),
        [
          '0001_init',
          '0002_model_call_metrics',
          '0003_normalized_username',
          '0004_lab_creation_idempotency',
          '0005_submission_intake',
          '0006_unsure_cause_model_off',
          '0007_lab_model_cost_cap',
          '0008_review_samples',
          '0009_jobs_trace_context',
          '0010_pa05_classes_appeals_marks',
          '0011_lab_deadline_changes',
          '0012_lab_content_changes',
          '0013_user_contact_details',
          '0014_constraint_changes',
          '0015_submission_requeues',
          '0016_job_enqueued_at',
        ],
      );
    } finally {
      await db.end();
    }
  });

  test('postgres store: Publish sees one snapshot when a worker completes during its reads', async () => {
    const schema = `${run}_publish_snapshot`;
    let time = Date.parse(OPEN);
    const { store } = makeFixture(
      { seed: createStoreSeed(), clock: () => new Date(time) },
      schema,
    );
    const submission = await store.submit({
      labId: 'lab-sort',
      studentId: 'student-1',
      code: '',
    });
    const job = await store.claim({
      workerId: 'worker-a',
      leaseMs: 36_000_000,
      maxAttempts: 3,
    });
    time = Date.parse('2026-11-09T15:00:00.000Z');
    const pool = new pg.Pool({
      connectionString: url,
      options: `-c search_path=${schema}`,
      max: 1,
    });
    let completed = false;
    let completion;
    // Complete on a separate connection after the first queue/state read.
    // This reproduces the old gap between reading queue items and unfinished
    // submissions without relying on sleep or scheduler timing.
    const publishingPool = {
      async connect() {
        const client = await pool.connect();
        return {
          release: () => client.release(),
          async query(sql, params) {
            const result = await client.query(sql, params);
            if (
              !completed &&
              (sql.includes('AS submission_code') ||
                sql.includes('WITH counted AS'))
            ) {
              completed = true;
              completion = store.complete({
                jobId: job.id,
                leaseToken: job.leaseToken,
                judgeResult: AC,
                verdicts: ['c1', 'c2'].map((id) =>
                  passVerdict(submission.id, id),
                ),
              });
            }
            return result;
          },
        };
      },
    };
    try {
      const publisher = createReviewStore({
        pool: publishingPool,
        ready: Promise.resolve(),
        now: () => new Date(time).toISOString(),
        nowMs: () => time,
      });
      const result = await publisher.publishLab({
        labId: 'lab-sort',
        publishedBy: 'ta-1',
      });
      assert.equal(completed, true);
      assert.equal(await completion, true);
      assert.equal(result.kind, 'pending_reviews');
      assert.ok(result.pendingCount > 0);
      assert.equal(await store.getPublication('lab-sort'), undefined);
      assert.equal((await store.getReviewState('lab-sort')).pendingCount, 1);
    } finally {
      await pool.end();
    }
  });

  const waitFor = async (predicate) => {
    for (let attempt = 0; attempt < 200; attempt++) {
      if (await predicate()) return;
      await new Promise(setImmediate);
    }
    assert.fail('the operation did not reach the expected wait');
  };

  test('postgres store: submit keeps receive time across a connection wait at the deadline', async () => {
    const schema = `${run}_receive_time`;
    const deadline = Date.parse('2026-11-09T15:00:00.000Z');
    let time = deadline - 1;
    const receivedAt = new Date(time).toISOString();
    const { store, ready } = makeFixture(
      {
        seed: createStoreSeed(),
        clock: () => new Date(time),
      },
      schema,
    );
    await ready;
    const pool = new pg.Pool({
      connectionString: url,
      max: 1,
      options: `-c search_path=${schema}`,
    });
    let held = await pool.connect();
    let pending;
    try {
      const submissions = createSubmissionStore({
        pool,
        ready: Promise.resolve(),
        nowMs: () => time,
        now: () => new Date(time).toISOString(),
        newId: (() => {
          let id = 0;
          return () => `received-${++id}`;
        })(),
      });
      pending = submissions.submit({
        labId: 'lab-sort',
        studentId: 'student-1',
        code: '',
      });
      pending.catch(() => {});
      await waitFor(() => pool.waitingCount === 1);
      time = deadline + 1;
      held.release();
      held = undefined;
      const submission = await pending;
      assert.equal(submission.submittedAt, receivedAt);
      assert.deepEqual(await store.getSubmission(submission.id), submission);
      assert.deepEqual(
        (await store.listCountedSubmissions('lab-sort')).map((item) => item.id),
        [submission.id],
      );
      const jobs = await pool.query(
        'SELECT id FROM jobs WHERE submission_id = $1',
        [submission.id],
      );
      assert.equal(jobs.rowCount, 1);
      // The fix preserves the receive time; it does not move the deadline.
      time = deadline;
      const late = await submissions.submit({
        labId: 'lab-sort',
        studentId: 'student-2',
        code: '',
      });
      assert.equal(late.submittedAt, '2026-11-09T15:00:00.000Z');
      assert.deepEqual(
        (await store.listCountedSubmissions('lab-sort')).map((item) => item.id),
        [submission.id],
      );
    } finally {
      if (held) held.release();
      await pending?.catch(() => {});
      await pool.end();
    }
  });

  for (const operation of ['extendLease', 'complete', 'fail']) {
    for (const wait of [
      'connection',
      'job lock',
      ...(operation === 'complete' ? ['submission lock'] : []),
    ]) {
      test(`postgres store: ${operation} rejects a lease expiring during a ${wait} wait`, async () => {
        const schema = `${run}_lease_${++counter}`;
        let time = Date.parse(OPEN);
        const { store } = makeFixture(
          { seed: createStoreSeed(), clock: () => new Date(time) },
          schema,
        );
        const submission = await store.submit({
          labId: 'lab-sort',
          studentId: 'student-1',
          code: '',
        });
        const job = await store.claim({
          workerId: 'worker-a',
          leaseMs: 1000,
          maxAttempts: 3,
        });
        const pool = new pg.Pool({
          connectionString: url,
          max: 1,
          options: `-c search_path=${schema}`,
          application_name: schema,
        });
        const control = new pg.Client({
          connectionString: url,
          options: `-c search_path=${schema}`,
        });
        await control.connect();
        let held;
        let locked = false;
        let pending;
        try {
          if (wait === 'connection') held = await pool.connect();
          else {
            await control.query('BEGIN');
            locked = true;
            if (wait === 'job lock')
              await control.query(
                'SELECT 1 FROM jobs WHERE id = $1 FOR UPDATE',
                [job.id],
              );
            else
              await control.query(
                'SELECT 1 FROM submissions WHERE id = $1 FOR UPDATE',
                [submission.id],
              );
          }
          const queue = createJobQueue({
            pool,
            ready: Promise.resolve(),
            nowMs: () => time,
            now: () => new Date(time).toISOString(),
          });
          const lease = { jobId: job.id, leaseToken: job.leaseToken };
          if (operation === 'extendLease')
            pending = queue.extendLease({ ...lease, leaseMs: 1000 });
          else if (operation === 'fail')
            pending = queue.fail({
              ...lease,
              error: 'late failure',
              maxAttempts: 3,
            });
          else
            pending = queue.complete({
              ...lease,
              judgeResult: AC,
              verdicts: ['c1', 'c2'].map((id) =>
                passVerdict(submission.id, id),
              ),
            });
          pending.catch(() => {});
          await waitFor(async () => {
            if (wait === 'connection') return pool.waitingCount === 1;
            // The controlling transaction holds the row lock. Refresh its
            // statistics snapshot before observing another backend's wait.
            await control.query('SELECT pg_stat_clear_snapshot()');
            const result = await control.query(
              `SELECT 1 FROM pg_stat_activity WHERE application_name = $1 AND wait_event_type = 'Lock'`,
              [schema],
            );
            return result.rowCount === 1;
          });
          time += 1001;
          if (held) {
            held.release();
            held = undefined;
          }
          if (locked) {
            await control.query('COMMIT');
            locked = false;
          }
          assert.equal(await pending, false);
          assert.equal(
            (await store.getSubmission(submission.id)).status,
            'judging',
          );
          assert.deepEqual(await store.listVerdicts(submission.id), []);
          const persisted = await control.query(
            'SELECT lease_token, lease_expires_at FROM jobs WHERE id = $1',
            [job.id],
          );
          assert.equal(persisted.rows[0].lease_token, job.leaseToken);
          assert.equal(
            persisted.rows[0].lease_expires_at.toISOString(),
            job.leaseExpiresAt,
          );
        } finally {
          if (held) held.release();
          if (locked) await control.query('ROLLBACK');
          await pending?.catch(() => {});
          await control.end();
          await pool.end();
        }
      });
    }
  }

  test('postgres store: database constraints reject invalid model call metrics', async () => {
    const schema = `${run}_metrics`;
    const { store } = makeFixture(
      { seed: createStoreSeed(), clock: at(OPEN) },
      schema,
    );
    const submission = await store.submit({
      labId: 'lab-sort',
      studentId: 'student-1',
      code: '',
    });
    const db = new pg.Client({
      connectionString: url,
      options: `-c search_path=${schema}`,
    });
    await db.connect();
    try {
      const invalid = [
        [-1, 0, 0, 0],
        [0, -1, 0, 0],
        [0, 0, -1, 0],
        [0, 0, 0, -1],
        [0, 0, 0, 'NaN'],
        [0, 0, 0, 'Infinity'],
        [0, 0, 0, '-Infinity'],
      ];
      for (const metrics of invalid)
        await assert.rejects(
          db.query(
            `INSERT INTO model_calls (id, submission_id, constraint_ids, provider, model,
            request_id, input_tokens, output_tokens, latency_ms, cost_usd, outcome, created_at)
           VALUES ('invalid-log', $1, '[]', 'fake', 'fake', NULL, $2, $3, $4, $5, 'timeout', $6)`,
            [submission.id, ...metrics, OPEN],
          ),
          { code: '23514' },
        );
      assert.equal((await db.query('SELECT * FROM model_calls')).rowCount, 0);
    } finally {
      await db.end();
    }
  });

  // A worker in another process claims a job and dies without completing or
  // failing it. After the lease expires another store recovers the job and
  // exactly one set of verdicts is stored. Wiring the real worker is PA03-T06.
  test('postgres store: a job held by a crashed process is recovered once', async () => {
    const schema = `${run}_crash`;
    const { store } = makeFixture(
      { seed: createStoreSeed(), clock: at(OPEN) },
      schema,
    );
    const submission = await store.submit({
      labId: 'lab-sort',
      studentId: 'student-1',
      code: 'int main() {}',
    });
    const storeModule = new URL(
      '../../dist/db/postgres/index.js',
      import.meta.url,
    ).href;
    const child = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
          const { createPostgresStore } = await import(${JSON.stringify(storeModule)});
          const { store } = createPostgresStore({
            connectionString: process.env.TEST_DATABASE_URL,
            schema: ${JSON.stringify(schema)},
            clock: () => new Date(${JSON.stringify(OPEN)}),
          });
          const job = await store.claim({ workerId: 'worker-crashed', leaseMs: 30000, maxAttempts: 3 });
          process.stdout.write(JSON.stringify(job));
          process.exit(137); // crash: no complete, no fail, no close
        `,
      ],
      { env: process.env, encoding: 'utf8' },
    );
    assert.equal(child.status, 137, child.stderr);
    const crashed = JSON.parse(child.stdout);
    assert.equal(crashed.submissionId, submission.id);
    assert.equal((await store.getSubmission(submission.id)).status, 'judging');

    // Still leased: nobody else can take it.
    assert.equal(
      await store.claim({
        workerId: 'worker-new',
        leaseMs: 30_000,
        maxAttempts: 3,
      }),
      undefined,
    );
    // After the lease, a new store in this test process recovers it.
    const recovered = makeFixture(
      { clock: at('2026-11-09T10:00:31.000Z') },
      schema,
    );
    const job = await recovered.store.claim({
      workerId: 'worker-new',
      leaseMs: 30_000,
      maxAttempts: 3,
    });
    assert.equal(job.id, crashed.id);
    assert.equal(job.attempts, 2);
    const verdicts = [
      passVerdict(submission.id, 'c1'),
      passVerdict(submission.id, 'c2'),
    ];
    assert.equal(
      await recovered.store.complete({
        jobId: crashed.id,
        leaseToken: crashed.leaseToken,
        judgeResult: AC,
        verdicts,
      }),
      false,
    );
    assert.equal(
      await recovered.store.complete({
        jobId: job.id,
        leaseToken: job.leaseToken,
        judgeResult: AC,
        verdicts,
      }),
      true,
    );
    assert.equal((await recovered.store.listVerdicts(submission.id)).length, 2);
  });

  // Holds the lab row lock the way publishLab does, publishes, then commits.
  // A review that started meanwhile must wait and then see the publication.
  const reviewRacesPublish = (name, review) =>
    test(`postgres store: ${name} waits for a concurrent Publish`, async () => {
      const schema = `${run}_race_${name.toLowerCase().replace(/\W+/g, '_')}`;
      const { store } = makeFixture(
        { seed: createStoreSeed(), clock: at(OPEN) },
        schema,
      );
      const submission = await store.submit({
        labId: 'lab-sort',
        studentId: 'student-1',
        code: 'int main() {}',
      });
      const job = await store.claim({
        workerId: 'worker-a',
        leaseMs: 60_000,
        maxAttempts: 3,
      });
      await store.complete({
        jobId: job.id,
        leaseToken: job.leaseToken,
        judgeResult: AC,
        verdicts: [
          passVerdict(submission.id, 'c1'),
          passVerdict(submission.id, 'c2'),
        ],
      });
      const [item] = await store.listReviewItems('lab-sort');

      const publisher = new pg.Client({
        connectionString: url,
        options: `-c search_path=${schema}`,
      });
      await publisher.connect();
      let pending;
      let committed = false;
      try {
        await publisher.query('BEGIN');
        await publisher.query('SELECT 1 FROM labs WHERE id = $1 FOR UPDATE', [
          'lab-sort',
        ]);
        let settled = false;
        pending = review(store, item).finally(() => {
          settled = true;
        });
        await new Promise((resolve) => setTimeout(resolve, 300));
        assert.equal(settled, false, 'the review must wait for the lab lock');
        await publisher.query(
          `INSERT INTO publications (lab_id, published_at, published_by,
             queue_item_count, pass_decision_count, violation_decision_count)
           VALUES ($1, $2, $3, 2, 0, 0)`,
          ['lab-sort', '2026-11-09T15:00:00.000Z', 'ta-1'],
        );
        await publisher.query('COMMIT');
        committed = true;
      } finally {
        // Never leave the lab locked, even when an assertion above fails.
        if (!committed) await publisher.query('ROLLBACK').catch(() => {});
        await publisher.end().catch(() => {});
        if (!committed) await pending?.catch(() => {});
      }

      const result = await pending;
      assert.ok(result === undefined || result === 0);
      assert.equal((await store.getReviewItem(item.id)).taDecision, null);
      assert.deepEqual(await store.listDecisionLog(item.id), []);
    });

  reviewRacesPublish('decide', (store, item) =>
    store.decide({ itemId: item.id, decision: 'violation', taId: 'ta-1' }),
  );
  reviewRacesPublish('confirmPasses', (store) =>
    store.confirmPasses({ labId: 'lab-sort', taId: 'ta-1' }),
  );

  test('postgres store: concurrent workers claim different jobs', async () => {
    const { store } = makeFixture({ seed: createStoreSeed(), clock: at(OPEN) });
    for (const studentId of ['student-1', 'student-2'])
      await store.submit({ labId: 'lab-sort', studentId, code: '' });
    const claims = await Promise.all(
      ['worker-a', 'worker-b', 'worker-c'].map((workerId) =>
        store.claim({ workerId, leaseMs: 60_000, maxAttempts: 3 }),
      ),
    );
    const claimed = claims.filter(Boolean).map((job) => job.id);
    assert.equal(claimed.length, 2);
    assert.equal(new Set(claimed).size, 2);
  });

  test('postgres store: a concurrent publish creates one publication', async () => {
    const { store } = makeFixture({
      seed: createStoreSeed(),
      clock: at('2026-11-09T15:00:00.000Z'),
    });
    const results = await Promise.all(
      [1, 2, 3].map(() =>
        store.publishLab({ labId: 'lab-sort', publishedBy: 'ta-1' }),
      ),
    );
    assert.deepEqual(results.map((r) => r.kind).sort(), [
      'already_published',
      'already_published',
      'published',
    ]);
  });
}
