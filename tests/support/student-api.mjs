import assert from 'node:assert/strict';
import { createApp } from '../../dist/api/app.js';
import { createSessionPublishIdentityResolver } from '../../dist/api/auth/session.js';
import { createInMemoryStore, createStoreSeed } from '../../dist/db/index.js';
import { passwords } from '../../dist/shared/passwords.js';

export const studentApiPassword = 'student-api-test-password';

// Local walkthrough of the real routes. Only time and the judge output are controlled.
export async function createStudentApi() {
  let now = '2026-11-09T10:00:00.000Z';
  const clock = () => new Date(now);
  const seed = createStoreSeed();
  const passwordHash = await passwords.hash(studentApiPassword);
  for (const user of seed.users) user.passwordHash = passwordHash;
  seed.memberships = seed.memberships.filter(
    ({ userId }) => userId !== 'student-1',
  );
  const lab = seed.labs[0];
  const { store } = createInMemoryStore({ seed, clock });
  const app = createApp({
    auth: { store, clock },
    classes: { store, clock },
    labs: { store, clock },
    submissions: { store, clock },
    reviewQueue: { store },
    publish: {
      store,
      identityResolver: createSessionPublishIdentityResolver(store),
    },
    marks: { store },
  });
  app.addHook('onClose', () => store.close());
  const base = `/labs/${lab.id}`;

  async function callTa(method, url, payload, expected) {
    const response = await app.inject({
      method,
      url,
      headers: { authorization: `Bearer ${await taSession()}` },
      ...(payload === undefined ? {} : { payload }),
    });
    assert.equal(response.statusCode, expected, response.body);
    return response.json();
  }

  let ta;
  async function taSession() {
    if (!ta || Date.parse(ta.expiresAt) <= Date.parse(now)) {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { username: 'ta1', password: studentApiPassword },
      });
      assert.equal(response.statusCode, 200);
      ta = response.json();
    }
    return ta.accessToken;
  }

  return {
    app,
    base,
    taSession,
    inviteCode: (await store.getClass(lab.classId)).inviteCode,
    async claim() {
      const job = await store.claim({
        workerId: 'student-api-test',
        leaseMs: 60_000,
        maxAttempts: 1,
      });
      assert.ok(job);
      return job;
    },
    async complete(job) {
      const submission = await store.getSubmission(job.submissionId);
      const evidence = [{ line: 1, text: submission.code.split('\n')[0] }];
      await store.complete({
        jobId: job.id,
        leaseToken: job.leaseToken,
        judgeResult: {
          verdict: 'AC',
          tests: lab.tests.map(({ id }) => ({ testId: id, verdict: 'AC' })),
        },
        verdicts: lab.constraints.map(({ id }) => ({
          submissionId: job.submissionId,
          constraintId: id,
          verdict: 'violation',
          unsureCause: null,
          evidence,
          reason: 'Vi phạm tại dòng 1.',
          source: 'hard_rule',
        })),
      });
    },
    async publish() {
      now = lab.deadline;
      const queue = await callTa('GET', `${base}/review-queue`, undefined, 200);
      assert.equal(queue.items.length, lab.constraints.length);
      for (const { id } of queue.items)
        await callTa(
          'POST',
          `/review-items/${id}/decision`,
          { decision: 'violation', evidenceLines: [1] },
          200,
        );
      return callTa('POST', `${base}/publish`, undefined, 200);
    },
    decide(appealId) {
      return callTa(
        'POST',
        `/appeals/${appealId}/decision`,
        {
          decision: 'accepted',
          reason: 'Đã kiểm tra lại bằng chứng.',
        },
        200,
      );
    },
    expireAppeals(deadline) {
      now = deadline;
    },
  };
}
