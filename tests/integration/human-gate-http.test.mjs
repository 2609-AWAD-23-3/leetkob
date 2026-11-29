import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AFTER_DEADLINE,
  LAB,
  reviewHarness,
} from '../support/review-queue.mjs';

test('human gate: real loopback HTTP refuses pending Publish, student and foreign TA', async (t) => {
  const h = await reviewHarness(t);
  await h.seedQueue();
  h.setTime(AFTER_DEADLINE);
  const address = await h.app.listen({ host: '127.0.0.1', port: 0 });
  for (const [user, status, slug] of [
    ['ta-1', 409, 'pending-reviews'],
    ['student-1', 403, 'forbidden'],
    ['ta-2', 403, 'forbidden'],
  ]) {
    const response = await fetch(`${address}/labs/${LAB}/publish`, {
      method: 'POST',
      headers: h.headers[user],
    });
    assert.equal(response.status, status, user);
    const body = await response.json();
    assert.equal(body.type, `https://leetkob.example/problems/${slug}`);
    if (user === 'ta-1') assert.equal(body.pendingCount, 3);
  }
  assert.equal(await h.store.getPublication(LAB), undefined);
});
