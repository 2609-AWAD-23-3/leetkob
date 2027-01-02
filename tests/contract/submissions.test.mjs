import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import {
  submissionHarness as harness,
  codeForm,
} from '../support/submissions.mjs';
import { newLab } from '../support/labs.mjs';

test('submission notice identifies the model inputs and who publishes marks', async (t) => {
  const h = await harness(t);
  const response = await h.send('int main() {}');
  assert.equal(response.statusCode, 201);
  assert.match(
    response.json().notice,
    /đề bài, các ràng buộc.*mã nguồn.*loại bỏ comment.*TA duyệt/i,
  );
});

test('mine returns one lab-wide counted selection before and after Publish, including page two', async (t) => {
  const h = await harness(t);
  const path = `/labs/${h.lab.id}/submissions`;
  async function mine(query = '') {
    const response = await h.app.inject({
      url: `${path}/mine${query}`,
      headers: h.headers['student-1'],
    });
    assert.equal(response.statusCode, 200, response.body);
    return response.json();
  }
  assert.equal((await mine()).counted, null);
  const first = await h.send('first');
  assert.equal(first.statusCode, 201, first.body);
  const firstId = first.json().submission.id;
  assert.deepEqual((await mine()).counted, {
    submissionId: firstId,
    final: false,
  });

  h.setTime('2026-11-22T01:00:00.000Z');
  const last = await h.send('second', randomUUID());
  assert.equal(last.statusCode, 201, last.body);
  const lastId = last.json().submission.id;
  const selection = { submissionId: lastId, final: false };
  const page = await mine('?limit=1');
  assert.deepEqual(page.counted, selection);
  assert.ok(page.nextCursor);
  const older = await mine(`?limit=1&cursor=${page.nextCursor}`);
  assert.deepEqual(
    older.submissions.map(({ id }) => id),
    [firstId],
  );
  assert.deepEqual(older.counted, selection);

  for (const expected of [firstId, lastId]) {
    const job = await h.store.claim({
      workerId: 'counted-test',
      leaseMs: 1000,
      maxAttempts: 1,
    });
    assert.equal(job.submissionId, expected);
    const verdict = expected === firstId ? 'AC' : 'WA';
    await h.store.complete({
      jobId: job.id,
      leaseToken: job.leaseToken,
      judgeResult: { verdict, tests: [{ testId: 't1', verdict }] },
      verdicts: [],
    });
  }
  h.setTime(h.lab.deadline);
  const late = await h.send('late', randomUUID());
  assert.equal(late.statusCode, 409, late.body);
  assert.deepEqual((await mine()).counted, selection);
  assert.equal(
    (await h.store.publishLab({ labId: h.lab.id, publishedBy: 'ta-1' })).kind,
    'published',
  );
  const finalPage = await mine(`?limit=1&cursor=${page.nextCursor}`);
  assert.deepEqual(finalPage.counted, { ...selection, final: true });
  const ta = await h.app.inject({ url: path, headers: h.headers['ta-1'] });
  assert.equal(ta.statusCode, 200, ta.body);
  assert.equal('counted' in ta.json(), false);
});

test('submissions: multipart duplicates/missing parts and JSON transport boundaries', async (t) => {
  const h = await harness(t);
  const first = codeForm('x');
  const closing = Buffer.from('--submission-test-boundary--\r\n');
  const duplicate = {
    ...first,
    payload: Buffer.concat([
      first.payload.subarray(0, first.payload.length - closing.length),
      first.payload,
    ]),
  };
  assert.equal((await h.upload(duplicate, randomUUID())).statusCode, 400);
  assert.equal(
    (await h.upload({ ...first, payload: closing }, randomUUID())).statusCode,
    400,
  );
  assert.equal(
    (await h.upload(codeForm('valid', 'MAIN.CPP'), randomUUID())).statusCode,
    201,
  );
  const suffix = JSON.stringify({ code: 'x' });
  const payload = ' '.repeat(1024 * 1024 - Buffer.byteLength(suffix)) + suffix;
  const request = {
    method: 'POST',
    url: `/labs/${h.lab.id}/submissions`,
    headers: {
      ...h.headers['student-1'],
      'idempotency-key': randomUUID(),
      'content-type': 'application/json',
    },
    payload,
  };
  assert.equal((await h.app.inject(request)).statusCode, 201);
  const overflow = await h.app.inject({
    ...request,
    headers: { ...request.headers, 'idempotency-key': randomUUID() },
    payload: ' ' + payload,
  });
  assert.equal(overflow.statusCode, 413);
  assert.equal((await h.send('x', 'not-a-key')).statusCode, 400);
});

test('submissions: database failures are sanitized and never treated as client validation', async (t) => {
  const h = await harness(t);
  h.store.submitIdempotently = async () => {
    throw Object.assign(new Error('private SQL diagnostic'), {
      code: 'ECONNREFUSED',
    });
  };
  const unavailable = await h.send();
  assert.equal(unavailable.statusCode, 503);
  assert.equal(unavailable.body.includes('private SQL'), false);
  h.store.submitIdempotently = async () => {
    throw new TypeError('private internal invariant');
  };
  const internal = await h.send();
  assert.equal(internal.statusCode, 500);
  assert.equal(internal.body.includes('private internal'), false);
});

test('submissions: double-click records one submission/job and enforces ownership', async (t) => {
  const h = await harness(t);
  const [first, replay] = await Promise.all([h.send(), h.send()]);
  assert.equal(first.statusCode, 201, first.body);
  assert.equal(replay.statusCode, 201, replay.body);
  const submission = first.json().submission;
  assert.equal(submission.id, replay.json().submission.id);
  assert.equal(submission.status, 'queued');
  assert.equal(submission.judgeResult, null);
  assert.equal(first.headers.location, `/submissions/${submission.id}`);
  assert.equal(
    [first, replay].filter((r) => r.headers['idempotent-replayed'] === 'true')
      .length,
    1,
  );
  assert.equal((await h.send('different code')).statusCode, 409);
  for (const [user, status] of [
    ['student-1', 200],
    ['ta-1', 200],
    ['student-3', 404],
    ['ta-2', 404],
    ['admin-1', 403],
  ]) {
    const detail = await h.app.inject({
      url: `/submissions/${submission.id}`,
      headers: h.headers[user],
    });
    assert.equal(detail.statusCode, status, detail.body);
  }
  const mine = await h.app.inject({
    url: `/labs/${h.lab.id}/submissions/mine`,
    headers: h.headers['student-1'],
  });
  assert.equal(mine.json().submissions.length, 1);
  assert.equal('code' in mine.json().submissions[0], false);
  assert.equal(mine.json().nextCursor, null);
  const job = await h.store.claim({
    workerId: 'phase3-test',
    leaseMs: 1000,
    maxAttempts: 3,
  });
  assert.ok(job);
  assert.equal(
    await h.store.claim({
      workerId: 'other-worker',
      leaseMs: 1000,
      maxAttempts: 3,
    }),
    undefined,
  );
  const current = await h.send();
  assert.equal(current.json().submission.status, 'judging');
  assert.equal('leaseToken' in current.json().submission, false);
});

test('submissions: deadline rejects new intake but replay and reads survive', async (t) => {
  const h = await harness(t);
  assert.equal((await h.send()).statusCode, 201);
  h.setTime(h.lab.deadline);
  assert.equal((await h.send()).statusCode, 201);
  assert.equal((await h.send('new', randomUUID())).statusCode, 409);
});

test('submissions: UTF-8 file and JSON preserve code and share idempotency', async (t) => {
  const h = await harness(t);
  const code = '// tiếng Việt 😀\r\n int main() { return 0; } \n';
  const first = await h.upload(
    codeForm(
      Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(code)]),
    ),
  );
  assert.equal(first.statusCode, 201, first.body);
  assert.equal(first.json().submission.code, code);
  const replay = await h.send(code);
  assert.equal(replay.statusCode, 201, replay.body);
  assert.equal(replay.json().submission.id, first.json().submission.id);
  assert.equal(replay.headers['idempotent-replayed'], 'true');
  assert.equal(
    (await h.send('this is invalid C++', randomUUID())).statusCode,
    201,
  );
  for (const form of [
    codeForm('x', 'main.zip'),
    codeForm('x', '../main.cpp'),
    codeForm('x', 'C:\\main.cpp'),
    codeForm('x', 'main.cpp', 'other'),
    codeForm(Buffer.from([0xc3, 0x28])),
  ]) {
    assert.equal((await h.upload(form, randomUUID())).statusCode, 400);
  }
});

test('submissions: exact code/body limits and rejected input never reserve a key', async (t) => {
  const h = await harness(t);
  const code = 'é'.repeat(32768);
  assert.equal((await h.send(code)).statusCode, 201);
  const invalid = [
    ['', 400],
    [' \n', 400],
    ['\ud800', 400],
    ['x\u0000', 400],
    [code + 'x', 413],
  ];
  for (const [value, status] of invalid) {
    const result = await h.send(value, randomUUID());
    assert.equal(result.statusCode, status, result.body);
  }
  const bad = await h.app.inject({
    method: 'POST',
    url: `/labs/${h.lab.id}/submissions`,
    headers: { ...h.headers['student-1'], 'idempotency-key': randomUUID() },
    payload: { code: 'x', studentId: 'student-3' },
  });
  assert.equal(bad.statusCode, 400);
  assert.equal(
    (await h.upload(codeForm('x'.repeat(65537)), randomUUID())).statusCode,
    413,
  );
  const retry = await h.send('valid', randomUUID());
  assert.equal(retry.statusCode, 201);
});

test('submissions: role gates precede parsing and draft lab is hidden', async (t) => {
  const h = await harness(t);
  for (const [user, status] of [
    [undefined, 401],
    ['ta-1', 403],
    ['admin-1', 403],
    ['student-3', 404],
  ]) {
    const result = await h.app.inject({
      method: 'POST',
      url: `/labs/${h.lab.id}/submissions`,
      headers: {
        ...(user ? h.headers[user] : {}),
        'content-type': 'application/json',
      },
      payload: Buffer.from([0xff]),
    });
    assert.equal(result.statusCode, status, result.body);
  }
  h.setTime('2026-11-21T23:59:59.999Z');
  assert.equal((await h.send()).statusCode, 404);
  h.setTime(h.lab.opensAt);
  assert.equal((await h.send()).statusCode, 201);
  h.store.getMembership = async () => undefined;
  assert.equal((await h.send()).statusCode, 404);
});

test('submissions: pagination/filter/cursor scope and student summary isolation', async (t) => {
  const h = await harness(t);
  const ids = [];
  for (let i = 0; i < 4; i++)
    ids.push((await h.send(`code${i}`, randomUUID())).json().submission.id);
  const list = (suffix, user = 'ta-1') =>
    h.app.inject({
      url: `/labs/${h.lab.id}/submissions${suffix}`,
      headers: h.headers[user],
    });
  const first = (
    await list('?limit=2&studentId=student-1&status=queued')
  ).json();
  assert.deepEqual(
    first.submissions.map((s) => s.id),
    ids.slice(2).reverse(),
  );
  assert.ok(first.nextCursor);
  const next = (
    await list(
      `?limit=2&studentId=student-1&status=queued&cursor=${first.nextCursor}`,
    )
  ).json();
  assert.deepEqual(
    next.submissions.map((s) => s.id),
    ids.slice(0, 2).reverse(),
  );
  assert.equal(next.nextCursor, null);
  for (const suffix of [
    '?limit=0',
    '?limit=101',
    '?limit=2&limit=3',
    '?status=unknown',
    '?unknown=x',
    '?cursor=bad',
    `?cursor=${first.nextCursor}`,
  ])
    assert.equal((await list(suffix)).statusCode, 400, suffix);
  assert.equal((await list('', 'student-1')).statusCode, 403);
  assert.equal(
    (await list('/mine?studentId=student-3', 'student-1')).statusCode,
    400,
  );
  assert.equal((await list('/mine', 'ta-1')).statusCode, 403);
  assert.deepEqual((await list('?studentId=student-3')).json().submissions, []);
});

test('submissions: limiter includes replay, is per-app and uses Retry-After', async (t) => {
  const h = await harness(t);
  for (let i = 0; i < 10; i++) assert.equal((await h.send()).statusCode, 201);
  const limited = await h.send();
  assert.equal(limited.statusCode, 429);
  assert.equal(limited.headers['retry-after'], '60');
  h.setTime('2026-11-22T00:01:00.000Z');
  assert.equal((await h.send()).statusCode, 201);
  const other = await harness(t);
  assert.equal((await other.send()).statusCode, 201);
});

test('submissions: Swagger describes real routes, file input and safe summaries', async (t) => {
  const h = await harness(t);
  const spec = (await h.app.inject('/docs/json')).json();
  const retry = spec.paths['/submissions/{submissionId}/requeue'].post;
  assert.equal(retry.operationId, 'requeueSubmission');
  assert.deepEqual(retry.security, [{ bearerAuth: [] }]);
  assert.equal(retry.requestBody, undefined);
  for (const status of [202, 400, 401, 403, 404, 409])
    assert.ok(retry.responses[status]);
  const post = spec.paths['/labs/{labId}/submissions'].post;
  assert.equal(
    post.parameters.find((p) => p.name === 'Idempotency-Key').required,
    true,
  );
  assert.ok(
    post.requestBody.content['multipart/form-data'].schema.properties.codeFile,
  );
  assert.equal(
    'code' in spec.components.schemas.SubmissionSummary.properties,
    false,
  );
  assert.ok(spec.paths['/labs/{labId}/submissions/mine']);
  assert.ok(spec.paths['/labs/{labId}/submissions/mine/events']);
  const taStream = spec.paths['/labs/{labId}/events'].get;
  assert.equal(taStream.operationId, 'streamTaLabEvents');
  assert.deepEqual(taStream.security, [{ bearerAuth: [] }]);
  assert.ok(taStream.responses[200].content['text/event-stream']);
  for (const status of [401, 403, 404, 429])
    assert.ok(taStream.responses[status]);
  assert.equal(
    (await h.send(post.requestBody.content['application/json'].example.code))
      .statusCode,
    201,
  );
});

test('requeue: only an assigned TA can recover one failed submission after deadline, once', async (t) => {
  const h = await harness(t);
  const { submission: s } = (await h.send()).json();
  const url = '/submissions/' + s.id + '/requeue';
  const post = (user = 'ta-1', path = url, payload) =>
    h.app.inject({
      method: 'POST',
      url: path,
      headers: h.headers[user] ?? {},
      payload,
    });
  const claim = () =>
    h.store.claim({ workerId: 'qa', maxAttempts: 1, leaseMs: 10000 });
  assert.equal((await post()).statusCode, 409);
  const job = await claim();
  assert.equal((await post()).statusCode, 409);
  await h.store.fail({
    jobId: job.id,
    leaseToken: job.leaseToken,
    error: 'unavailable',
    maxAttempts: 1,
  });
  h.setTime(h.lab.deadline);
  for (const [user, expected] of [
    ['anonymous', 401],
    ['student-1', 403],
    ['student-2', 403],
    ['admin-1', 403],
    ['ta-2', 404],
  ]) {
    assert.equal((await post(user)).statusCode, expected, user);
  }
  assert.equal(
    (await post('ta-1', '/submissions/unknown/requeue')).statusCode,
    404,
  );
  assert.equal(
    (await post('ta-1', url, { code: 'replacement' })).statusCode,
    400,
  );
  assert.equal((await post('ta-1', url + '?status=queued')).statusCode, 400);
  assert.equal((await h.store.getSubmission(s.id)).status, 'failed');
  assert.deepEqual(await h.store.listSubmissionRequeues(s.id), []);
  assert.equal(
    (await h.store.publishLab({ labId: h.lab.id, publishedBy: 'ta-1' })).kind,
    'pending_reviews',
  );
  const notices = [];
  const unsubscribe = h.store.subscribe((event) => notices.push(event));
  const results = await Promise.all([post(), post()]);
  unsubscribe();
  assert.deepEqual(results.map((r) => r.statusCode).sort(), [202, 409]);
  const accepted = results.find((r) => r.statusCode === 202);
  assert.deepEqual(accepted.json(), { submissionId: s.id, status: 'queued' });
  assert.equal(accepted.headers['cache-control'], 'no-store');
  assert.deepEqual(notices, [
    {
      type: 'submission',
      labId: h.lab.id,
      studentId: s.studentId,
      submissionId: s.id,
    },
  ]);
  assert.deepEqual(await h.store.getSubmission(s.id), s);
  assert.deepEqual(await h.store.listSubmissionRequeues(s.id), [
    { requestedBy: 'ta-1', requestedAt: h.lab.deadline },
  ]);
  const next = await claim();
  assert.notEqual(next.id, job.id);
  assert.equal(next.attempts, 1);
  assert.equal(await claim(), undefined);
  await h.store.complete({
    jobId: next.id,
    leaseToken: next.leaseToken,
    judgeResult: { verdict: 'AC', tests: [{ testId: 't1', verdict: 'AC' }] },
    verdicts: [],
  });
  assert.equal((await post()).statusCode, 409);
  assert.equal(
    (await h.store.publishLab({ labId: h.lab.id, publishedBy: 'ta-1' })).kind,
    'published',
  );
  assert.equal((await post()).statusCode, 409);
  assert.equal((await h.store.listSubmissionRequeues(s.id)).length, 1);
});

test('requeue-failed: an assigned TA recovers the lab once and reads the history', async (t) => {
  const h = await harness(t);
  const { submission: s } = (await h.send()).json();
  const base = '/labs/' + h.lab.id + '/submissions/';
  const call = (method, path, user = 'ta-1', payload) =>
    h.app.inject({
      method,
      url: base + path,
      headers: h.headers[user] ?? {},
      payload,
    });
  const post = (user, payload, query = '') =>
    call('POST', 'requeue-failed' + query, user, payload);
  const history = (user, query = '') => call('GET', 'requeues' + query, user);

  const none = await post();
  assert.equal(none.statusCode, 409);
  assert.match(none.json().type, /submission-not-requeueable$/);
  const job = await h.store.claim({
    workerId: 'qa',
    maxAttempts: 1,
    leaseMs: 10000,
  });
  await h.store.fail({
    jobId: job.id,
    leaseToken: job.leaseToken,
    error: 'private worker detail',
    maxAttempts: 1,
  });
  h.setTime(h.lab.deadline);
  for (const [user, expected] of [
    ['anonymous', 401],
    ['student-1', 403],
    ['admin-1', 403],
    ['ta-2', 404],
  ]) {
    assert.equal((await post(user)).statusCode, expected, user);
    assert.equal((await history(user)).statusCode, expected, user);
  }
  assert.equal((await post('ta-1', { all: true })).statusCode, 400);
  assert.equal((await post('ta-1', undefined, '?limit=1')).statusCode, 400);
  assert.equal((await history('ta-1', '?limit=1')).statusCode, 400);
  assert.equal((await h.store.getSubmission(s.id)).status, 'failed');
  assert.deepEqual((await history()).json(), { requeues: [] });

  const results = await Promise.all([post(), post()]);
  assert.deepEqual(results.map((r) => r.statusCode).sort(), [202, 409]);
  assert.deepEqual(results.find((r) => r.statusCode === 202).json(), {
    submissionIds: [s.id],
    status: 'queued',
  });
  const listed = await history();
  assert.equal(listed.headers['cache-control'], 'no-store');
  assert.deepEqual(listed.json(), {
    requeues: [
      {
        submissionId: s.id,
        studentId: s.studentId,
        requestedBy: 'ta-1',
        requestedByDisplayName: 'TA One',
        requestedAt: h.lab.deadline,
      },
    ],
  });

  const next = await h.store.claim({
    workerId: 'qa',
    maxAttempts: 1,
    leaseMs: 10000,
  });
  await h.store.complete({
    jobId: next.id,
    leaseToken: next.leaseToken,
    judgeResult: { verdict: 'WA', tests: [{ testId: 't1', verdict: 'WA' }] },
    verdicts: [],
  });
  assert.equal(
    (await h.store.publishLab({ labId: h.lab.id, publishedBy: 'ta-1' })).kind,
    'published',
  );
  assert.equal((await post()).statusCode, 409);
  assert.equal((await history()).json().requeues.length, 1);
});

test('requeue: a failed older attempt stays frozen after Publish', async (t) => {
  const h = await harness(t);
  const { submission: s } = (await h.send()).json();
  const claim = () =>
    h.store.claim({ workerId: 'qa', maxAttempts: 1, leaseMs: 10000 });
  const old = await claim();
  await h.store.fail({
    jobId: old.id,
    leaseToken: old.leaseToken,
    maxAttempts: 1,
    error: 'unavailable',
  });
  await h.send('int main(){}', randomUUID());
  const latest = await claim();
  await h.store.complete({
    jobId: latest.id,
    leaseToken: latest.leaseToken,
    judgeResult: { verdict: 'WA', tests: [{ testId: 't1', verdict: 'WA' }] },
    verdicts: [],
  });
  h.setTime(h.lab.deadline);
  assert.equal(
    (await h.store.publishLab({ labId: h.lab.id, publishedBy: 'ta-1' })).kind,
    'published',
  );
  for (const id of [s.id, latest.submissionId]) {
    const res = await h.app.inject({
      method: 'POST',
      url: '/submissions/' + id + '/requeue',
      headers: h.headers['ta-1'],
    });
    assert.equal(res.statusCode, 409);
  }
  assert.equal((await h.store.getSubmission(s.id)).status, 'failed');
  assert.equal(await claim(), undefined);
});

test('requeue: judged attempts are never eligible, even before deadline', async (t) => {
  const h = await harness(t);
  for (const verdict of ['AC', 'WA', 'TLE', 'MLE', 'RE', 'CE']) {
    const response = await h.send('int main(){return 0;}', randomUUID());
    assert.equal(response.statusCode, 201);
    const { submission } = response.json();
    const job = await h.store.claim({
      workerId: 'qa',
      maxAttempts: 1,
      leaseMs: 10000,
    });
    const judgeResult = {
      verdict,
      tests: verdict === 'CE' ? [] : [{ testId: 't1', verdict }],
    };
    await h.store.complete({
      jobId: job.id,
      leaseToken: job.leaseToken,
      judgeResult,
      verdicts: [],
    });
    const retry = await h.app.inject({
      method: 'POST',
      url: '/submissions/' + submission.id + '/requeue',
      headers: h.headers['ta-1'],
    });
    assert.equal(retry.statusCode, 409, verdict);
    assert.match(retry.json().type, /submission-not-requeueable$/);
    assert.deepEqual(
      (await h.store.getSubmission(submission.id)).judgeResult,
      judgeResult,
    );
    assert.deepEqual(await h.store.listSubmissionRequeues(submission.id), []);
  }
});

test('a constraint recheck never hides the AC a student already has, staff see the real status', async (t) => {
  const h = await harness(t);
  const lab = await h.store.createLab(
    newLab({
      deadline: '2026-11-22T02:00:00.000Z',
      constraints: [{ id: 'c1', text: 'Rule', deduction: 2 }],
    }),
  );
  const send = (studentId) =>
    h.store.submit({ labId: lab.id, studentId, code: 'int main() {}' });
  const { id } = await send('student-1');
  const claim = () =>
    h.store.claim({ workerId: 'qa', maxAttempts: 1, leaseMs: 10000 });
  const failJob = (job) =>
    h.store.fail({
      jobId: job.id,
      leaseToken: job.leaseToken,
      error: 'unavailable',
      maxAttempts: 1,
    });
  const first = await claim();
  const { constraints, tests } = await h.store.getLab(lab.id);
  await h.store.complete({
    jobId: first.id,
    leaseToken: first.leaseToken,
    judgeResult: {
      verdict: 'AC',
      tests: tests.map((test) => ({ testId: test.id, verdict: 'AC' })),
    },
    verdicts: constraints.map((c) => ({
      submissionId: id,
      constraintId: c.id,
      verdict: 'pass',
      evidence: [],
      unsureCause: null,
      reason: null,
      source: 'model',
    })),
  });
  const get = async (user, url) => {
    const response = await h.app.inject({ url, headers: h.headers[user] });
    assert.equal(response.statusCode, 200, response.body);
    return response.json();
  };
  const shown = async (user, submissionId) => {
    const list = await get(user, `/labs/${lab.id}/submissions/mine`);
    const classes = await get(user, '/classes/class-1/labs');
    return [
      list.submissions.find((row) => row.id === submissionId).status,
      (await get(user, '/submissions/' + submissionId)).submission.status,
      classes.labs.find((row) => row.id === lab.id).mine.lastStatus,
    ];
  };
  const staff = async () => [
    (await get('ta-1', '/submissions/' + id)).submission.status,
    (await get('ta-1', `/labs/${lab.id}/submissions?studentId=student-1`))
      .submissions[0].status,
  ];
  const expectStatus = async (real) => {
    assert.deepEqual(await shown('student-1', id), Array(3).fill('judged'));
    assert.deepEqual(await staff(), [real, real]);
    if (real !== 'judged')
      assert.ok((await h.store.getReviewState(lab.id)).pendingCount > 0);
  };
  await expectStatus('judged');
  const { content } = await h.store.getLabContent(lab.id);
  const edited = await h.store.editLabContent(lab.id, 'ta-1', {
    revision: 0,
    content: {
      ...content,
      constraints: content.constraints.map((c) => ({ ...c, deduction: 0.5 })),
    },
  });
  assert.equal(edited.kind, 'saved');
  await expectStatus('queued');
  const recheck = await claim();
  await expectStatus('judging');
  await failJob(recheck);
  await expectStatus('failed');
  assert.equal(await h.store.requeue(id, null, 'ta-1'), true);
  await expectStatus('queued');
  await claim();

  // A first attempt without a result still shows every step and the failure.
  const other = await send('student-2');
  assert.deepEqual(await shown('student-2', other.id), Array(3).fill('queued'));
  const job = await claim();
  assert.deepEqual(
    await shown('student-2', other.id),
    Array(3).fill('judging'),
  );
  await failJob(job);
  assert.deepEqual(await shown('student-2', other.id), Array(3).fill('failed'));
});
