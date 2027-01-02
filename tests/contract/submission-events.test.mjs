import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { createApp } from '../../dist/api/app.js';
import { createInMemoryStore, createStoreSeed } from '../../dist/db/index.js';
import {
  createQueueWorker,
  createSimulatedJudgeSubmission,
} from '../../dist/worker/index.js';
import { newLab } from '../support/labs.mjs';

const nowIso = '2026-11-22T00:00:00.000Z';
const endIso = '2026-11-22T01:00:00.000Z';
const tokenHash = (token) => createHash('sha256').update(token).digest('hex');

async function fixture(t, interval = 60_000) {
  let time = nowIso;
  const clock = () => new Date(time);
  const seed = createStoreSeed();
  const { store } = createInMemoryStore({ clock, seed });
  const lab = await store.createLab(
    newLab({
      opensAt: nowIso,
      deadline: endIso,
      constraints: [{ id: 'c1', text: 'Ràng buộc', deduction: 2 }],
    }),
  );
  const draft = await store.createLab(
    newLab({
      opensAt: endIso,
      deadline: '2026-11-23T00:00:00.000Z',
    }),
  );
  const otherLab = await store.createLab(
    newLab({ classId: 'class-2', createdBy: 'ta-2' }),
  );
  const headers = new Map();
  const tokenByUser = new Map();
  for (const [index, userId] of [
    'student-1',
    'student-2',
    'ta-1',
    'ta-2',
    'admin-1',
  ].entries()) {
    const token = Buffer.alloc(32, index + 1).toString('base64url');
    await store.createSession({
      tokenHash: tokenHash(token),
      userId,
      expiresAt: '2026-11-22T12:00:00.000Z',
    });
    tokenByUser.set(userId, token);
    headers.set(userId, {
      authorization: `Bearer ${token}`,
      accept: 'text/event-stream',
    });
  }
  let notify;
  const subscribe = store.subscribe;
  store.subscribe = (listener) => {
    notify = listener;
    const stop = subscribe(listener);
    return () => {
      notify = undefined;
      stop();
    };
  };
  const app = createApp({
    submissions: { store, clock, eventHeartbeatMs: interval },
  });
  const origin = await app.listen({ host: '127.0.0.1', port: 0 });
  t.after(() => app.close());
  const openStream = (path, userId, labId) =>
    fetch(`${origin}/labs/${labId}${path}`, {
      headers: headers.get(userId),
      signal: AbortSignal.timeout(8000),
    });
  return {
    app,
    headers,
    open: (userId, labId = lab.id) =>
      openStream('/submissions/mine/events', userId, labId),
    openTa: (userId, labId = lab.id) => openStream('/events', userId, labId),
    store,
    lab,
    draft,
    otherLab,
    clock,
    setTime: (value) => {
      time = value;
    },
    signal: (value) => notify?.(value),
    revoke: (userId) => store.deleteSession(tokenHash(tokenByUser.get(userId))),
  };
}

function readFrames(response) {
  const decoder = new TextDecoder();
  const reader = response.body.getReader();
  let buffer = '';
  return {
    cancel: () => reader.cancel(),
    async next() {
      while (!buffer.includes('\n\n')) {
        const { value, done } = await reader.read();
        if (done) return null;
        buffer += decoder.decode(value, { stream: true });
      }
      const end = buffer.indexOf('\n\n');
      const frame = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      if (frame === ': ping') return 'ping';
      const [event, data] = frame.split('\n');
      return [event.slice(7), JSON.parse(data.slice(6))];
    },
    async event() {
      let value;
      do {
        value = await this.next();
      } while (value === 'ping');
      return value;
    },
  };
}

test('TA stream requires a TA in the lab class and limits open streams per account', async (t) => {
  const { app, openTa, draft, otherLab } = await fixture(t);
  for (const [status, slug, user, labId] of [
    [401, 'unauthenticated'],
    [403, 'forbidden', 'student-1'],
    [403, 'forbidden', 'admin-1'],
    [404, 'not-found', 'ta-2'],
    [404, 'not-found', 'ta-1', otherLab.id],
    [404, 'not-found', 'ta-1', 'missing'],
    [400, 'validation', 'ta-1', 'bad.id'],
  ]) {
    const response = await openTa(user, labId);
    assert.equal(response.status, status);
    assert.match(
      response.headers.get('content-type'),
      /^application\/problem\+json/,
    );
    assert.match((await response.json()).type, new RegExp(`/${slug}$`));
  }
  const responses = await Promise.all(
    Array.from({ length: 6 }, (_, index) =>
      openTa('ta-1', index % 2 ? draft.id : undefined),
    ),
  );
  assert.equal(responses.filter(({ status }) => status === 200).length, 5);
  const rejected = responses.find(({ status }) => status === 429);
  assert.match((await rejected.json()).type, /\/rate-limited$/);
  const other = await openTa('ta-2', otherLab.id);
  assert.equal(other.status, 200);
  assert.equal(
    other.headers.get('content-type'),
    'text/event-stream; charset=utf-8',
  );
  assert.equal(other.headers.get('cache-control'), 'no-store');
  assert.equal(other.headers.get('x-accel-buffering'), 'no');
  await app.close();
});

test('student stream ignores TA-only and unknown notices while TA gets only IDs for its lab', async (t) => {
  const { open, openTa, store, lab, otherLab, signal, setTime } =
    await fixture(t);
  const student = readFrames(await open('student-1'));
  const ta = readFrames(await openTa('ta-1'));
  const otherTa = readFrames(await openTa('ta-2', otherLab.id));
  const studentSnapshot = await student.event();
  const labSnapshot = ['snapshot', { labId: lab.id }];
  const otherSnapshot = ['snapshot', { labId: otherLab.id }];
  assert.deepEqual(await ta.event(), labSnapshot);
  assert.deepEqual(await otherTa.event(), otherSnapshot);
  const submission = await store.submit({
    labId: lab.id,
    studentId: 'student-2',
    code: 'private source',
  });
  const address = { labId: lab.id, submissionId: submission.id };
  assert.deepEqual(await ta.event(), ['submission', address]);
  const job = await store.claim({
    workerId: 'worker-test',
    leaseMs: 1000,
    maxAttempts: 1,
  });
  assert.deepEqual(await ta.event(), ['submission', address]);
  await store.complete({
    jobId: job.id,
    leaseToken: job.leaseToken,
    judgeResult: { verdict: 'AC', tests: [{ testId: 't1', verdict: 'AC' }] },
    verdicts: [
      {
        submissionId: submission.id,
        constraintId: 'c1',
        verdict: 'violation',
        evidence: [{ line: 1, text: 'private source' }],
        unsureCause: null,
        reason: 'Private model output',
        source: 'model',
      },
    ],
  });
  assert.deepEqual(await ta.event(), ['submission', address]);
  const [item] = await store.listReviewItems(lab.id);
  await store.decide({
    itemId: item.id,
    decision: 'violation',
    taId: 'ta-1',
    evidence: [{ line: 1, text: 'private source' }],
  });
  assert.deepEqual(await ta.event(), ['review', { labId: lab.id }]);
  setTime(endIso);
  assert.equal(
    (await store.publishLab({ labId: lab.id, publishedBy: 'ta-1' })).kind,
    'published',
  );
  assert.deepEqual(await ta.event(), ['published', { labId: lab.id }]);
  assert.deepEqual(await student.event(), [
    'published',
    { labId: lab.id, publishedAt: endIso, counted: null },
  ]);
  const { appeal } = await store.createAppeal({
    submissionId: submission.id,
    constraintId: 'c1',
    explanation: 'Private explanation.',
  });
  assert.deepEqual(await ta.event(), ['appeal', { labId: lab.id }]);
  await store.decideAppeal({
    appealId: appeal.id,
    taId: 'ta-1',
    decision: 'accepted',
    reason: 'Verified.',
  });
  assert.deepEqual(await ta.event(), ['mark', address]);
  signal({ type: 'snapshot' });
  assert.deepEqual(await ta.event(), labSnapshot);
  assert.deepEqual(await student.event(), studentSnapshot);
  assert.deepEqual(await otherTa.event(), otherSnapshot);
  signal({ type: 'future', labId: lab.id });
  signal({ type: 'snapshot' });
  assert.deepEqual(await student.event(), studentSnapshot);
  assert.deepEqual(await otherTa.event(), otherSnapshot);
  await Promise.all([student.cancel(), ta.cancel(), otherTa.cancel()]);
});

test('TA stream rechecks membership and session before sending an event', async (t) => {
  const { openTa, store, lab, otherLab, revoke, signal } = await fixture(t);
  const ta = readFrames(await openTa('ta-1'));
  const otherTa = readFrames(await openTa('ta-2', otherLab.id));
  await ta.event();
  await otherTa.event();
  const getMembership = store.getMembership;
  store.getMembership = (userId, classId) =>
    userId === 'ta-1' ? undefined : getMembership(userId, classId);
  await revoke('ta-2');
  signal({ type: 'review', labId: lab.id });
  signal({ type: 'appeal', labId: otherLab.id });
  assert.equal(await ta.event(), null);
  assert.equal(await otherTa.event(), null);
  assert.equal((await openTa('ta-1')).status, 404);
  assert.equal((await openTa('ta-2', otherLab.id)).status, 401);
});

test('submission stream errors are problem+json before SSE and sixth stream is limited per student', async (t) => {
  const { app, open, draft } = await fixture(t);
  const cases = [
    [401, 'unauthenticated'],
    [403, 'forbidden', 'ta-1'],
    [404, 'not-found', 'student-1', 'missing'],
    [404, 'not-found', 'student-1', draft.id],
    [404, 'not-found', 'student-1', 'lab-other'],
    [400, 'validation', 'student-1', 'bad.id'],
  ];
  for (const [status, slug, user, lab] of cases) {
    const response = await open(user, lab);
    assert.equal(response.status, status);
    assert.match(
      response.headers.get('content-type'),
      /^application\/problem\+json/,
    );
    assert.equal(response.headers.get('cache-control'), 'no-store');
    if (status === 401)
      assert.equal(response.headers.get('www-authenticate'), 'Bearer');
    assert.match((await response.json()).type, new RegExp(`/${slug}$`));
  }
  const parallel = await Promise.all(
    Array.from({ length: 6 }, () => open('student-1')),
  );
  assert.equal(parallel.filter(({ status }) => status === 200).length, 5);
  const rejected = parallel.find(({ status }) => status === 429);
  assert.match((await rejected.json()).type, /\/rate-limited$/);
  // Shutdown cleans up the still-open five responses and listener.
  await app.close();
});

test('student sees judge transitions and mark/publication signals with allowlisted fields only', async (t) => {
  const { open, store, lab, signal, setTime } = await fixture(t, 20);
  const a = await open('student-1');
  const b = await open('student-2');
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(
    a.headers.get('content-type'),
    'text/event-stream; charset=utf-8',
  );
  assert.equal(a.headers.get('cache-control'), 'no-store');
  assert.equal(a.headers.get('x-accel-buffering'), 'no');
  const mine = readFrames(a);
  const other = readFrames(b);
  const empty = ['snapshot', { labId: lab.id, submissions: [], counted: null }];
  assert.deepEqual(await mine.next(), empty);
  assert.deepEqual(await other.next(), empty);
  const submission = await store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'secret source',
  });
  const summary = {
    id: submission.id,
    labId: lab.id,
    studentId: 'student-1',
    status: 'queued',
    submittedAt: nowIso,
    verdict: null,
  };
  const counted = { submissionId: submission.id, final: false };
  assert.deepEqual(await mine.event(), ['submission', { ...summary, counted }]);
  const job = await store.claim({
    workerId: 'worker-test',
    leaseMs: 1000,
    maxAttempts: 1,
  });
  assert.deepEqual(await mine.event(), [
    'submission',
    { ...summary, status: 'judging', counted },
  ]);
  await store.complete({
    jobId: job.id,
    leaseToken: job.leaseToken,
    judgeResult: { verdict: 'AC', tests: [{ testId: 't1', verdict: 'AC' }] },
    verdicts: [
      {
        submissionId: submission.id,
        constraintId: 'c1',
        verdict: 'pass',
        evidence: [],
        unsureCause: null,
        reason: 'model output',
        source: 'model',
      },
    ],
  });
  const judged = { ...summary, status: 'judged', verdict: 'AC' };
  assert.deepEqual(await mine.event(), ['submission', { ...judged, counted }]);
  signal({ type: 'snapshot' });
  assert.deepEqual(await mine.event(), [
    'snapshot',
    { labId: lab.id, submissions: [judged], counted },
  ]);
  // Reading through the next snapshot proves no A submission leaked to B.
  assert.deepEqual(await other.event(), empty);
  for (const item of await store.listReviewItems(lab.id))
    await store.decide({ itemId: item.id, decision: 'pass', taId: 'ta-1' });
  setTime(endIso);
  assert.equal(
    (await store.publishLab({ labId: lab.id, publishedBy: 'ta-1' })).kind,
    'published',
  );
  const published = { labId: lab.id, publishedAt: endIso };
  assert.deepEqual(await mine.event(), [
    'published',
    { ...published, counted: { ...counted, final: true } },
  ]);
  assert.deepEqual(await other.event(), [
    'published',
    { ...published, counted: null },
  ]);
  signal({
    type: 'mark',
    labId: lab.id,
    studentId: 'student-1',
    submissionId: submission.id,
  });
  assert.deepEqual(await mine.event(), [
    'mark',
    { labId: lab.id, submissionId: submission.id },
  ]);
  signal({ type: 'snapshot' });
  assert.deepEqual(await mine.event(), [
    'snapshot',
    {
      labId: lab.id,
      submissions: [judged],
      counted: { ...counted, final: true },
    },
  ]);
  assert.deepEqual(await other.event(), empty);
  await Promise.all([mine.cancel(), other.cancel()]);
});

test('a newer submission changes counted on its own event without notifying another student', async (t) => {
  const { open, store, lab, signal } = await fixture(t);
  const mine = readFrames(await open('student-1'));
  const other = readFrames(await open('student-2'));
  await mine.event();
  const empty = await other.event();
  for (const code of ['first', 'second']) {
    const { id } = await store.submit({
      labId: lab.id,
      studentId: 'student-1',
      code,
    });
    const [kind, event] = await mine.event();
    assert.equal(kind, 'submission');
    assert.equal(event.id, id);
    assert.deepEqual(event.counted, { submissionId: id, final: false });
  }
  signal({ type: 'snapshot' });
  assert.deepEqual(await other.event(), empty);
  await Promise.all([mine.cancel(), other.cancel()]);
});

test('heartbeat closes revoked and expired sessions; reconnection requires auth', async (t) => {
  const { open, revoke, setTime } = await fixture(t, 20);
  const revoked = readFrames(await open('student-1'));
  const expired = readFrames(await open('student-2'));
  assert.equal((await revoked.next())[0], 'snapshot');
  assert.equal((await expired.next())[0], 'snapshot');
  assert.equal(await revoked.next(), 'ping');
  await revoke('student-1');
  assert.equal(await revoked.event(), null);
  assert.equal((await open('student-1')).status, 401);
  setTime('2026-11-22T12:00:00.000Z');
  assert.equal(await expired.event(), null);
  assert.equal((await open('student-2')).status, 401);
});

test('TA requeue emits safe events, a recovered worker finishes and Publish waits for review', async (t) => {
  const { app, store, lab, clock, setTime, openTa, open, headers } =
    await fixture(t);
  const s = await store.submit({
    studentId: 'student-1',
    labId: lab.id,
    code: 'int main(){}',
  });
  const broken = createQueueWorker({
    store,
    clock,
    maxAttempts: 1,
    judgeSubmission: async () => {
      throw new Error('fixture outage');
    },
  });
  assert.equal((await broken.runOnce()).outcome, 'failed');
  setTime(endIso);
  const ta = readFrames(await openTa('ta-1'));
  const student = readFrames(await open('student-1'));
  try {
    assert.equal((await ta.event())[0], 'snapshot');
    assert.equal((await student.event())[1].submissions[0].status, 'failed');
    const publish = () =>
      store.publishLab({ labId: lab.id, publishedBy: 'ta-1' });
    assert.equal((await publish()).kind, 'pending_reviews');
    const res = await app.inject({
      method: 'POST',
      url: '/submissions/' + s.id + '/requeue',
      headers: { authorization: headers.get('ta-1').authorization },
    });
    assert.equal(res.statusCode, 202, res.body);
    const address = { labId: lab.id, submissionId: s.id };
    assert.deepEqual(await ta.event(), ['submission', address]);
    assert.deepEqual(await student.event(), [
      'submission',
      {
        id: s.id,
        labId: lab.id,
        studentId: s.studentId,
        submittedAt: s.submittedAt,
        status: 'queued',
        verdict: null,
        counted: { submissionId: s.id, final: false },
      },
    ]);
    const worker = createQueueWorker({
      store,
      clock,
      judgeSubmission: createSimulatedJudgeSubmission('AC'),
    });
    assert.equal((await worker.runOnce()).outcome, 'completed');
    assert.equal((await store.getSubmission(s.id)).status, 'judged');
    assert.equal((await publish()).kind, 'pending_reviews');
    const [item] = await store.listReviewQueue(lab.id);
    await store.decide({ itemId: item.id, taId: 'ta-1', decision: 'pass' });
    assert.equal((await publish()).kind, 'published');
  } finally {
    await Promise.all([ta.cancel(), student.cancel()]);
  }
});

test('student events keep the AC while a constraint edit is rechecked', async (t) => {
  const { store, lab, clock, open } = await fixture(t);
  const { id } = await store.submit({
    studentId: 'student-1',
    labId: lab.id,
    code: 'int main(){}',
  });
  const worker = (judgeSubmission, evaluateSemanticConstraints) =>
    createQueueWorker({
      store,
      clock,
      maxAttempts: 1,
      judgeSubmission,
      ...(evaluateSemanticConstraints && { evaluateSemanticConstraints }),
    });
  const good = worker(createSimulatedJudgeSubmission('AC'));
  assert.equal((await good.runOnce()).outcome, 'completed');
  const student = readFrames(await open('student-1'));
  try {
    assert.equal((await student.event())[1].submissions[0].status, 'judged');
    const { content } = await store.getLabContent(lab.id);
    await store.editLabContent(lab.id, 'ta-1', {
      revision: 0,
      content: {
        ...content,
        constraints: content.constraints.map((c) => ({ ...c, deduction: 1 })),
      },
    });
    const broken = worker(createSimulatedJudgeSubmission('AC'), async () => {
      throw new Error('fixture outage');
    });
    assert.equal((await broken.runOnce()).outcome, 'failed');
    assert.equal((await store.getSubmission(id)).status, 'failed');
    for (const step of ['queued', 'judging', 'failed']) {
      const [type, data] = await student.event();
      assert.equal(type, 'submission');
      assert.deepEqual([data.status, data.verdict], ['judged', 'AC'], step);
    }
    const late = readFrames(await open('student-1'));
    assert.equal((await late.event())[1].submissions[0].status, 'judged');
    await late.cancel();
  } finally {
    await student.cancel();
  }
});
