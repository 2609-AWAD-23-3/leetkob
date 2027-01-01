import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import ExcelJS from 'exceljs';
import { createApp } from '../../dist/api/app.js';
import {
  createInMemoryStore,
  createStoreSeed,
  FIXTURE_DEADLINE,
  STORE_FIXTURE_OPENS_AT,
} from '../../dist/db/index.js';

// PA05-T03: docs/contract/marks-appeals.md through HTTP, on the in-memory Store.
const START = '2026-11-09T10:00:00.000Z';
const APPEAL_DEADLINE = '2026-11-16T15:00:00.000Z';
const PROBLEM = 'https://leetkob.example/problems/';
const LAB = 'lab-sort';
const AC = {
  verdict: 'AC',
  tests: [
    { testId: 't1', verdict: 'AC' },
    { testId: 't2', verdict: 'AC' },
  ],
};
const CODE = 'int main() {}';

async function harness(t, { csvRoster = false } = {}) {
  let now = Date.parse(START);
  const clock = () => new Date(now);
  const seed = createStoreSeed();
  // A student and a TA of the other class, for "another class" checks.
  seed.users.push({
    id: 'student-3',
    username: 'student3',
    displayName: 'Student Three',
    role: 'student',
    passwordHash: 'test-hash-student3',
  });
  seed.memberships.push({
    userId: 'student-3',
    classId: 'class-2',
    role: 'student',
  });
  if (csvRoster) {
    const student = seed.users.find(({ id }) => id === 'student-1');
    Object.assign(student, {
      displayName: 'Nguyễn, "An"',
      studentNumber: '00123',
      email: 'private@example.test',
    });
    seed.users.push({
      id: 'student-4',
      username: 'student4',
      displayName: '=1+1',
      role: 'student',
      passwordHash: 'test-hash-student4',
    });
    seed.memberships.push({
      userId: 'student-4',
      classId: 'class-1',
      role: 'student',
    });
  }
  let next = 0;
  const { store } = createInMemoryStore({
    seed,
    clock,
    idGenerator: () => `id-${++next}`,
  });
  const headers = {};
  for (const [index, userId] of [
    'admin-1',
    'ta-1',
    'ta-2',
    'student-1',
    'student-2',
    'student-3',
  ].entries()) {
    const token = Buffer.alloc(32, index + 1).toString('base64url');
    await store.createSession({
      tokenHash: createHash('sha256').update(token).digest('hex'),
      userId,
      expiresAt: '2027-01-01T00:00:00.000Z',
    });
    headers[userId] = { authorization: 'Bearer ' + token };
  }
  const app = createApp({ marks: { store, clock } });
  t.after(() => app.close());
  const call = (user, method, url, payload) =>
    app.inject({
      method,
      url,
      headers: user ? headers[user] : {},
      ...(payload === undefined ? {} : { payload }),
    });
  const judge = async (studentId, values, labId = LAB) => {
    const submission = await store.submit({
      labId,
      studentId,
      code: CODE,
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
      verdicts: Object.entries(values).map(([constraintId, verdict]) => ({
        submissionId: submission.id,
        constraintId,
        verdict,
        evidence:
          verdict === 'violation' ? [{ line: 1, text: 'int main' }] : [],
        unsureCause: null,
        reason: null,
        source: verdict === 'violation' ? 'hard_rule' : 'model',
      })),
    });
    return submission;
  };
  // Walkthrough steps 2-3: student-1 complies, student-2 violates both.
  const one = await judge('student-1', { c1: 'pass', c2: 'pass' });
  const two = await judge('student-2', { c1: 'violation', c2: 'violation' });
  const publish = async (labId = LAB, taId = 'ta-1') => {
    now = Date.parse(FIXTURE_DEADLINE);
    for (const item of await store.listReviewQueue(labId))
      if (item.verdict === 'violation')
        await store.decide({
          itemId: item.id,
          decision: 'violation',
          taId,
        });
    await store.confirmPasses({ labId, taId });
    assert.equal(
      (await store.publishLab({ labId, publishedBy: taId })).kind,
      'published',
    );
  };
  return {
    app,
    store,
    call,
    one,
    two,
    publish,
    judge,
    set: (iso) => {
      now = Date.parse(iso);
    },
  };
}

function assertProblem(response, status, slug) {
  assert.equal(response.statusCode, status, response.body);
  assert.match(response.headers['content-type'], /application\/problem\+json/);
  const body = response.json();
  assert.equal(body.type, PROBLEM + slug);
  assert.equal(body.status, status);
  assert.equal(response.headers['cache-control'], 'no-store');
  return body;
}

const appealBody = (constraintId = 'c1') => ({
  constraintId,
  explanation: 'I wrote my own sort.',
});

test('marks: role is checked before any lookup', async (t) => {
  const h = await harness(t);
  const studentOnly = [['POST', `/submissions/${h.two.id}/appeals`]];
  const taOnly = [
    ['GET', `/labs/${LAB}/marks`],
    ['GET', `/labs/missing/marks`],
    ['POST', `/submissions/${h.two.id}/mark-adjustments`],
    ['GET', `/labs/${LAB}/appeals`],
    ['POST', '/appeals/missing/decision'],
  ];
  for (const [method, url] of [
    ...studentOnly,
    ...taOnly,
    ['GET', `/labs/${LAB}/marks/mine`],
    ['GET', `/submissions/${h.two.id}/mark`],
    ['GET', '/appeals/missing'],
  ])
    assertProblem(
      await h.call(undefined, method, url, {}),
      401,
      'unauthenticated',
    );
  for (const [method, url] of studentOnly)
    for (const user of ['admin-1', 'ta-1'])
      assertProblem(await h.call(user, method, url, {}), 403, 'forbidden');
  for (const [method, url] of taOnly)
    for (const user of ['admin-1', 'student-1'])
      assertProblem(await h.call(user, method, url, {}), 403, 'forbidden');
  for (const user of ['admin-1', 'ta-1'])
    assertProblem(
      await h.call(user, 'GET', `/labs/${LAB}/marks/mine`),
      403,
      'forbidden',
    );
});

test('marks: A1 — an appeal before Publish is refused with appeal-before-publish, even with a made-up body', async (t) => {
  const h = await harness(t);
  for (const body of [appealBody(), {}, { anything: 1 }])
    assertProblem(
      await h.call(
        'student-2',
        'POST',
        `/submissions/${h.two.id}/appeals`,
        body,
      ),
      409,
      'appeal-before-publish',
    );
  assert.deepEqual(await h.store.listLabAppeals(LAB), []);
});

test("marks: A2 — appealing another student's submission answers submission-not-found, before and after Publish", async (t) => {
  const h = await harness(t);
  const attempt = (user, id = h.two.id) =>
    h.call(user, 'POST', `/submissions/${id}/appeals`, appealBody());
  assertProblem(await attempt('student-1'), 404, 'submission-not-found');
  await h.publish();
  const other = assertProblem(
    await attempt('student-1'),
    404,
    'submission-not-found',
  );
  const missing = assertProblem(
    await attempt('student-1', 'missing'),
    404,
    'submission-not-found',
  );
  assert.equal(other.detail, missing.detail, 'existence is not revealed');
  assertProblem(await attempt('student-3'), 404, 'submission-not-found');
  assert.deepEqual(await h.store.listLabAppeals(LAB), []);
});

test('marks: appeal check order after Publish: body, window, deduction, second appeal', async (t) => {
  const h = await harness(t);
  await h.publish();
  const url = `/submissions/${h.two.id}/appeals`;
  for (const body of [
    {},
    { constraintId: 'c1' },
    { constraintId: 'c1', explanation: '   ' },
    { constraintId: 'c1', explanation: 'x'.repeat(2001) },
    { ...appealBody(), extra: true },
  ])
    assert.ok(
      assertProblem(
        await h.call('student-2', 'POST', url, body),
        400,
        'validation',
      ).errors.length > 0,
    );
  assertProblem(
    await h.call('student-2', 'POST', url, appealBody('c9')),
    404,
    'deduction-not-found',
  );
  assertProblem(
    await h.call(
      'student-1',
      'POST',
      `/submissions/${h.one.id}/appeals`,
      appealBody(),
    ),
    404,
    'deduction-not-found',
  );
  const created = await h.call('student-2', 'POST', url, appealBody());
  assert.equal(created.statusCode, 201, created.body);
  const { appeal } = created.json();
  assert.equal(created.headers.location, `/appeals/${appeal.id}`);
  assert.equal(appeal.status, 'pending');
  const second = assertProblem(
    await h.call('student-2', 'POST', url, appealBody()),
    409,
    'appeal-already-exists',
  );
  assert.equal(second.appealId, appeal.id);
  h.set(APPEAL_DEADLINE);
  const late = assertProblem(
    await h.call('student-2', 'POST', url, appealBody('c2')),
    409,
    'appeal-window-closed',
  );
  assert.equal(late.appealDeadline, APPEAL_DEADLINE);
  // Step 6 (body) comes before step 7 (window).
  assertProblem(await h.call('student-2', 'POST', url, {}), 400, 'validation');
});

test('marks: an appeal on a submission that is not counted is refused', async (t) => {
  const h = await harness(t);
  const later = await h.store.submit({
    labId: LAB,
    studentId: 'student-1',
    code: CODE,
  });
  const job = await h.store.claim({
    workerId: 'worker-a',
    leaseMs: 60_000,
    maxAttempts: 3,
  });
  await h.store.complete({
    jobId: job.id,
    leaseToken: job.leaseToken,
    judgeResult: AC,
    verdicts: ['c1', 'c2'].map((constraintId) => ({
      submissionId: later.id,
      constraintId,
      verdict: 'pass',
      evidence: [],
      unsureCause: null,
      reason: null,
      source: 'model',
    })),
  });
  await h.publish();
  assertProblem(
    await h.call(
      'student-1',
      'POST',
      `/submissions/${h.one.id}/appeals`,
      appealBody(),
    ),
    409,
    'submission-not-counted',
  );
  assertProblem(
    await h.call('ta-1', 'POST', `/submissions/${h.one.id}/mark-adjustments`, {
      score: 9,
      reason: 'x',
    }),
    409,
    'submission-not-counted',
  );
});

test('marks: a student can read publication status only once the lab opens', async (t) => {
  const h = await harness(t);
  const path = '/labs/' + LAB + '/marks/mine';
  h.set(new Date(Date.parse(STORE_FIXTURE_OPENS_AT) - 1).toISOString());
  assertProblem(await h.call('student-2', 'GET', path), 404, 'not-found');
  assert.equal(
    (await h.call('ta-1', 'GET', '/labs/' + LAB + '/marks')).statusCode,
    200,
  );

  h.set(STORE_FIXTURE_OPENS_AT);
  const open = await h.call('student-2', 'GET', path);
  assert.equal(open.statusCode, 200);
  assert.deepEqual(open.json(), { labId: LAB, published: false });
});

test('marks: before Publish a student sees only that the lab is not published', async (t) => {
  const h = await harness(t);
  const mine = await h.call('student-2', 'GET', `/labs/${LAB}/marks/mine`);
  assert.equal(mine.statusCode, 200);
  assert.deepEqual(mine.json(), { labId: LAB, published: false });
  assertProblem(
    await h.call('student-2', 'GET', `/submissions/${h.two.id}/mark`),
    409,
    'lab-not-published',
  );
  assertProblem(
    await h.call('student-3', 'GET', `/labs/${LAB}/marks/mine`),
    404,
    'not-found',
  );
  const sheet = (await h.call('ta-1', 'GET', `/labs/${LAB}/marks`)).json();
  assert.equal(sheet.published, false);
  assert.equal(sheet.publishedAt, null);
  assert.deepEqual(
    sheet.marks.map(({ studentId, score }) => [studentId, score]),
    [
      ['student-1', null],
      ['student-2', null],
    ],
  );
  // The TA may read a mark before Publish (it is the review in progress).
  assert.equal(
    (await h.call('ta-1', 'GET', `/submissions/${h.two.id}/mark`)).statusCode,
    200,
  );
  assertProblem(
    await h.call('ta-1', 'POST', `/submissions/${h.two.id}/mark-adjustments`, {
      score: 5,
      reason: 'x',
    }),
    409,
    'lab-not-published',
  );
});

test('marks: after Publish each student reads their mark and deductions, never verdict internals', async (t) => {
  const h = await harness(t);
  await h.publish();
  const mine = await h.call('student-2', 'GET', `/labs/${LAB}/marks/mine`);
  assert.equal(mine.statusCode, 200);
  const body = mine.json();
  assert.deepEqual(Object.keys(body).sort(), [
    'appealDeadline',
    'labId',
    'mark',
    'published',
    'publishedAt',
  ]);
  assert.equal(body.published, true);
  assert.equal(body.publishedAt, FIXTURE_DEADLINE);
  assert.equal(body.appealDeadline, APPEAL_DEADLINE);
  assert.equal(body.mark.score, 3);
  assert.deepEqual(
    body.mark.deductions.map((d) => Object.keys(d).sort()),
    [0, 1].map(() => [
      'appeal',
      'constraintId',
      'constraintText',
      'deduction',
      'evidence',
      'reason',
      'status',
    ]),
  );
  assert.doesNotMatch(mine.body, /unsure|"verdict"|sample|taDecision/);
  assert.equal(
    (await h.call('student-1', 'GET', `/labs/${LAB}/marks/mine`)).json().mark
      .score,
    10,
  );
  const own = await h.call('student-2', 'GET', `/submissions/${h.two.id}/mark`);
  assert.deepEqual(own.json(), { mark: body.mark });
  assertProblem(
    await h.call('student-1', 'GET', `/submissions/${h.two.id}/mark`),
    404,
    'submission-not-found',
  );
  assertProblem(
    await h.call('ta-2', 'GET', `/submissions/${h.two.id}/mark`),
    404,
    'submission-not-found',
  );
  assertProblem(
    await h.call('ta-2', 'GET', `/labs/${LAB}/marks`),
    404,
    'not-found',
  );
  const sheet = (await h.call('ta-1', 'GET', `/labs/${LAB}/marks`)).json();
  assert.equal(sheet.appealDeadline, APPEAL_DEADLINE);
  assert.deepEqual(sheet.marks, [
    {
      studentId: 'student-1',
      displayName: 'Student One',
      submissionId: h.one.id,
      score: 10,
      deductionCount: 0,
      deductionTotal: 0,
      pendingAppealCount: 0,
      acceptedAppealCount: 0,
      rejectedAppealCount: 0,
    },
    {
      studentId: 'student-2',
      displayName: 'Student Two',
      submissionId: h.two.id,
      score: 3,
      deductionCount: 2,
      deductionTotal: 7,
      pendingAppealCount: 0,
      acceptedAppealCount: 0,
      rejectedAppealCount: 0,
    },
  ]);
});

test('marks: reject with a reason is shown to the student; accept changes the published mark and records who, when, why', async (t) => {
  const h = await harness(t);
  await h.publish();
  const url = `/submissions/${h.two.id}/appeals`;
  const first = (
    await h.call('student-2', 'POST', url, appealBody('c1'))
  ).json().appeal;
  const second = (
    await h.call('student-2', 'POST', url, appealBody('c2'))
  ).json().appeal;
  const studentRow = async () =>
    (await h.call('ta-1', 'GET', `/labs/${LAB}/marks`))
      .json()
      .marks.find(({ studentId }) => studentId === 'student-2');
  assert.equal((await studentRow()).pendingAppealCount, 2);
  for (const body of [
    {},
    { decision: 'rejected' },
    { decision: 'rejected', reason: ' ' },
    { decision: 'maybe', reason: 'x' },
  ])
    assertProblem(
      await h.call('ta-1', 'POST', `/appeals/${first.id}/decision`, body),
      400,
      'validation',
    );
  assertProblem(
    await h.call('ta-2', 'POST', `/appeals/${first.id}/decision`, {
      decision: 'rejected',
      reason: 'x',
    }),
    404,
    'not-found',
  );
  const rejected = await h.call(
    'ta-1',
    'POST',
    `/appeals/${first.id}/decision`,
    {
      decision: 'rejected',
      reason: 'Line 1 calls std::sort.',
    },
  );
  assert.equal(rejected.statusCode, 200, rejected.body);
  assert.equal(rejected.json().mark.score, 3);
  const seen = (await h.call('student-2', 'GET', `/appeals/${first.id}`)).json()
    .appeal;
  assert.equal(seen.status, 'rejected');
  assert.equal(seen.decisionReason, 'Line 1 calls std::sort.');
  assert.deepEqual(seen.decidedBy, { id: 'ta-1', displayName: 'TA One' });
  assert.equal(seen.decidedAt, FIXTURE_DEADLINE);
  assertProblem(
    await h.call('student-1', 'GET', `/appeals/${first.id}`),
    404,
    'not-found',
  );
  const again = assertProblem(
    await h.call('ta-1', 'POST', `/appeals/${first.id}/decision`, {
      decision: 'accepted',
      reason: 'Reopen.',
    }),
    409,
    'appeal-already-decided',
  );
  assert.equal(again.appealStatus, 'rejected');
  // No reopen: a second appeal on the rejected deduction is refused.
  assertProblem(
    await h.call('student-2', 'POST', url, appealBody('c1')),
    409,
    'appeal-already-exists',
  );

  const accepted = await h.call(
    'ta-1',
    'POST',
    `/appeals/${second.id}/decision`,
    {
      decision: 'accepted',
      reason: 'Merge sort is implemented by hand.',
    },
  );
  assert.equal(accepted.statusCode, 200, accepted.body);
  assert.equal(accepted.json().appeal.status, 'accepted');
  const mine = (
    await h.call('student-2', 'GET', `/labs/${LAB}/marks/mine`)
  ).json().mark;
  assert.equal(mine.score, 7);
  assert.deepEqual(
    mine.deductions.map(({ status, appeal }) => [status, appeal.status]),
    [
      ['active', 'rejected'],
      ['removed', 'accepted'],
    ],
  );
  assert.deepEqual(mine.history, [
    {
      kind: 'appeal-accepted',
      scoreBefore: 3,
      scoreAfter: 7,
      reason: 'Merge sort is implemented by hand.',
      by: { id: 'ta-1', displayName: 'TA One' },
      at: FIXTURE_DEADLINE,
      appealId: second.id,
    },
  ]);
  const row = await studentRow();
  assert.equal(row.score, 7);
  assert.equal(row.deductionTotal, 3);
  assert.equal(row.pendingAppealCount, 0);
  assert.equal(row.acceptedAppealCount, 1);
  assert.equal(row.rejectedAppealCount, 1);
  const list = await h.call(
    'ta-1',
    'GET',
    `/labs/${LAB}/appeals?status=accepted`,
  );
  assert.deepEqual(
    list.json().appeals.map(({ id }) => id),
    [second.id],
  );
  assertProblem(
    await h.call('ta-1', 'GET', `/labs/${LAB}/appeals?status=open`),
    400,
    'validation',
  );
});

test('marks: two concurrent appeals on one deduction give one 201 and one appeal-already-exists', async (t) => {
  const h = await harness(t);
  await h.publish();
  const url = `/submissions/${h.two.id}/appeals`;
  const responses = await Promise.all([
    h.call('student-2', 'POST', url, appealBody()),
    h.call('student-2', 'POST', url, appealBody()),
  ]);
  assert.deepEqual(responses.map((r) => r.statusCode).sort(), [201, 409]);
  assert.equal(
    responses.find((r) => r.statusCode === 409).json().type,
    PROBLEM + 'appeal-already-exists',
  );
});

test('marks: the TA adjusts a published mark with a reason; history keeps the old mark', async (t) => {
  const h = await harness(t);
  await h.publish();
  const url = `/submissions/${h.two.id}/mark-adjustments`;
  for (const body of [
    {},
    { score: 5 },
    { score: 5, reason: '' },
    { score: 10.5, reason: 'x' },
    { score: -1, reason: 'x' },
    { score: 5.555, reason: 'x' },
    { score: '5', reason: 'x' },
  ])
    assertProblem(await h.call('ta-1', 'POST', url, body), 400, 'validation');
  assertProblem(
    await h.call('ta-2', 'POST', url, { score: 5, reason: 'x' }),
    404,
    'submission-not-found',
  );
  const adjusted = await h.call('ta-1', 'POST', url, {
    score: 4.5,
    reason: 'Half a mark back for c2.',
  });
  assert.equal(adjusted.statusCode, 201, adjusted.body);
  assert.equal(adjusted.json().mark.score, 4.5);
  const mine = (
    await h.call('student-2', 'GET', `/labs/${LAB}/marks/mine`)
  ).json().mark;
  assert.equal(mine.score, 4.5);
  const sheet = (await h.call('ta-1', 'GET', `/labs/${LAB}/marks`)).json();
  assert.equal(sheet.marks[1].score, 4.5);
  assert.equal(sheet.marks[1].deductionTotal, 7);
  assert.deepEqual(
    mine.history.map(({ kind, scoreBefore, scoreAfter, reason }) => [
      kind,
      scoreBefore,
      scoreAfter,
      reason,
    ]),
    [['adjustment', 3, 4.5, 'Half a mark back for c2.']],
  );
});

test('marks exports CSV and XLSX only for the assigned TA after Publish, with current scores and protected text', async (t) => {
  const h = await harness(t, { csvRoster: true });
  const path = `/labs/${LAB}/marks/export.csv`;
  const csv = (user = 'ta-1') => h.call(user, 'GET', path);
  const xlsxPath = `/labs/${LAB}/marks/export.xlsx`;
  for (const url of [path, xlsxPath]) {
    assertProblem(await h.call(undefined, 'GET', url), 401, 'unauthenticated');
    assertProblem(await h.call('student-1', 'GET', url), 403, 'forbidden');
    assertProblem(await h.call('admin-1', 'GET', url), 403, 'forbidden');
    assertProblem(await h.call('ta-2', 'GET', url), 404, 'not-found');
    assertProblem(
      await h.call('ta-1', 'GET', url.replace(LAB, 'missing')),
      404,
      'not-found',
    );
    assertProblem(await h.call('ta-1', 'GET', url), 409, 'lab-not-published');
  }
  await h.publish();
  assertProblem(await csv('ta-2'), 404, 'not-found');
  assertProblem(await h.call('ta-2', 'GET', xlsxPath), 404, 'not-found');

  const exported = await csv();
  assert.equal(exported.statusCode, 200, exported.body);
  assert.equal(exported.headers['content-type'], 'text/csv; charset=utf-8');
  assert.equal(exported.headers['cache-control'], 'no-store');
  assert.equal(
    exported.headers['content-disposition'],
    'attachment; filename="bang-diem-lab-sort.csv"',
  );
  const initial = [
    '\uFEFFMSSV,Họ tên,Username,Điểm',
    `"","'=1+1","student4",`,
    '"00123","Nguyễn, ""An""","student1",10',
    '"","Student Two","student2",3',
    '',
  ].join('\r\n');
  assert.equal(exported.body, initial);
  const xlsx = async () => {
    const response = await h.call('ta-1', 'GET', xlsxPath);
    assert.equal(response.statusCode, 200);
    assert.equal(
      response.headers['content-type'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    assert.equal(response.headers['cache-control'], 'no-store');
    assert.equal(
      response.headers['content-disposition'],
      'attachment; filename="bang-diem-lab-sort.xlsx"',
    );
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(response.rawPayload);
    assert.equal(book.worksheets.length, 1);
    const sheet = book.getWorksheet('Bảng điểm');
    assert.ok(sheet);
    return sheet;
  };
  const sheet = await xlsx();
  assert.deepEqual(sheet.getRow(1).values.slice(1), [
    'MSSV',
    'Họ tên',
    'Username',
    'Điểm',
  ]);
  assert.equal(sheet.getRow(1).font.bold, true);
  assert.equal(sheet.getRow(1).height, 28);
  assert.equal(sheet.getRow(3).height, 22);
  assert.deepEqual(
    sheet.columns.map(({ width }) => width),
    [18, 42, 36, 12],
  );
  assert.equal(sheet.views[0].ySplit, 1);
  assert.equal(sheet.autoFilter, 'A1:D4');
  assert.equal(sheet.getCell('B2').type, ExcelJS.ValueType.String);
  assert.equal(sheet.getCell('B2').value, '=1+1');
  assert.equal(sheet.getCell('A3').value, '00123');
  assert.equal(sheet.getCell('B3').value, 'Nguyễn, "An"');
  assert.equal(sheet.getCell('D3').value, 10);
  assert.equal(sheet.getCell('D3').numFmt, '0.00');
  assert.equal(sheet.getCell('D2').value, null);
  assert.equal(sheet.getCell('A4').value, null);
  assert.equal(sheet.getCell('D4').value, 3);
  const { marks } = (await h.call('ta-1', 'GET', `/labs/${LAB}/marks`)).json();
  assert.equal(
    marks.some((row) => 'username' in row || 'studentNumber' in row),
    false,
  );

  const appeal = await h.call(
    'student-2',
    'POST',
    `/submissions/${h.two.id}/appeals`,
    appealBody('c1'),
  );
  assert.equal(appeal.statusCode, 201, appeal.body);
  const decision = await h.call(
    'ta-1',
    'POST',
    `/appeals/${appeal.json().appeal.id}/decision`,
    {
      decision: 'accepted',
      reason: 'The deduction should be removed.',
    },
  );
  assert.equal(decision.statusCode, 200, decision.body);
  assert.equal(
    (await csv()).body,
    initial.replace('"student2",3', '"student2",6'),
  );
  assert.equal((await xlsx()).getCell('D4').value, 6);
  for (const score of [8.5, 0]) {
    const adjusted = await h.call(
      'ta-1',
      'POST',
      `/submissions/${h.two.id}/mark-adjustments`,
      {
        score,
        reason: 'Adjust the published mark.',
      },
    );
    assert.equal(adjusted.statusCode, 201, adjusted.body);
    assert.equal(
      (await csv()).body,
      initial.replace('"student2",3', `"student2",${score}`),
    );
    assert.equal((await xlsx()).getCell('D4').value, score);
  }
});

test('marks: OpenAPI lists the operations; examples run and error examples match', async (t) => {
  const h = await harness(t);
  const spec = (await h.app.inject('/docs/json')).json();
  const operations = Object.entries(spec.paths)
    .filter(([path]) => path !== '/ta/appeals')
    .flatMap(([path, item]) =>
      Object.keys(item).map((method) => `${method.toUpperCase()} ${path}`),
    )
    .sort();
  assert.deepEqual(operations, [
    'GET /appeals/{appealId}',
    'GET /labs/{labId}/appeals',
    'GET /labs/{labId}/marks',
    'GET /labs/{labId}/marks/export.csv',
    'GET /labs/{labId}/marks/export.xlsx',
    'GET /labs/{labId}/marks/mine',
    'GET /submissions/{submissionId}/mark',
    'POST /appeals/{appealId}/decision',
    'POST /submissions/{submissionId}/appeals',
    'POST /submissions/{submissionId}/mark-adjustments',
  ]);
  for (const operation of operations) {
    const [method, path] = operation.split(' ');
    assert.deepEqual(
      spec.paths[path][method.toLowerCase()].security,
      [{ bearerAuth: [] }],
      operation,
    );
  }
  const csv = spec.paths['/labs/{labId}/marks/export.csv'].get.responses;
  const xlsx = spec.paths['/labs/{labId}/marks/export.xlsx'].get.responses;
  assert.equal(
    xlsx[200].content[
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ].schema.format,
    'binary',
  );
  assert.match(
    xlsx[409].content['application/problem+json'].example.type,
    /lab-not-published$/,
  );
  assert.equal(csv[200].content['text/csv'].schema.type, 'string');
  assert.equal(
    csv[200].headers['Content-Disposition'].example,
    'attachment; filename="bang-diem-lab-sort.csv"',
  );
  assert.match(
    csv[409].content['application/problem+json'].example.type,
    /lab-not-published$/,
  );
  assert.deepEqual(
    Object.keys(spec.components.schemas.Deduction.properties).sort(),
    [
      'appeal',
      'constraintId',
      'constraintText',
      'deduction',
      'evidence',
      'reason',
      'status',
    ],
  );
  const example = (path, method) =>
    spec.paths[path][method].requestBody.content['application/json'].example;
  const problem = (path, status) =>
    spec.paths[path].post.responses[status].content['application/problem+json']
      .example;
  const appeals = '/submissions/{submissionId}/appeals';
  const decision = '/appeals/{appealId}/decision';

  // The 409 example of createAppeal is A1, as the walkthrough sees it.
  const early = await h.call(
    'student-2',
    'POST',
    `/submissions/${h.two.id}/appeals`,
    example(appeals, 'post'),
  );
  const a1 = problem(appeals, 409);
  assert.deepEqual(early.json(), a1);

  await h.publish();
  const created = await h.call(
    'student-2',
    'POST',
    `/submissions/${h.two.id}/appeals`,
    example(appeals, 'post'),
  );
  assert.equal(created.statusCode, 201, created.body);
  const appealId = created.json().appeal.id;
  const decided = await h.call(
    'ta-1',
    'POST',
    `/appeals/${appealId}/decision`,
    example(decision, 'post'),
  );
  assert.equal(decided.statusCode, 200, decided.body);
  const again = await h.call(
    'ta-1',
    'POST',
    `/appeals/${appealId}/decision`,
    example(decision, 'post'),
  );
  assert.deepEqual(again.json(), problem(decision, 409));
  const adjusted = await h.call(
    'ta-1',
    'POST',
    `/submissions/${h.two.id}/mark-adjustments`,
    example('/submissions/{submissionId}/mark-adjustments', 'post'),
  );
  assert.equal(adjusted.statusCode, 201, adjusted.body);
  assert.equal(adjusted.json().mark.score, 8.5);
});

test('TA appeals inbox spans assigned labs, scopes by membership and defaults to pending', async (t) => {
  const h = await harness(t);
  const { statement, deadline, limits, tests, constraints } =
    await h.store.getLab(LAB);
  const content = { statement, deadline, limits, tests, constraints };
  const secondLab = await h.store.createLab({
    ...content,
    title: 'Second lab',
    classId: 'class-1',
    createdBy: 'ta-1',
  });
  const externalLab = await h.store.createLab({
    ...content,
    title: 'Other class lab',
    classId: 'class-2',
    createdBy: 'ta-2',
  });
  const second = await h.judge(
    'student-2',
    { c1: 'violation', c2: 'pass' },
    secondLab.id,
  );
  const external = await h.judge(
    'student-3',
    { c1: 'violation', c2: 'pass' },
    externalLab.id,
  );
  await h.publish();
  await h.publish(secondLab.id);
  await h.publish(externalLab.id, 'ta-2');
  const create = async (user, submission) => {
    const response = await h.call(
      user,
      'POST',
      `/submissions/${submission.id}/appeals`,
      appealBody(),
    );
    assert.equal(response.statusCode, 201, response.body);
    return response.json().appeal;
  };
  const older = await create('student-2', h.two);
  h.set('2026-11-09T15:01:00.000Z');
  const newer = await create('student-2', second);
  const unrelated = await create('student-3', external);
  const spec = (await h.app.inject('/docs/json')).json();
  assert.deepEqual(spec.paths['/ta/appeals'].get.security, [
    { bearerAuth: [] },
  ]);
  const inbox = (ta, query = '') => h.call(ta, 'GET', '/ta/appeals' + query);
  const result = await inbox('ta-1');
  assert.equal(result.statusCode, 200, result.body);
  assert.deepEqual(
    result
      .json()
      .appeals.map(({ id, classId, className, labTitle, student }) => ({
        id,
        classId,
        className,
        labTitle,
        student,
      })),
    [
      {
        id: older.id,
        classId: 'class-1',
        className: 'Class 1',
        labTitle: 'Sort an array',
        student: { id: 'student-2', displayName: 'Student Two' },
      },
      {
        id: newer.id,
        classId: 'class-1',
        className: 'Class 1',
        labTitle: 'Second lab',
        student: { id: 'student-2', displayName: 'Student Two' },
      },
    ],
  );
  assert.deepEqual(
    (await inbox('ta-2')).json().appeals.map(({ id }) => id),
    [unrelated.id],
  );
  assert.equal((await inbox('admin-1')).statusCode, 403);
  assert.equal((await inbox('student-2')).statusCode, 403);
  assert.equal((await inbox('ta-1', '?status=unknown')).statusCode, 400);
  const decided = await h.call(
    'ta-1',
    'POST',
    `/appeals/${older.id}/decision`,
    {
      decision: 'rejected',
      reason: 'The code calls the library.',
    },
  );
  assert.equal(decided.statusCode, 200, decided.body);
  assert.deepEqual(
    (await inbox('ta-1', '?status=rejected'))
      .json()
      .appeals.map(({ id }) => id),
    [older.id],
  );
  assert.deepEqual(
    (await inbox('ta-1', '?status=pending')).json().appeals.map(({ id }) => id),
    [newer.id],
  );
});

test('published student APIs give a public reason for each confirmed deduction', async (t) => {
  const h = await harness(t);
  await h.publish();
  for (const url of [
    '/labs/' + LAB + '/marks/mine',
    '/submissions/' + h.two.id + '/mark',
  ]) {
    const { mark } = (await h.call('student-2', 'GET', url)).json();
    assert.equal(mark.deductions.length, 2);
    for (const d of mark.deductions) assert.match(d.reason, /TA .*dòng 1/);
  }
});
test('FAQ-07 rechecks changed AC constraints and keeps unaffected TA decisions', async (t) => {
  const h = await harness(t);
  const snapshot = await h.store.getLabContent(LAB);
  const [first, second] = snapshot.content.constraints;
  const items = await h.store.listReviewQueue(LAB);
  const ids = items.filter((i) => i.submissionId === h.two.id);
  assert.equal(ids.length, 2);
  for (const i of ids)
    await h.store.decide({ itemId: i.id, decision: 'violation', taId: 'ta-1' });
  const change = { ...first, deduction: 0.01 };
  const edit = await h.store.editLabContent(LAB, 'ta-1', {
    revision: 0,
    content: { ...snapshot.content, constraints: [change, second] },
  });
  assert.equal(edit.kind, 'saved');
  const after = await h.store.getLabContent(LAB);
  assert.deepEqual(after.history[0].constraintChanges, [
    { before: first, after: change },
  ]);
  assert.deepEqual(
    (await h.store.listVerdicts(h.two.id)).map((v) => v.constraintId),
    [second.id],
  );
  h.set(FIXTURE_DEADLINE);
  assert.notEqual(
    (await h.store.publishLab({ labId: LAB, publishedBy: 'ta-1' })).kind,
    'published',
  );
  for (let n = 0; n < 2; n++) {
    const job = await h.store.claim({
      workerId: 'recheck',
      leaseMs: 60000,
      maxAttempts: 3,
    });
    assert.ok(job);
    assert.equal(
      await h.store.complete({
        jobId: job.id,
        leaseToken: job.leaseToken,
        judgeResult: AC,
        verdicts: [
          {
            constraintId: first.id,
            submissionId: job.submissionId,
            verdict: 'pass',
            source: 'model',
            reason: null,
            evidence: [],
            unsureCause: null,
          },
        ],
      }),
      true,
    );
  }
  await h.store.confirmPasses({ labId: LAB, taId: 'ta-1' });
  assert.equal(
    (await h.store.publishLab({ labId: LAB, publishedBy: 'ta-1' })).kind,
    'published',
  );
  const { mark } = (
    await h.call('student-2', 'GET', '/labs/' + LAB + '/marks/mine')
  ).json();
  assert.equal(mark.score, 10 - second.deduction);
});

test('FAQ-08 hides a timeout and a rejected pass on both published endpoints', async (t) => {
  const h = await harness(t);
  const submission = await h.store.submit({
    labId: LAB,
    studentId: 'student-1',
    code: CODE,
  });
  const job = await h.store.claim({
    workerId: 'worker',
    leaseMs: 60000,
    maxAttempts: 3,
  });
  await h.store.complete({
    jobId: job.id,
    leaseToken: job.leaseToken,
    judgeResult: AC,
    verdicts: ['c1', 'c2'].map((constraintId, i) => ({
      submissionId: submission.id,
      constraintId,
      verdict: i ? 'pass' : 'unsure',
      source: 'model',
      reason: i ? 'Compliant sample' : 'provider timeout',
      unsureCause: i ? null : 'timeout',
      evidence: [],
    })),
  });
  h.set(FIXTURE_DEADLINE);
  const items = (await h.store.listReviewItems(LAB)).filter(
    (i) => i.submissionId === submission.id,
  );
  assert.equal(items.length, 2);
  for (const item of items)
    await h.store.decide({
      itemId: item.id,
      taId: 'ta-1',
      decision: 'violation',
      evidence: [{ line: 1, text: CODE }],
    });
  await h.publish();
  for (const url of [
    '/labs/' + LAB + '/marks/mine',
    '/submissions/' + submission.id + '/mark',
  ]) {
    const response = await h.call('student-1', 'GET', url);
    assert.doesNotMatch(
      response.body,
      /provider timeout|Compliant|sample|unsure/i,
    );
    const { mark } = response.json();
    assert.equal(mark.score, 3);
    for (const d of mark.deductions) {
      assert.match(d.reason, /TA .*dòng 1/);
      assert.ok(d.reason.includes(d.constraintText));
    }
  }
});
