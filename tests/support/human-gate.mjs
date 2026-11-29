import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStoreSeed, FIXTURE_DEADLINE } from '../../dist/db/index.js';

// Mulberry32 with an instance-local seed; no global Math.random patching.
function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// The same behavioral tests run against both stores, without a model call.
export function defineHumanGate(label, makeFixture) {
  async function setup(t, passCount = 11, random = () => 0.75) {
    const seed = createStoreSeed();
    seed.labs[0].constraints = Array.from(
      { length: passCount + 2 },
      (_, i) => ({
        id: `c${i + 1}`,
        text: `Constraint ${i + 1}`,
        deduction: 0.1,
      }),
    );
    let now = '2026-11-09T10:00:00.000Z';
    const fixture = makeFixture({ seed, clock: () => new Date(now), random });
    t.after(() => fixture.store.close());
    await fixture.ready;
    const { store } = fixture;
    const submission = await store.submit({
      labId: 'lab-sort',
      studentId: 'student-1',
      code: 'int main() {}',
    });
    const job = await store.claim({
      workerId: 'worker',
      leaseMs: 36_000_000,
      maxAttempts: 3,
    });
    const complete = () =>
      store.complete({
        jobId: job.id,
        leaseToken: job.leaseToken,
        judgeResult: {
          verdict: 'AC',
          tests: [{ testId: 't1', verdict: 'AC' }],
        },
        verdicts: seed.labs[0].constraints.map((c, i) => ({
          submissionId: submission.id,
          constraintId: c.id,
          verdict:
            i < passCount ? 'pass' : i === passCount ? 'violation' : 'unsure',
          evidence: i === passCount ? [{ line: 1, text: 'int main() {}' }] : [],
          unsureCause: i === passCount + 1 ? 'timeout' : null,
          reason: null,
          source: 'model',
        })),
      });
    return {
      store,
      complete,
      fixture,
      submission,
      setTime(value) {
        now = value;
      },
    };
  }

  for (const passes of [0, 1, 10, 11]) {
    test(`${label}: samples ceil(10%) of ${passes} passes, keeps all violation/unsure`, async (t) => {
      const h = await setup(t, passes);
      assert.equal(await h.complete(), true);
      h.setTime(FIXTURE_DEADLINE);
      const queue = await h.store.listReviewQueue('lab-sort');
      assert.equal(
        queue.filter((v) => v.verdict === 'pass').length,
        Math.ceil(passes / 10),
      );
      assert.equal(queue.filter((v) => v.verdict !== 'pass').length, 2);
      assert.deepEqual(await h.store.listReviewQueue('lab-sort'), queue);
      const state = await h.store.getReviewState('lab-sort');
      assert.equal(state.samplingReady, true);
      assert.equal(state.pendingCount, queue.length);
    });
  }

  test(`${label}: rounds the pass sample once across students, not once per student`, async (t) => {
    const h = await setup(t, 1);
    await h.complete();
    const second = await h.store.submit({
      labId: 'lab-sort',
      studentId: 'student-2',
      code: 'int main() {}',
    });
    const job = await h.store.claim({
      workerId: 'worker-2',
      leaseMs: 60_000,
      maxAttempts: 3,
    });
    await h.store.complete({
      jobId: job.id,
      leaseToken: job.leaseToken,
      judgeResult: { verdict: 'AC', tests: [] },
      verdicts: ['c1', 'c2', 'c3'].map((constraintId, i) => ({
        submissionId: second.id,
        constraintId,
        verdict: i === 0 ? 'pass' : 'unsure',
        evidence: [],
        unsureCause: i === 0 ? null : 'timeout',
        reason: null,
        source: 'model',
      })),
    });
    h.setTime(FIXTURE_DEADLINE);
    const all = await h.store.listReviewItems('lab-sort');
    assert.equal(all.filter((v) => v.verdict === 'pass').length, 2);
    const queue = await h.store.listReviewQueue('lab-sort');
    assert.equal(queue.filter((v) => v.verdict === 'pass').length, 1);
    assert.equal(queue.filter((v) => v.verdict !== 'pass').length, 4);
  });

  test(`${label}: a superseded job may finish after Publish without changing the counted result`, async (t) => {
    const h = await setup(t);
    // The first job is still judging. A second worker finishes the later submission first.
    const latest = await h.store.submit({
      labId: 'lab-sort',
      studentId: 'student-1',
      code: 'int main() { return 1; }',
    });
    const job = await h.store.claim({
      workerId: 'worker-2',
      leaseMs: 60_000,
      maxAttempts: 3,
    });
    assert.equal(
      await h.store.complete({
        jobId: job.id,
        leaseToken: job.leaseToken,
        judgeResult: { verdict: 'WA', tests: [] },
        verdicts: [],
      }),
      true,
    );
    h.setTime(FIXTURE_DEADLINE);
    const published = await h.store.publishLab({
      labId: 'lab-sort',
      publishedBy: 'ta-1',
    });
    assert.equal(published.kind, 'published');
    assert.equal(await h.complete(), true);
    assert.equal(
      (await h.store.getSubmission(h.submission.id)).status,
      'judged',
    );
    assert.deepEqual(
      (await h.store.listCountedSubmissions('lab-sort')).map((v) => v.id),
      [latest.id],
    );
    assert.deepEqual(await h.store.listReviewItems('lab-sort'), []);
    assert.deepEqual(
      await h.store.getPublication('lab-sort'),
      published.publication,
    );
  });

  test(`${label}: no sample before deadline or while a counted job is unfinished`, async (t) => {
    const h = await setup(t);
    assert.equal(
      (await h.store.getReviewState('lab-sort')).samplingReady,
      false,
    );
    h.setTime(FIXTURE_DEADLINE);
    assert.equal(
      (await h.store.getReviewState('lab-sort')).samplingReady,
      false,
    );
    assert.equal(
      (await h.store.publishLab({ labId: 'lab-sort', publishedBy: 'ta-1' }))
        .kind,
      'pending_reviews',
    );
    h.setTime('2026-11-09T10:00:01.000Z');
    await h.complete();
    assert.equal(
      (await h.store.getReviewState('lab-sort')).samplingReady,
      false,
    );
    assert.equal((await h.store.listReviewQueue('lab-sort')).length, 2);
    h.setTime(FIXTURE_DEADLINE);
    assert.equal(
      (await h.store.getReviewState('lab-sort')).samplingReady,
      true,
    );
  });

  test(`${label}: a replaced counted submission invalidates the sample without inheriting its review`, async (t) => {
    const h = await setup(t);
    await h.complete();
    h.setTime(FIXTURE_DEADLINE);
    const old = await h.store.listReviewQueue('lab-sort');
    for (const item of old)
      await h.store.decide({ itemId: item.id, decision: 'pass', taId: 'ta-1' });
    // Represents a request received before deadline but persisted later.
    h.setTime('2026-11-09T14:59:59.999Z');
    await h.store.submit({
      labId: 'lab-sort',
      studentId: 'student-1',
      code: 'int main() { return 0; }',
    });
    h.setTime(FIXTURE_DEADLINE);
    const state = await h.store.getReviewState('lab-sort');
    assert.equal(state.samplingReady, false);
    assert.ok(state.pendingCount > 0);
    assert.equal(
      (await h.store.publishLab({ labId: 'lab-sort', publishedBy: 'ta-1' }))
        .kind,
      'pending_reviews',
    );
    assert.equal(await h.store.getReviewItem(old[0].id), undefined);
  });

  test(`${label}: concurrent reads keep one sample and injected seeds choose different non-prefix passes`, async (t) => {
    const left = await setup(t, 11, seededRandom(42));
    const right = await setup(t, 11, seededRandom(99));
    for (const h of [left, right]) {
      await h.complete();
      h.setTime(FIXTURE_DEADLINE);
    }
    const queues = await Promise.all(
      Array.from({ length: 4 }, () => left.store.listReviewQueue('lab-sort')),
    );
    for (const q of queues) assert.deepEqual(q, queues[0]);
    const selected = (q) =>
      q.filter((v) => v.verdict === 'pass').map((v) => v.constraintId);
    assert.deepEqual(selected(queues[0]), ['c6', 'c7']);
    assert.notDeepEqual(
      selected(queues[0]),
      selected(await right.store.listReviewQueue('lab-sort')),
    );
  });

  test(`${label}: outside-sample decisions are accessible and audited; unreviewed outside passes do not block`, async (t) => {
    const h = await setup(t);
    await h.complete();
    h.setTime(FIXTURE_DEADLINE);
    const queue = await h.store.listReviewQueue('lab-sort');
    const all = await h.store.listReviewItems('lab-sort');
    const outside = all.filter((v) => !queue.some((q) => q.id === v.id));
    assert.equal(outside.length, 9);
    assert.equal((await h.store.getReviewItem(outside[0].id)).verdict, 'pass');
    await h.store.decide({
      itemId: outside[0].id,
      decision: 'violation',
      taId: 'ta-1',
      evidence: [{ line: 1, text: 'int main() {}' }],
    });
    const log = await h.store.listDecisionLog(outside[0].id);
    assert.equal(log[0].originalVerdict, 'pass');
    assert.equal(log[0].previous, null);
    assert.equal(log[0].next, 'violation');
    assert.equal(log[0].changedBy, 'ta-1');
    assert.equal(log[0].changedAt, FIXTURE_DEADLINE);
    assert.equal(
      (await h.store.publishLab({ labId: 'lab-sort', publishedBy: 'ta-1' }))
        .kind,
      'pending_reviews',
    );
    for (const v of queue)
      await h.store.decide({ itemId: v.id, decision: 'pass', taId: 'ta-1' });
    assert.equal(
      (await h.store.publishLab({ labId: 'lab-sort', publishedBy: 'ta-1' }))
        .kind,
      'published',
    );
    assert.equal(
      await h.store.decide({
        itemId: outside[1].id,
        decision: 'pass',
        taId: 'ta-1',
      }),
      undefined,
    );
  });
}
