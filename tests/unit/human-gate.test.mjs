import { createInMemoryStore } from '../../dist/db/index.js';
import { defineHumanGate } from '../support/human-gate.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStoreSeed, FIXTURE_DEADLINE } from '../../dist/db/index.js';
import { buildState } from '../../dist/db/in-memory/state.js';
import { createReviewStore } from '../../dist/db/in-memory/reviews.js';
import { createSubmissionStore } from '../../dist/db/in-memory/submissions.js';
import { createJobQueue } from '../../dist/db/in-memory/job-queue.js';

defineHumanGate('in-memory human gate', (options) =>
  createInMemoryStore(options),
);

test('human gate: changed grading inputs reset only affected TA decisions; old audit remains', async () => {
  let now = '2026-11-09T10:00:00.000Z';
  let id = 0;
  const ctx = {
    state: buildState(createStoreSeed()),
    now: () => now,
    nowMs: () => Date.parse(now),
    newId: () => `id-${++id}`,
    random: () => 0.99,
  };
  const reviews = createReviewStore(ctx);
  const submissions = createSubmissionStore(ctx);
  const jobs = createJobQueue(ctx);
  const submission = await submissions.submit({
    labId: 'lab-sort',
    studentId: 'student-1',
    code: 'int main() {}',
  });
  const job = await jobs.claim({
    workerId: 'worker',
    leaseMs: 60_000,
    maxAttempts: 3,
  });
  await jobs.complete({
    jobId: job.id,
    leaseToken: job.leaseToken,
    judgeResult: { verdict: 'AC', tests: [] },
    verdicts: ['c1', 'c2'].map((constraintId) => ({
      submissionId: submission.id,
      constraintId,
      verdict: 'pass',
      evidence: [],
      unsureCause: null,
      reason: null,
      source: 'model',
    })),
  });
  now = FIXTURE_DEADLINE;
  const all = await reviews.listReviewItems('lab-sort');
  for (const item of all)
    await reviews.decide({ itemId: item.id, taId: 'ta-1', decision: 'pass' });
  const first = await reviews.getReviewSnapshot('lab-sort');
  ctx.state.labs.get('lab-sort').constraints[1].text = 'Changed criterion';
  const second = await reviews.getReviewSnapshot('lab-sort');
  assert.equal(first.state.pendingCount, 0);
  assert.equal(second.state.pendingCount, 1);
  assert.equal((await reviews.getReviewItem(all[0].id)).taDecision, 'pass');
  assert.equal((await reviews.getReviewItem(all[1].id)).taDecision, null);
  assert.equal((await reviews.listDecisionLog(all[1].id)).length, 1);
});
