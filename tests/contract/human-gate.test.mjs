import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AFTER_DEADLINE,
  LAB,
  reviewHarness,
} from '../support/review-queue.mjs';

test('human gate API: optional passes can be inspected and changed with evidence and an audit trail', async (t) => {
  const h = await reviewHarness(t);
  await h.seedQueue();
  h.setTime(AFTER_DEADLINE);
  const queue = (await h.queue()).json();
  const all = await h.allItems();
  assert.equal(all.statusCode, 200);
  assert.equal(all.headers['cache-control'], 'no-store');
  assert.equal(queue.items.length, 3);
  assert.equal(all.json().items.length, 4);
  const outside = all
    .json()
    .items.find((v) => !queue.items.some((q) => q.id === v.id));
  assert.equal(outside.verdict, 'pass');
  assert.equal((await h.item(outside.id)).statusCode, 200);
  assert.equal(
    (await h.decide(outside.id, { decision: 'violation' })).statusCode,
    400,
  );
  for (const [user, status] of [
    [null, 401],
    ['student-1', 403],
    ['ta-2', 404],
  ]) {
    assert.equal((await h.allItems(user)).statusCode, status);
    assert.equal((await h.item(outside.id, user)).statusCode, status);
    assert.equal(
      (
        await h.decide(
          outside.id,
          { decision: 'violation', evidenceLines: [4] },
          user,
        )
      ).statusCode,
      status,
    );
  }
  const changed = await h.decide(outside.id, {
    decision: 'violation',
    evidenceLines: [4],
  });
  assert.equal(changed.statusCode, 200, changed.body);
  assert.deepEqual(changed.json().item.taEvidence, [
    { line: 4, text: '  merge_sort(a, 3);' },
  ]);
  const log = await h.store.listDecisionLog(outside.id);
  assert.equal(log.length, 1);
  assert.equal(log[0].originalVerdict, 'pass');
  assert.equal(log[0].next, 'violation');
  assert.equal(log[0].changedBy, 'ta-1');
  assert.equal(log[0].changedAt, AFTER_DEADLINE);
  assert.deepEqual(
    (await h.queue()).json().items.map((v) => v.id),
    queue.items.map((v) => v.id),
  );
});

test('human gate API: direct requests refuse pending/student/foreign TA; optional passes need no confirmation', async (t) => {
  const h = await reviewHarness(t);
  await h.seedQueue();
  h.setTime(AFTER_DEADLINE);
  const pending = await h.publish();
  assert.equal(pending.statusCode, 409);
  assert.match(pending.json().type, /pending-reviews$/);
  for (const user of ['student-1', 'ta-2']) {
    const response = await h.publish(user);
    assert.equal(response.statusCode, 403);
    assert.match(response.json().type, /forbidden$/);
  }
  const queue = (await h.queue()).json();
  for (const v of queue.items)
    assert.equal((await h.decide(v.id, { decision: 'pass' })).statusCode, 200);
  const all = (await h.allItems()).json();
  assert.equal(all.items.filter((v) => v.taDecision === null).length, 1);
  assert.equal((await h.publish()).statusCode, 200);
  assert.equal((await h.allItems('student-1', LAB)).statusCode, 403);
});
