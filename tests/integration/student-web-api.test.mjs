import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { request, saveToken } from '../../web/src/api/index.ts';
import {
  createStudentApi,
  studentApiPassword,
} from '../support/student-api.mjs';

test('web API client joins a class, reads a published mark and follows its appeal against Fastify', async (t) => {
  const api = await createStudentApi();
  const { app, base } = api;
  t.after(() => app.close());
  const origin = await app.listen({ host: '127.0.0.1', port: 0 });
  const realFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', (path, init) =>
    realFetch(new URL(path, origin), init),
  );
  for (const [name, value] of Object.entries({
    window: { location: new URL(origin) },
    localStorage: memoryStorage(),
    sessionStorage: memoryStorage(),
  })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    });
  }

  const post = (path, json) => request(path, { method: 'POST', json });
  async function signIn() {
    const { accessToken } = await request('/auth/login', {
      method: 'POST',
      auth: false,
      json: { username: 'student1', password: studentApiPassword },
    });
    saveToken(accessToken);
  }

  await signIn();
  assert.deepEqual((await request('/auth/me')).memberships, []);
  const join = (inviteCode) => post('/classes/join', { inviteCode });
  await assert.rejects(join('00000000'), {
    status: 404,
    slug: 'invite-code-invalid',
  });
  const joined = await join(` ${api.inviteCode.toLowerCase()} `);
  assert.deepEqual(Object.keys(joined.class).sort(), [
    'createdAt',
    'id',
    'name',
    'tas',
  ]);
  assert.deepEqual(joined.class.tas, [{ id: 'ta-1', displayName: 'TA One' }]);
  assert.deepEqual(await join(api.inviteCode), joined);
  assert.equal(
    (await request('/auth/me')).memberships[0].classId,
    joined.class.id,
  );
  const labSummary = async () =>
    (await request(`/classes/${joined.class.id}/labs`)).labs[0];
  assert.equal((await labSummary()).id, 'lab-sort');
  assert.equal((await labSummary()).mine.submitted, false);
  assert.deepEqual(await request(`${base}/marks/mine`), {
    labId: 'lab-sort',
    published: false,
  });

  const { submission } = await request(`${base}/submissions`, {
    method: 'POST',
    headers: { 'Idempotency-Key': randomUUID() },
    json: { code: 'int main() {}' },
  });
  const appealPath = `/submissions/${submission.id}/appeals`;
  const explanation = '  Em muốn xem lại bằng chứng.  ';
  const appealRequest = (constraintId) =>
    post(appealPath, { constraintId, explanation });
  await assert.rejects(appealRequest('c1'), {
    status: 409,
    slug: 'appeal-before-publish',
  });
  await assert.rejects(
    post('/submissions/not-mine/appeals', { constraintId: 'c1', explanation }),
    { status: 404, slug: 'submission-not-found' },
  );
  await api.complete(await api.claim());
  await api.publish();

  const published = await request(`${base}/marks/mine`);
  const summary = await labSummary();
  assert.equal(summary.publishedAt, published.publishedAt);
  assert.equal(summary.mine.score, published.mark.score);
  assert.deepEqual(summary.mine.counted, {
    submissionId: submission.id,
    final: true,
  });
  assert.equal(published.mark.submissionId, submission.id);
  assert.equal(published.mark.score, 3);
  assert.deepEqual(
    published.mark.deductions.map(({ appeal }) => appeal),
    [null, null],
  );
  const { appeal } = await appealRequest('c1');
  assert.equal(appeal.status, 'pending');
  assert.equal(appeal.explanation, explanation);
  assert.equal(appeal.decidedBy, null);
  assert.equal((await labSummary()).mine.pendingAppeals, 1);
  await assert.rejects(appealRequest('c1'), {
    status: 409,
    slug: 'appeal-already-exists',
    extensions: { appealId: appeal.id },
  });
  await api.decide(appeal.id);
  const updated = await request(`${base}/marks/mine`);
  assert.equal(updated.mark.score, 6);
  assert.equal((await labSummary()).mine.score, updated.mark.score);
  assert.equal((await labSummary()).mine.pendingAppeals, 0);
  assert.equal(updated.mark.deductions[0].appeal.status, 'accepted');
  assert.equal(updated.mark.deductions[0].status, 'removed');
  assert.equal(updated.mark.history[0].appealId, appeal.id);

  saveToken(await api.taSession());
  await assert.rejects(
    post(`/appeals/${appeal.id}/decision`, {
      decision: 'rejected',
      reason: 'Second decision',
    }),
    {
      status: 409,
      slug: 'appeal-already-decided',
      extensions: { appealStatus: 'accepted' },
    },
  );
  api.expireAppeals(published.appealDeadline);
  await signIn();
  await assert.rejects(appealRequest('c2'), {
    status: 409,
    slug: 'appeal-window-closed',
    extensions: { appealDeadline: published.appealDeadline },
  });
});

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}
