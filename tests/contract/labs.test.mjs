import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { labsHarness, labBody, LAB_KEY, multipart } from '../support/labs.mjs';

test('labs: authorization precedes parsing and database failures remain sanitized', async (t) => {
  const h = await labsHarness(t);
  for (const [user, status] of [
    [undefined, 401],
    ['student-1', 403],
    ['ta-2', 404],
  ]) {
    const response = await h.app.inject({
      method: 'POST',
      url: '/classes/class-1/labs',
      headers: {
        ...(user ? h.headers[user] : {}),
        'content-type': 'application/json',
      },
      payload: Buffer.from([0xff]),
    });
    assert.equal(response.statusCode, status);
  }
  h.store.createLabIdempotently = async () => {
    throw Object.assign(new Error('private database diagnostic'), {
      code: 'ECONNREFUSED',
    });
  };
  const unavailable = await h.create();
  assert.equal(unavailable.statusCode, 503);
  assert.equal(unavailable.body.includes('private database diagnostic'), false);
  h.store.createLabIdempotently = async () => {
    throw new TypeError('private Store invariant');
  };
  const internal = await h.create();
  assert.equal(internal.statusCode, 500);
  assert.equal(internal.body.includes('private Store invariant'), false);
});

test('labs: TA creates once, double-click replays, changed payload conflicts', async (t) => {
  const h = await labsHarness(t);
  const results = await Promise.all([h.create(), h.create()]);
  for (const result of results)
    assert.equal(result.statusCode, 201, result.body);
  assert.equal(results[0].json().lab.phase, 'open');
  assert.equal(results[0].json().lab.id, results[1].json().lab.id);
  assert.equal(
    results.filter((r) => r.headers['idempotent-replayed'] === 'true').length,
    1,
  );
  assert.equal(
    results[0].headers.location,
    '/labs/' + results[0].json().lab.id,
  );
  assert.equal(
    (await h.create(labBody({ title: 'Different' }))).statusCode,
    409,
  );
  const list = await h.app.inject({
    url: '/classes/class-1/labs',
    headers: h.headers['ta-1'],
  });
  assert.equal(list.json().labs.length, 1);
  assert.equal('tests' in list.json().labs[0], false);
  assert.equal('statement' in list.json().labs[0], false);
});

test('labs: class lists return own submission status only and redact draft and unpublished scores', async (t) => {
  const h = await labsHarness(t);
  const { lab } = (await h.create()).json();
  const { lab: draft } = (
    await h.create(
      labBody({ opensAt: '2026-11-25T00:00:00.000Z' }),
      randomUUID(),
    )
  ).json();
  const { id } = await h.store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'int main() {}',
  });
  const list = (userId, classId = 'class-1') =>
    h.app.inject({
      url: `/classes/${classId}/labs`,
      headers: h.headers[userId],
    });
  const mine = (await list('student-1')).json().labs;
  assert.deepEqual(
    mine.map(({ id }) => id),
    [lab.id],
  );
  assert.equal(mine[0].publishedAt, null);
  assert.deepEqual(mine[0].mine, {
    submitted: true,
    lastStatus: 'queued',
    lastVerdict: null,
    counted: { submissionId: id, final: false },
    published: false,
    score: null,
    pendingAppeals: 0,
  });
  const other = (await list('student-2')).json().labs;
  assert.deepEqual(other[0].mine, {
    submitted: false,
    lastStatus: null,
    lastVerdict: null,
    counted: null,
    published: false,
    score: null,
    pendingAppeals: 0,
  });
  assert.equal((await list('student-3')).statusCode, 404);
  assert.equal((await list('admin-1')).statusCode, 403);
  const staff = (await list('ta-1')).json().labs;
  assert.equal(
    staff.some(({ id }) => id === draft.id),
    true,
  );
  assert.equal(
    staff.some((row) => 'mine' in row),
    false,
  );
  const draftResponse = await h.app.inject({
    url: `/labs/${draft.id}`,
    headers: h.headers['student-1'],
  });
  assert.equal(draftResponse.statusCode, 404);
});

test('labs: class ownership, role gates, draft filtering and student DTO', async (t) => {
  const h = await labsHarness(t);
  assert.equal(
    (await h.app.inject({ url: '/classes/class-1/labs' })).statusCode,
    401,
  );
  assert.equal(
    (await h.create(labBody(), LAB_KEY, 'student-1')).statusCode,
    403,
  );
  assert.equal((await h.create(labBody(), LAB_KEY, 'admin-1')).statusCode, 403);
  assert.equal((await h.create(labBody(), LAB_KEY, 'ta-2')).statusCode, 404);
  const created = await h.create(
    labBody({
      opensAt: '2026-11-22T01:00:00.000Z',
      deadline: '2026-11-22T02:00:00.000Z',
    }),
  );
  assert.equal(created.statusCode, 201, created.body);
  const id = created.json().lab.id;
  assert.equal(
    (await h.app.inject({ url: `/labs/${id}`, headers: h.headers['ta-2'] }))
      .statusCode,
    404,
  );
  assert.equal(
    (
      await h.app.inject({
        url: `/labs/${id}`,
        headers: h.headers['student-1'],
      })
    ).statusCode,
    404,
  );
  assert.deepEqual(
    (
      await h.app.inject({
        url: '/classes/class-1/labs',
        headers: h.headers['student-1'],
      })
    ).json(),
    { labs: [] },
  );
  h.setTime('2026-11-22T01:00:00.000Z');
  const student = await h.app.inject({
    url: `/labs/${id}`,
    headers: h.headers['student-1'],
  });
  assert.equal(student.statusCode, 200);
  assert.equal(student.json().lab.phase, 'open');
  assert.equal('tests' in student.json().lab, false);
  assert.equal('createdBy' in student.json().lab, false);
  assert.equal(
    (
      await h.app.inject({
        url: `/labs/${id}`,
        headers: h.headers['student-3'],
      })
    ).statusCode,
    404,
  );
  h.setTime('2026-11-22T02:00:00.000Z');
  assert.equal(
    (
      await h.create(
        labBody({
          opensAt: '2026-11-22T01:00:00.000Z',
          deadline: '2026-11-22T02:00:00.000Z',
        }),
      )
    ).statusCode,
    201,
  );
  assert.equal(
    (
      await h.app.inject({
        url: `/labs/${id}`,
        headers: h.headers['student-1'],
      })
    ).json().lab.phase,
    'closed',
  );
});

test('labs: JSON and multipart import share the same idempotency fingerprint', async (t) => {
  const h = await labsHarness(t);
  const first = await h.create();
  assert.equal(first.statusCode, 201, first.body);
  const { tests, constraints, ...lab } = labBody();
  const form = multipart([
    { name: 'testsFile', file: true, value: { tests } },
    { name: 'lab', value: lab },
    { name: 'constraintsFile', file: true, value: { constraints } },
  ]);
  const replay = await h.app.inject({
    method: 'POST',
    url: '/classes/class-1/labs',
    headers: {
      ...h.headers['ta-1'],
      'idempotency-key': LAB_KEY,
      'content-type': form.contentType,
    },
    payload: form.payload,
  });
  assert.equal(replay.statusCode, 201, replay.body);
  assert.equal(replay.headers['idempotent-replayed'], 'true');
  assert.equal(replay.json().lab.id, first.json().lab.id);
  const both = multipart([
    { name: 'lab', value: labBody() },
    { name: 'testsFile', file: true, value: { tests } },
  ]);
  const invalid = await h.app.inject({
    method: 'POST',
    url: '/classes/class-1/labs',
    headers: {
      ...h.headers['ta-1'],
      'idempotency-key': randomUUID(),
      'content-type': both.contentType,
    },
    payload: both.payload,
  });
  assert.equal(invalid.statusCode, 400);
});

test('labs: missing or malformed key, dates and text are rejected without creating labs', async (t) => {
  const h = await labsHarness(t);
  for (const key of [
    undefined,
    '',
    'not-a-uuid',
    '11111111-1111-1111-8111-111111111111',
  ]) {
    const headers = {
      ...h.headers['ta-1'],
      ...(key === undefined ? {} : { 'idempotency-key': key }),
    };
    assert.equal(
      (
        await h.app.inject({
          method: 'POST',
          url: '/classes/class-1/labs',
          headers,
          payload: labBody(),
        })
      ).statusCode,
      400,
    );
  }
  for (const extra of [
    { createdBy: 'ta-2' },
    { classId: 'class-2' },
    { id: 'chosen' },
    { role: 'admin' },
    { phase: 'open' },
    { deadline: '2026-11-21T00:00:00.000Z' },
    { deadline: 'tomorrow' },
    { opensAt: '2026-12-02T00:00:00.000Z' },
    { title: 'x'.repeat(201) },
    { statement: 'A\u0000B' },
    { constraints: [{ id: 'c1', text: '\ud800', deduction: 1 }] },
    { tests: [] },
    {
      tests: [
        { id: 't1', input: '', expectedOutput: '' },
        { id: 't1', input: '', expectedOutput: '' },
      ],
    },
    { limits: { cpuTimeMs: 1000 } },
  ]) {
    const result = await h.create(labBody(extra), randomUUID());
    assert.equal(result.statusCode, 400, result.body);
  }
  for (const extra of [
    { statement: 'x'.repeat(256 * 1024 + 1) },
    {
      tests: [
        { id: 't1', input: 'x'.repeat(1024 * 1024 + 1), expectedOutput: '' },
      ],
    },
    { constraints: [{ id: 'c1', text: 'x'.repeat(4097), deduction: 1 }] },
  ]) {
    assert.equal(
      (await h.create(labBody(extra), randomUUID())).statusCode,
      413,
    );
  }
  assert.deepEqual(
    (
      await h.app.inject({
        url: '/classes/class-1/labs',
        headers: h.headers['ta-1'],
      })
    ).json(),
    { labs: [] },
  );
});

test('labs: multipart handles each source, BOM, empty tests, duplicate parts and invalid files', async (t) => {
  const h = await labsHarness(t);
  const send = (parts) => {
    const form = multipart(parts);
    return h.app.inject({
      method: 'POST',
      url: '/classes/class-1/labs',
      headers: {
        ...h.headers['ta-1'],
        'idempotency-key': randomUUID(),
        'content-type': form.contentType,
      },
      payload: form.payload,
    });
  };
  const { tests, constraints, ...metadata } = labBody();
  const invalidImport = await send([
    {
      name: 'constraintsFile',
      file: true,
      value: { constraints: [{ id: 'c1', text: 'Rule', deduction: 0.004 }] },
    },
    { name: 'lab', value: { ...metadata, tests } },
  ]);
  assert.equal(invalidImport.statusCode, 400);
  for (const parts of [
    [
      { name: 'lab', value: { ...metadata, constraints } },
      {
        name: 'testsFile',
        file: true,
        value: '\uFEFF' + JSON.stringify({ tests }),
      },
    ],
    [
      { name: 'constraintsFile', file: true, value: { constraints } },
      { name: 'lab', value: { ...metadata, tests } },
    ],
  ]) {
    const result = await send(parts);
    assert.equal(result.statusCode, 201, result.body);
    assert.deepEqual(result.json().lab.tests, tests);
  }
  for (const parts of [
    [
      { name: 'lab', value: labBody() },
      { name: 'lab', value: labBody() },
    ],
    [{ name: 'unknown', value: '{}' }],
    [{ name: 'lab', value: metadata }],
    [{ name: 'testsFile', file: true, value: { tests } }],
    [
      { name: 'lab', value: { ...metadata, constraints } },
      { name: 'testsFile', file: true, value: [] },
    ],
    [
      { name: 'lab', value: { ...metadata, constraints } },
      { name: 'testsFile', file: true, value: { tests, extra: true } },
    ],
    [
      { name: 'lab', value: { ...metadata, constraints } },
      { name: 'testsFile', file: true, value: '{' },
    ],
    [
      { name: 'lab', value: { ...metadata, constraints } },
      { name: 'testsFile', file: true, value: Buffer.from([0xff, 0xfe]) },
    ],
    [
      { name: 'lab', value: labBody() },
      { name: 'unknown', file: true, value: '{}' },
    ],
  ])
    assert.equal((await send(parts)).statusCode, 400);
  const raw = Buffer.concat([
    Buffer.from('{"title":"'),
    Buffer.from([0xff]),
    Buffer.from('"}'),
  ]);
  const malformed = await h.app.inject({
    method: 'POST',
    url: '/classes/class-1/labs',
    headers: {
      ...h.headers['ta-1'],
      'idempotency-key': randomUUID(),
      'content-type': 'application/json',
    },
    payload: raw,
  });
  assert.equal(malformed.statusCode, 400);
});

test('labs: a two-class student sees both classes but unrelated students see no lab', async (t) => {
  const h = await labsHarness(t);
  const first = await h.create();
  const second = await h.create(labBody(), LAB_KEY, 'ta-2', 'class-2');
  assert.equal(second.statusCode, 201, second.body);
  for (const id of [first.json().lab.id, second.json().lab.id])
    assert.equal(
      (
        await h.app.inject({
          url: `/labs/${id}`,
          headers: h.headers['student-1'],
        })
      ).statusCode,
      200,
    );
  assert.equal(
    (
      await h.app.inject({
        url: '/classes/class-1/labs',
        headers: h.headers['student-3'],
      })
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await h.app.inject({
        url: '/classes/class-1/labs',
        headers: h.headers['admin-1'],
      })
    ).statusCode,
    403,
  );
});

test('labs: replay canonicalizes defaults and rechecks revoked membership', async (t) => {
  const h = await labsHarness(t);
  assert.equal((await h.create()).statusCode, 201);
  const replay = await h.create(
    labBody({
      title: 'Sum two integers',
      limits: { memoryMb: 256, cpuTimeMs: 1000 },
    }),
  );
  assert.equal(replay.statusCode, 201, replay.body);
  assert.equal(replay.headers['idempotent-replayed'], 'true');
  h.store.getMembership = async () => undefined;
  assert.equal((await h.create()).statusCode, 404);
});

test('labs: Swagger describes the mounted routes, upload schema and student-safe DTO', async (t) => {
  const h = await labsHarness(t);
  const document = (await h.app.inject('/docs/json')).json();
  const create = document.paths['/classes/{classId}/labs'].post;
  assert.equal(
    create.parameters.find((parameter) => parameter.name === 'Idempotency-Key')
      .required,
    true,
  );
  assert.ok(
    create.requestBody.content['multipart/form-data'].schema.properties
      .testsFile,
  );
  // Explicit text/plain encoding makes Swagger wrap the lab string in a
  // Blob/file part. It must remain a regular multipart text field.
  assert.equal(
    create.requestBody.content['multipart/form-data'].encoding.lab,
    undefined,
  );
  assert.equal(
    document.components.schemas.StudentLab.additionalProperties,
    false,
  );
  assert.equal(
    'tests' in document.components.schemas.StudentLab.properties,
    false,
  );
  const edit = document.paths['/labs/{labId}/content'];
  assert.deepEqual(edit.get.security, [{ bearerAuth: [] }]);
  assert.equal(edit.patch.operationId, 'editLabContent');
  assert.ok(edit.patch.responses[409]);
  const { LabSummary, StudentLabStatus } = document.components.schemas;
  assert.equal(LabSummary.properties.publishedAt.nullable, true);
  assert.equal(
    LabSummary.properties.mine.$ref,
    '#/components/schemas/StudentLabStatus',
  );
  assert.equal(StudentLabStatus.properties.score.nullable, true);
  const example = create.requestBody.content['application/json'].example;
  assert.equal((await h.create(example)).statusCode, 201);
  const extension = document.paths['/labs/{labId}/deadline'];
  for (const method of ['get', 'patch'])
    assert.deepEqual(extension[method].security, [{ bearerAuth: [] }]);
  assert.equal(
    extension.patch.responses[409].content['application/problem+json'].schema
      .$ref,
    '#/components/schemas/Problem',
  );
});

test('lab content: TA edits all fields, reads history, and cannot overwrite a newer revision', async (t) => {
  const h = await labsHarness(t);
  const { lab } = (
    await h.create(labBody({ opensAt: '2026-11-23T00:00:00.000Z' }))
  ).json();
  const url = `/labs/${lab.id}/content`;
  const headers = h.headers['ta-1'];
  const get = () => h.app.inject({ url, headers });
  const patch = (payload) =>
    h.app.inject({ method: 'PATCH', url, headers, payload });
  const initial = (await get()).json();
  assert.deepEqual(initial, {
    content: { statement: lab.statement, tests: lab.tests, constraints: [] },
    revision: 0,
    blockedBy: null,
    constraintsLimited: false,
    history: [],
  });
  const content = {
    statement: '  Đề đã sửa\n',
    tests: [
      { id: 't2', input: ' 1\n', expectedOutput: '1\n' },
      { id: 't1', input: '', expectedOutput: '' },
    ],
    constraints: [{ id: 'c1', text: 'Không dùng sort', deduction: 2 }],
  };
  const saved = await patch({ ...content, revision: 0 });
  assert.equal(saved.statusCode, 200, saved.body);
  assert.deepEqual(saved.json(), { revision: 1 });
  assert.deepEqual((await patch({ ...content, revision: 1 })).json(), {
    revision: 1,
  });
  const stale = await patch({
    ...content,
    revision: 0,
    statement: 'Stale statement',
  });
  assert.equal(stale.statusCode, 409);
  assert.match(stale.json().type, /\/lab-content-stale$/);
  const latest = (await get()).json();
  assert.deepEqual(latest.content, content);
  assert.equal(latest.history.length, 1);
  assert.deepEqual(latest.history[0], {
    revision: 1,
    fields: ['statement', 'tests', 'constraints'],
    constraintChanges: [{ before: null, after: content.constraints[0] }],
    changedAt: lab.createdAt,
    changedBy: { id: 'ta-1', displayName: 'TA One' },
  });
  h.setTime(lab.opensAt);
  const studentRead = (
    await h.app.inject({
      url: `/labs/${lab.id}`,
      headers: h.headers['student-1'],
    })
  ).json().lab;
  assert.equal(studentRead.statement, content.statement);
  assert.deepEqual(studentRead.constraints, content.constraints);
  assert.equal(studentRead.contentChangedAt, lab.createdAt);
  assert.equal(Object.hasOwn(studentRead, 'tests'), false);
  const taRead = (
    await h.app.inject({ url: `/labs/${lab.id}`, headers })
  ).json().lab;
  assert.deepEqual(taRead, {
    ...lab,
    ...content,
    phase: 'open',
    contentChangedAt: lab.createdAt,
  });
});

test('lab content: opening locks additions and higher deductions but permits clarifications, reductions and removal', async (t) => {
  const h = await labsHarness(t);
  const original = [
    { id: 'c1', text: 'No map', deduction: 3 },
    { id: 'c2', text: 'No sort', deduction: 2 },
  ];
  const { lab } = (await h.create(labBody({ constraints: original }))).json();
  const url = `/labs/${lab.id}/content`;
  const headers = h.headers['ta-1'];
  const patch = (constraints) =>
    h.app.inject({
      method: 'PATCH',
      url,
      headers,
      payload: {
        revision: 0,
        statement: lab.statement,
        tests: lab.tests,
        constraints,
      },
    });
  const initial = (await h.app.inject({ url, headers })).json();
  assert.equal(initial.constraintsLimited, true);
  for (const invalid of [
    [...original, { id: 'c3', text: 'New rule', deduction: 1 }],
    [{ ...original[0], deduction: 4 }, original[1]],
  ]) {
    const response = await patch(invalid);
    assert.equal(response.statusCode, 409);
    assert.match(response.json().type, /\/lab-content-constraint-locked$/);
  }
  assert.deepEqual((await h.app.inject({ url, headers })).json(), initial);
  const allowed = [{ id: 'c1', text: 'Do not use std::map', deduction: 2 }];
  const response = await patch(allowed);
  assert.equal(response.statusCode, 200, response.body);
  const edited = (await h.app.inject({ url, headers })).json();
  assert.deepEqual(edited.content.constraints, allowed);
  assert.deepEqual(edited.history[0].fields, ['constraints']);
});

test('lab content: rejects unauthenticated, wrong role/class, invalid payload, submissions and Publish', async (t) => {
  const h = await labsHarness(t);
  const { lab } = (await h.create()).json();
  const { lab: emptyLab } = (await h.create(labBody(), randomUUID())).json();
  const url = `/labs/${lab.id}/content`;
  const valid = {
    revision: 0,
    statement: 'Nội dung mới',
    tests: lab.tests,
    constraints: [],
  };
  for (const [user, status] of [
    [undefined, 401],
    ['student-1', 403],
    ['admin-1', 403],
    ['ta-2', 404],
  ]) {
    assert.equal(
      (await h.app.inject({ url, headers: h.headers[user] })).statusCode,
      status,
    );
    const rejected = await h.app.inject({
      method: 'PATCH',
      url,
      headers: { ...h.headers[user], 'content-type': 'application/json' },
      payload: '{',
    });
    assert.equal(rejected.statusCode, status);
  }
  const ta = h.headers['ta-1'];
  const patch = (payload, target = url) =>
    h.app.inject({ method: 'PATCH', url: target, headers: ta, payload });
  assert.equal((await patch(valid, '/labs/missing/content')).statusCode, 404);
  for (const payload of [
    { ...valid, revision: -1 },
    { ...valid, deadline: lab.deadline },
    { ...valid, tests: [] },
    { ...valid, tests: [...lab.tests, ...lab.tests] },
    { ...valid, constraints: [{ id: 'c1', text: 'rule', deduction: 0 }] },
  ])
    assert.equal((await patch(payload)).statusCode, 400);
  assert.equal(
    (
      await h.app.inject({
        method: 'PATCH',
        url,
        headers: { ...ta, 'content-type': 'text/plain' },
        payload: 'plain',
      })
    ).statusCode,
    415,
  );

  await h.store.submit({
    labId: lab.id,
    studentId: 'student-1',
    code: 'int main(){}',
  });
  const submitted = await patch(valid);
  assert.equal(submitted.statusCode, 409);
  assert.match(submitted.json().type, /\/lab-content-has-submissions$/);
  h.setTime(emptyLab.deadline);
  assert.equal(
    (await h.store.publishLab({ labId: emptyLab.id, publishedBy: 'ta-1' }))
      .kind,
    'published',
  );
  const publishedPath = `/labs/${emptyLab.id}/content`;
  const published = await patch(valid, publishedPath);
  assert.equal(published.statusCode, 409);
  assert.match(published.json().type, /\/lab-content-published$/);
  for (const [path, blockedBy] of [
    [url, 'has-submissions'],
    [publishedPath, 'published'],
  ]) {
    const snapshot = (await h.app.inject({ url: path, headers: ta })).json();
    assert.equal(snapshot.blockedBy, blockedBy);
    assert.equal(snapshot.content.statement, lab.statement);
    assert.deepEqual(snapshot.history, []);
  }
});

test('labs: only the assigned TA can extend or read the deadline history', async (t) => {
  const h = await labsHarness(t);
  const { lab } = (await h.create()).json();
  const url = `/labs/${lab.id}/deadline`;
  const update = {
    deadline: '2026-12-03T00:00:00.000Z',
    reason: 'Make-up period',
  };
  for (const [user, status] of [
    [undefined, 401],
    ['student-1', 403],
    ['admin-1', 403],
    ['ta-2', 404],
  ]) {
    const headers = user ? h.headers[user] : {};
    assert.equal((await h.app.inject({ url, headers })).statusCode, status);
    assert.equal(
      (
        await h.app.inject({
          method: 'PATCH',
          url,
          headers: { ...headers, 'content-type': 'application/json' },
          payload: '{',
        })
      ).statusCode,
      status,
    );
  }
  const headers = h.headers['ta-1'];
  for (const payload of [
    { ...update, deadline: lab.deadline },
    { ...update, deadline: '2026-11-30T00:00:00.000Z' },
    { ...update, deadline: '2026-12-03T00:00Z' },
    { ...update, reason: '  ' },
    { ...update, reason: 'a'.repeat(2001) },
    { ...update, reason: 'a\u0000b' },
    { ...update, tests: [] },
  ]) {
    const response = await h.app.inject({
      method: 'PATCH',
      url,
      headers,
      payload,
    });
    assert.equal(response.statusCode, 400, response.body);
  }
  assert.equal(
    (
      await h.app.inject({
        method: 'PATCH',
        url,
        headers: { ...headers, 'content-type': 'text/plain' },
        payload: 'text',
      })
    ).statusCode,
    415,
  );
  assert.deepEqual((await h.app.inject({ url, headers })).json(), {
    history: [],
  });
  assert.equal((await h.store.getLab(lab.id)).deadline, lab.deadline);
  h.setTime(lab.deadline);
  assert.equal(
    (await h.store.publishLab({ labId: lab.id, publishedBy: 'ta-1' })).kind,
    'published',
  );
  const locked = await h.app.inject({
    method: 'PATCH',
    url,
    headers,
    payload: update,
  });
  assert.equal(locked.statusCode, 409, locked.body);
  assert.match(locked.json().type, /\/conflict$/);
  assert.equal((await h.store.getLab(lab.id)).deadline, lab.deadline);
  assert.deepEqual((await h.app.inject({ url, headers })).json(), {
    history: [],
  });
});

test('labs: extending a closed lab reopens submissions and records each change', async (t) => {
  const h = await labsHarness(t, true);
  const { lab } = (await h.create()).json();
  const url = `/labs/${lab.id}`;
  const closedAt = '2026-12-02T00:00:00.000Z';
  const extendedTo = '2026-12-03T00:00:00.000Z';
  const extendedAgainTo = '2026-12-05T00:00:00.000Z';
  const submit = () =>
    h.app.inject({
      method: 'POST',
      url: `${url}/submissions`,
      headers: { ...h.headers['student-1'], 'idempotency-key': randomUUID() },
      payload: { code: 'int main() {}' },
    });
  assert.equal((await submit()).statusCode, 201);
  h.setTime(closedAt);
  assert.equal((await submit()).statusCode, 409);
  const deadlineUrl = `${url}/deadline`;
  const headers = h.headers['ta-1'];
  const extend = (deadline, reason) =>
    h.app.inject({
      method: 'PATCH',
      url: deadlineUrl,
      headers,
      payload: { deadline, reason },
    });
  assert.equal((await extend(closedAt, 'Equal to now')).statusCode, 400);
  const first = await extend(extendedTo, '  Make-up period  ');
  assert.equal(first.statusCode, 200, first.body);
  assert.deepEqual(first.json(), {
    change: {
      previousDeadline: lab.deadline,
      deadline: extendedTo,
      reason: 'Make-up period',
      changedAt: closedAt,
      changedBy: { id: 'ta-1', displayName: 'TA One' },
    },
  });
  const student = (
    await h.app.inject({ url, headers: h.headers['student-1'] })
  ).json().lab;
  assert.equal(student.phase, 'open');
  assert.equal(student.deadline, extendedTo);
  assert.equal('history' in student, false);
  const latest = await submit();
  assert.equal(latest.statusCode, 201, latest.body);
  const marks = await h.store.listLabMarks(lab.id);
  assert.equal(
    marks.find(({ studentId }) => studentId === 'student-1').submissionId,
    latest.json().submission.id,
  );
  assert.equal(
    (
      await h.app.inject({
        method: 'HEAD',
        url,
        headers: h.headers['student-1'],
      })
    ).statusCode,
    200,
  );
  assert.equal((await extend(extendedTo, 'Duplicate')).statusCode, 400);
  assert.equal((await extend(extendedAgainTo, 'Class change')).statusCode, 200);
  const history = (await h.app.inject({ url: deadlineUrl, headers })).json()
    .history;
  assert.equal(history.length, 2);
  assert.equal(history[0].previousDeadline, extendedTo);
  assert.equal(history[0].deadline, extendedAgainTo);
  assert.deepEqual(history[1], first.json().change);
  h.setTime(extendedAgainTo);
  assert.equal((await submit()).statusCode, 409);
});

test('labs: TA may set modelCostCapUsd, students never see it, and invalid caps return 400', async (t) => {
  const h = await labsHarness(t);
  const custom = await h.create(
    labBody({ modelCostCapUsd: 0.25 }),
    randomUUID(),
  );
  assert.equal(custom.statusCode, 201, custom.body);
  assert.equal(custom.json().lab.modelCostCapUsd, 0.25);

  const studentView = await h.app.inject({
    url: `/labs/${custom.json().lab.id}`,
    headers: h.headers['student-1'],
  });
  assert.equal(studentView.statusCode, 200);
  assert.equal('modelCostCapUsd' in studentView.json().lab, false);

  const defaulted = await h.create(labBody(), LAB_KEY);
  assert.equal(defaulted.statusCode, 201, defaulted.body);
  assert.equal(defaulted.json().lab.modelCostCapUsd, 1);

  const replayDefault = await h.create(
    labBody({ title: 'Sum two integers', modelCostCapUsd: 1 }),
    LAB_KEY,
  );
  assert.equal(replayDefault.statusCode, 201, replayDefault.body);
  assert.equal(replayDefault.headers['idempotent-replayed'], 'true');

  const conflictCap = await h.create(labBody({ modelCostCapUsd: 2 }), LAB_KEY);
  assert.equal(conflictCap.statusCode, 409);

  for (const badCap of [-0.01, 100.01, '1', null]) {
    const res = await h.create(
      labBody({ modelCostCapUsd: badCap }),
      randomUUID(),
    );
    assert.equal(res.statusCode, 400, res.body);
  }
});

test('deductions reject millipoints on create and patch, accept cents', async (t) => {
  const h = await labsHarness(t);
  const rules = (deduction) => [{ id: 'c1', text: 'No map', deduction }];
  assert.equal(
    (await h.create(labBody({ constraints: rules(0.004) }))).statusCode,
    400,
  );
  const { lab } = (
    await h.create(labBody({ constraints: rules(0.29) }), randomUUID())
  ).json();
  const patch = (deduction) =>
    h.app.inject({
      method: 'PATCH',
      headers: h.headers['ta-1'],
      url: '/labs/' + lab.id + '/content',
      payload: {
        revision: 0,
        statement: lab.statement,
        tests: lab.tests,
        constraints: rules(deduction),
      },
    });
  assert.equal((await patch(0.004)).statusCode, 400);
  assert.equal((await patch(0.01)).statusCode, 200);
});
