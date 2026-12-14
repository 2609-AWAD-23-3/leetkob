import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { createApp } from '../../dist/api/app.js';
import { createInMemoryStore, createStoreSeed } from '../../dist/db/index.js';

const NOW = '2026-12-05T08:00:00.000Z';
const PROBLEM = 'https://leetkob.example/problems/';
const INVITE_CODE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/;
const fakePasswords = {
  hash: async (password) => `test-hash:${password}`,
  verify: async (password, hash) => hash === `test-hash:${password}`,
};

async function harness(t) {
  let now = Date.parse(NOW);
  const clock = () => new Date(now);
  const { store } = createInMemoryStore({ seed: createStoreSeed(), clock });
  const headers = {};
  for (const [index, userId] of [
    'admin-1',
    'ta-1',
    'ta-2',
    'student-1',
    'student-2',
  ].entries()) {
    const token = Buffer.alloc(32, index + 1).toString('base64url');
    await store.createSession({
      tokenHash: createHash('sha256').update(token).digest('hex'),
      userId,
      expiresAt: '2027-01-01T00:00:00.000Z',
    });
    headers[userId] = { authorization: 'Bearer ' + token };
  }
  const app = createApp({
    auth: { store, clock, passwords: fakePasswords },
    classes: { store, clock, passwords: fakePasswords },
  });
  t.after(() => app.close());
  const call = (user, method, url, payload) =>
    app.inject({
      method,
      url,
      headers: user ? headers[user] : {},
      ...(payload === undefined ? {} : { payload }),
    });
  return {
    app,
    store,
    call,
    advance: (ms) => {
      now += ms;
    },
  };
}

function assertProblem(response, status, slug) {
  assert.equal(response.statusCode, status, response.body);
  assert.match(response.headers['content-type'], /application\/problem\+json/);
  assert.equal(response.json().type, PROBLEM + slug);
  assert.equal(response.headers['cache-control'], 'no-store');
}

test('classes: role is checked before lookup, so 403 never reveals a class', async (t) => {
  const h = await harness(t);
  const adminOnly = [
    ['POST', '/admin/users', { username: 'x', password: 'y' }],
    ['GET', '/admin/users'],
    ['GET', '/admin/users/student-1'],
    ['PATCH', '/admin/users/student-1', { studentNumber: '00123' }],
    ['POST', '/admin/classes', { name: 'C' }],
    ['GET', '/admin/classes'],
    ['POST', '/admin/classes/class-1/tas', { userId: 'ta-2' }],
    ['POST', '/admin/classes/missing/tas', { userId: 'ta-2' }],
    ['GET', '/admin/classes/class-1/tas'],
    ['DELETE', '/admin/classes/class-1/tas/ta-1'],
    ['DELETE', '/admin/classes/missing/tas/ta-1'],
  ];
  for (const [method, url, body] of adminOnly) {
    assertProblem(
      await h.call(undefined, method, url, body),
      401,
      'unauthenticated',
    );
    for (const user of ['ta-1', 'ta-2', 'student-1'])
      assertProblem(await h.call(user, method, url, body), 403, 'forbidden');
  }
  for (const user of ['admin-1', 'ta-1'])
    assertProblem(
      await h.call(user, 'POST', '/classes/join', { inviteCode: 'ABCDEFGH' }),
      403,
      'forbidden',
    );
  for (const url of [
    '/admin/classes/class-1/invite-code',
    '/admin/classes/missing/invite-code',
  ])
    assertProblem(await h.call('student-1', 'POST', url), 403, 'forbidden');
});

test('classes: TA and student of another class get the same 404 as a missing class', async (t) => {
  const h = await harness(t);
  for (const [user, url, method] of [
    ['ta-2', '/classes/class-1', 'GET'],
    ['ta-2', '/classes/missing', 'GET'],
    ['ta-2', '/admin/classes/class-1/invite-code', 'POST'],
    ['ta-2', '/admin/classes/missing/invite-code', 'POST'],
    ['student-1', '/classes/class-2', 'GET'],
    ['student-1', '/classes/missing', 'GET'],
    ['admin-1', '/classes/missing', 'GET'],
    ['admin-1', '/admin/classes/missing/invite-code', 'POST'],
  ]) {
    const response = await h.call(user, method, url);
    assertProblem(response, 404, 'not-found');
    assert.equal(response.json().detail, 'Class not found.');
  }
  const own = await h.call('ta-2', 'GET', '/classes');
  assert.deepEqual(
    own.json().classes.map(({ id }) => id),
    ['class-2'],
  );
  const studentClasses = await h.call('student-1', 'GET', '/classes');
  assert.deepEqual(
    studentClasses.json().classes.map(({ id }) => id),
    ['class-1'],
  );
});

test('classes: invite code and counts go to admin and the TAs of the class, never to students', async (t) => {
  const h = await harness(t);
  const admin = await h.call('admin-1', 'GET', '/admin/classes');
  assert.equal(admin.statusCode, 200, admin.body);
  assert.equal(admin.headers['cache-control'], 'no-store');
  assert.deepEqual(
    admin.json().classes.map(({ id }) => id),
    ['class-1', 'class-2'],
  );
  const [classOne] = admin.json().classes;
  assert.deepEqual(Object.keys(classOne).sort(), [
    'createdAt',
    'id',
    'inviteCode',
    'name',
    'studentCount',
    'taCount',
    'tas',
  ]);
  assert.match(classOne.inviteCode, INVITE_CODE);
  assert.deepEqual(
    (await h.call('admin-1', 'GET', '/classes')).json().classes,
    admin.json().classes,
  );
  const ta = await h.call('ta-1', 'GET', '/classes/class-1');
  assert.deepEqual(ta.json(), { class: classOne });
  const student = await h.call('student-1', 'GET', '/classes/class-1');
  assert.deepEqual(student.json(), {
    class: {
      id: 'class-1',
      name: 'Class 1',
      createdAt: classOne.createdAt,
      tas: [{ id: 'ta-1', displayName: 'TA One' }],
    },
  });
  assert.deepEqual((await h.call('student-1', 'GET', '/classes')).json(), {
    classes: [student.json().class],
  });
});

test('classes: admin creates TA accounts, classes and assigns TAs', async (t) => {
  const h = await harness(t);
  const user = await h.call('admin-1', 'POST', '/admin/users', {
    username: ' New.TA ',
    password: 'test-only-ta-password',
    displayName: ' New TA ',
    role: 'TA',
  });
  assert.equal(user.statusCode, 201, user.body);
  assert.deepEqual(Object.keys(user.json().user).sort(), [
    'displayName',
    'id',
    'role',
    'username',
  ]);
  assert.equal(user.json().user.username, 'new.ta');
  assert.equal(user.json().user.role, 'TA');
  const newTaId = user.json().user.id;
  assertProblem(
    await h.call('admin-1', 'POST', '/admin/users', {
      username: 'new.ta',
      password: 'test-only-ta-password',
      displayName: 'Again',
      role: 'student',
    }),
    409,
    'conflict',
  );
  for (const body of [
    {
      username: 'root2',
      password: 'test-only-ta-password',
      displayName: 'R',
      role: 'admin',
    },
    { username: 'ok.user', password: 'short', displayName: 'R', role: 'TA' },
    {
      username: 'ok.user',
      password: 'test-only-ta-password',
      displayName: 'R',
      role: 'TA',
      extra: 1,
    },
    {
      username: 'ok.user',
      password: 'test-only-ta-password',
      displayName: 'R',
    },
  ]) {
    const response = await h.call('admin-1', 'POST', '/admin/users', body);
    assertProblem(response, 400, 'validation');
    assert.ok(Array.isArray(response.json().errors));
  }
  const tas = await h.call('admin-1', 'GET', '/admin/users?role=TA');
  assert.deepEqual(
    tas.json().users.map(({ username }) => username),
    ['new.ta', 'ta1', 'ta2'],
  );
  assert.equal('passwordHash' in tas.json().users[0], false);
  assertProblem(
    await h.call('admin-1', 'GET', '/admin/users?role=admin'),
    400,
    'validation',
  );

  const created = await h.call('admin-1', 'POST', '/admin/classes', {
    name: '  CS101  ',
  });
  assert.equal(created.statusCode, 201, created.body);
  const classId = created.json().class.id;
  assert.equal(created.headers.location, `/classes/${classId}`);
  assert.equal(created.json().class.name, 'CS101');
  assert.match(created.json().class.inviteCode, INVITE_CODE);
  assert.equal(created.json().class.createdAt, NOW);
  for (const body of [
    { name: '' },
    { name: 'x'.repeat(101) },
    { name: 'A', id: 'mine' },
    [],
  ])
    assertProblem(
      await h.call('admin-1', 'POST', '/admin/classes', body),
      400,
      'validation',
    );

  const assign = (userId, id = classId) =>
    h.call('admin-1', 'POST', `/admin/classes/${id}/tas`, { userId });
  const first = await assign(newTaId);
  assert.equal(first.statusCode, 201, first.body);
  assert.deepEqual(first.json(), { classId, userId: newTaId, role: 'TA' });
  const repeat = await assign(newTaId);
  assert.equal(repeat.statusCode, 200);
  assert.deepEqual(repeat.json(), first.json());
  assert.equal((await assign('ta-1')).statusCode, 201);
  assertProblem(await assign('student-1'), 409, 'not-a-ta');
  assertProblem(await assign('admin-1'), 409, 'not-a-ta');
  assertProblem(await assign('missing'), 404, 'not-found');
  assertProblem(await assign(newTaId, 'missing'), 404, 'not-found');
  assertProblem(
    await h.call('admin-1', 'POST', `/admin/classes/${classId}/tas`, {
      userId: 'bad id',
    }),
    400,
    'validation',
  );
  const list = await h.call('admin-1', 'GET', `/admin/classes/${classId}/tas`);
  assert.deepEqual(
    list.json().users.map(({ id }) => id),
    [newTaId, 'ta-1'],
  );
  assertProblem(
    await h.call('admin-1', 'GET', '/admin/classes/missing/tas'),
    404,
    'not-found',
  );

  // A new TA logs in and sees only the class they were assigned to.
  const login = await h.app.inject({
    method: 'POST',
    url: '/auth/login',
    payload: { username: 'new.ta', password: 'test-only-ta-password' },
  });
  assert.equal(login.statusCode, 200, login.body);
  const mine = await h.app.inject({
    url: '/classes',
    headers: { authorization: 'Bearer ' + login.json().accessToken },
  });
  assert.deepEqual(
    mine.json().classes.map(({ id }) => id),
    [classId],
  );
});

test('classes: a removed TA gets the same 404 as a TA of another class', async (t) => {
  const h = await harness(t);
  assert.equal(
    (await h.call('ta-1', 'GET', '/classes/class-1')).statusCode,
    200,
  );
  for (let i = 0; i < 2; i++) {
    const removed = await h.call(
      'admin-1',
      'DELETE',
      '/admin/classes/class-1/tas/ta-1',
    );
    assert.equal(removed.statusCode, 204);
    assert.equal(removed.body, '');
  }
  assertProblem(
    await h.call('admin-1', 'DELETE', '/admin/classes/missing/tas/ta-1'),
    404,
    'not-found',
  );
  assertProblem(
    await h.call('admin-1', 'DELETE', '/admin/classes/class-1/tas/missing'),
    404,
    'not-found',
  );
  assertProblem(
    await h.call('ta-1', 'GET', '/classes/class-1'),
    404,
    'not-found',
  );
  assertProblem(
    await h.call('ta-1', 'POST', '/admin/classes/class-1/invite-code'),
    404,
    'not-found',
  );
  assert.deepEqual((await h.call('ta-1', 'GET', '/classes')).json(), {
    classes: [],
  });
});

test('classes: students join by invite code; rotation kills the old code', async (t) => {
  const h = await harness(t);
  const code = (await h.store.getClass('class-2')).inviteCode;
  const joined = await h.call('student-1', 'POST', '/classes/join', {
    inviteCode: `  ${code.toLowerCase()}  `,
  });
  assert.equal(joined.statusCode, 201, joined.body);
  assert.deepEqual(Object.keys(joined.json().class).sort(), [
    'createdAt',
    'id',
    'name',
    'tas',
  ]);
  assert.deepEqual(joined.json().class.tas, [
    { id: 'ta-2', displayName: 'TA Two' },
  ]);
  assert.equal(joined.json().class.id, 'class-2');
  const again = await h.call('student-1', 'POST', '/classes/join', {
    inviteCode: code,
  });
  assert.equal(again.statusCode, 200);
  assert.deepEqual(again.json(), joined.json());
  assert.equal(
    (await h.call('student-1', 'GET', '/classes/class-2')).statusCode,
    200,
  );
  assertProblem(
    await h.call('student-2', 'POST', '/classes/join', {
      inviteCode: 'ZZZZZZZZ',
    }),
    404,
    'invite-code-invalid',
  );
  for (const body of [
    {},
    { inviteCode: 12345678 },
    { inviteCode: code, classId: 'class-2' },
  ])
    assertProblem(
      await h.call('student-2', 'POST', '/classes/join', body),
      400,
      'validation',
    );

  const rotated = await h.call(
    'ta-2',
    'POST',
    '/admin/classes/class-2/invite-code',
  );
  assert.equal(rotated.statusCode, 200, rotated.body);
  assert.notEqual(rotated.json().class.inviteCode, code);
  assert.equal(rotated.json().class.studentCount, 1);
  assertProblem(
    await h.call('student-2', 'POST', '/classes/join', { inviteCode: code }),
    404,
    'invite-code-invalid',
  );
  const byAdmin = await h.call(
    'admin-1',
    'POST',
    '/admin/classes/class-2/invite-code',
  );
  assert.equal(byAdmin.statusCode, 200);
  assert.notEqual(
    byAdmin.json().class.inviteCode,
    rotated.json().class.inviteCode,
  );
});

test('classes: join is limited to 10 attempts per student per minute', async (t) => {
  const h = await harness(t);
  // A malformed body cannot test a code, so it is rejected without counting.
  for (const body of [{}, { inviteCode: 1 }, { inviteCode: 'A', extra: 1 }])
    assertProblem(
      await h.call('student-2', 'POST', '/classes/join', body),
      400,
      'validation',
    );
  for (let i = 0; i < 10; i++)
    assertProblem(
      await h.call('student-2', 'POST', '/classes/join', {
        inviteCode: 'ZZZZZZZZ',
      }),
      404,
      'invite-code-invalid',
    );
  const limited = await h.call('student-2', 'POST', '/classes/join', {
    inviteCode: (await h.store.getClass('class-2')).inviteCode,
  });
  assertProblem(limited, 429, 'rate-limited');
  assert.ok(Number(limited.headers['retry-after']) >= 1);
  // Another student has their own window.
  assertProblem(
    await h.call('student-1', 'POST', '/classes/join', {
      inviteCode: 'ZZZZZZZZ',
    }),
    404,
    'invite-code-invalid',
  );
  h.advance(60_000);
  assert.equal(
    (
      await h.call('student-2', 'POST', '/classes/join', {
        inviteCode: (await h.store.getClass('class-2')).inviteCode,
      })
    ).statusCode,
    201,
  );
});

test('classes: contact details are optional, student numbers are unique and profile data stays scoped', async (t) => {
  const h = await harness(t);
  const path = '/admin/users/student-1';
  const read = () => h.call('admin-1', 'GET', path);
  const save = (url, body) => h.call('admin-1', 'PATCH', url, body);
  const before = (await read()).json();
  assert.equal(before.user.email, null);
  assert.equal(before.user.studentNumber, null);
  assert.ok(before.classes.length > 0);
  assert.deepEqual(Object.keys(before.classes[0]).sort(), ['id', 'name']);

  const saved = await save(path, {
    email: ' contact@example.test ',
    studentNumber: ' 001a ',
  });
  assert.equal(saved.statusCode, 200, saved.body);
  assert.equal(saved.json().user.studentNumber, '001A');
  assert.equal((await read()).json().user.email, 'contact@example.test');
  assertProblem(
    await save('/admin/users/student-2', { studentNumber: '001A' }),
    409,
    'conflict',
  );
  assertProblem(
    await save('/admin/users/ta-1', { studentNumber: '0042' }),
    400,
    'validation',
  );
  assertProblem(await save(path, { email: 'invalid' }), 400, 'validation');
  assertProblem(
    await save(path, { email: 'student@example..test' }),
    400,
    'validation',
  );
  assertProblem(
    await save(path, { studentNumber: ' ß123 ' }),
    400,
    'validation',
  );

  const adminList = (await h.call('admin-1', 'GET', '/admin/users')).json()
    .users;
  assert.equal(
    adminList.find(({ id }) => id === 'student-1').studentNumber,
    '001A',
  );
  assert.equal(
    adminList.some((user) => 'email' in user),
    false,
  );
  const { user } = (await h.call('student-1', 'GET', '/auth/me')).json();
  assert.equal(user.email, 'contact@example.test');
  assert.equal('studentNumber' in user, false);
  const other = (await h.call('student-2', 'GET', '/auth/me')).json();
  assert.equal('email' in other.user, false);
  const { users: roster } = (
    await h.call('ta-1', 'GET', '/classes/class-1/students')
  ).json();
  assert.equal(
    roster.some((entry) => 'email' in entry || 'studentNumber' in entry),
    false,
  );

  assert.equal(
    (await save(path, { email: null })).json().user.studentNumber,
    '001A',
  );
  assert.equal(
    (await save(path, { studentNumber: ' ' })).json().user.studentNumber,
    null,
  );
  assert.equal(
    (await save('/admin/users/student-2', { studentNumber: '001A' }))
      .statusCode,
    200,
  );
});

test('self-service auth: TA can update profile and password while the admin uses admin operations', async (t) => {
  const h = await harness(t);
  const currentPassword = 'existing ta test password';
  const newPassword = 'replacement ta test password';
  const input = { currentPassword, newPassword };
  const profile = { displayName: 'TA Updated' };
  assertProblem(
    await h.call('admin-1', 'PATCH', '/auth/me', profile),
    403,
    'forbidden',
  );
  assertProblem(
    await h.call('admin-1', 'POST', '/auth/change-password', input),
    403,
    'forbidden',
  );
  assert.equal(
    (
      await h.call('admin-1', 'POST', '/admin/users/ta-1/password', {
        password: currentPassword,
      })
    ).statusCode,
    204,
  );
  const login = await h.call(undefined, 'POST', '/auth/login', {
    username: 'ta1',
    password: currentPassword,
  });
  assert.equal(login.statusCode, 200, login.body);
  const headers = { authorization: 'Bearer ' + login.json().accessToken };
  const updated = await h.app.inject({
    method: 'PATCH',
    url: '/auth/me',
    payload: profile,
    headers,
  });
  assert.equal(updated.statusCode, 200, updated.body);
  assert.equal(updated.json().user.displayName, profile.displayName);
  const changed = await h.app.inject({
    method: 'POST',
    url: '/auth/change-password',
    payload: input,
    headers,
  });
  assert.equal(changed.statusCode, 204, changed.body);
  assert.equal(
    (await h.app.inject({ url: '/auth/me', headers })).statusCode,
    401,
  );
});

test('classes: PATCH contact documents raw input and returns normalized contact details', async (t) => {
  const h = await harness(t);
  const spec = (await h.app.inject('/docs/json')).json();
  const patch = spec.paths['/admin/users/{userId}'].patch;
  const schemas = spec.components.schemas;
  const request =
    schemas[
      patch.requestBody.content['application/json'].schema.$ref
        .split('/')
        .at(-1)
    ];
  const response = schemas.AdminUserProfile;

  assert.equal(request.properties.email.type, 'string');
  assert.equal(request.properties.email.nullable, true);
  assert.equal(request.properties.email.format, undefined);
  assert.equal(request.properties.email.maxLength, undefined);
  assert.equal(response.properties.email.format, 'email');
  const inputNumber = new RegExp(request.properties.studentNumber.pattern);
  const outputNumber = new RegExp(response.properties.studentNumber.pattern);
  for (const value of [' 001ab ', '', '   ']) assert.match(value, inputNumber);
  assert.doesNotMatch('001ab', outputNumber);
  assert.doesNotMatch('', outputNumber);
  assert.match('001AB', outputNumber);

  const save = (body) =>
    h.call('admin-1', 'PATCH', '/admin/users/student-1', body);
  const updated = await save({
    email: ' student@example.test ',
    studentNumber: ' 001ab ',
  });
  assert.equal(updated.statusCode, 200, updated.body);
  assert.equal(updated.json().user.email, 'student@example.test');
  assert.equal(updated.json().user.studentNumber, '001AB');

  const cleared = await save({ email: '', studentNumber: '' });
  assert.equal(cleared.statusCode, 200, cleared.body);
  assert.equal(cleared.json().user.email, null);
  assert.equal(cleared.json().user.studentNumber, null);
});

test('classes: OpenAPI lists account and class operations; examples run and error examples match', async (t) => {
  const h = await harness(t);
  const spec = (await h.app.inject('/docs/json')).json();
  const operations = Object.entries(spec.paths)
    .filter(
      ([path]) => path.startsWith('/admin/') || path.startsWith('/classes'),
    )
    .filter(([path]) => !path.includes('/labs'))
    .flatMap(([path, item]) =>
      Object.keys(item).map((method) => `${method.toUpperCase()} ${path}`),
    )
    .sort();
  assert.deepEqual(operations, [
    'DELETE /admin/classes/{classId}/tas/{userId}',
    'DELETE /classes/{classId}/students/{userId}',
    'GET /admin/classes',
    'GET /admin/classes/{classId}/tas',
    'GET /admin/users',
    'GET /admin/users/{userId}',
    'GET /classes',
    'GET /classes/{classId}',
    'GET /classes/{classId}/students',
    'PATCH /admin/classes/{classId}',
    'PATCH /admin/users/{userId}',
    'POST /admin/classes',
    'POST /admin/classes/{classId}/invite-code',
    'POST /admin/classes/{classId}/tas',
    'POST /admin/users',
    'POST /admin/users/{userId}/password',
    'POST /classes/join',
  ]);
  for (const operation of operations) {
    const [method, path] = operation.split(' ');
    assert.deepEqual(
      spec.paths[path][method.toLowerCase()].security,
      [{ bearerAuth: [] }],
      operation,
    );
  }
  assert.equal(
    'inviteCode' in spec.components.schemas.StudentClass.properties,
    false,
  );
  assert.deepEqual(
    spec.components.schemas.CreateUserInput.properties.role.enum,
    ['TA', 'student'],
  );

  const example = (path, method) =>
    spec.paths[path][method].requestBody.content['application/json'].example;
  const problem = (path, method, status) =>
    spec.paths[path][method].responses[status].content[
      'application/problem+json'
    ].example;
  const user = await h.call(
    'admin-1',
    'POST',
    '/admin/users',
    example('/admin/users', 'post'),
  );
  assert.equal(user.statusCode, 201, user.body);
  const created = await h.call(
    'admin-1',
    'POST',
    '/admin/classes',
    example('/admin/classes', 'post'),
  );
  assert.equal(created.statusCode, 201, created.body);
  const classId = created.json().class.id;
  const tasPath = '/admin/classes/{classId}/tas';
  assert.equal(
    (
      await h.call(
        'admin-1',
        'POST',
        `/admin/classes/${classId}/tas`,
        example(tasPath, 'post'),
      )
    ).statusCode,
    201,
  );
  assert.deepEqual(
    (
      await h.call('admin-1', 'POST', `/admin/classes/${classId}/tas`, {
        userId: 'student-1',
      })
    ).json(),
    problem(tasPath, 'post', '409'),
  );
  assert.deepEqual(
    (
      await h.call('student-1', 'POST', '/classes/join', {
        inviteCode: 'ZZZZZZZZ',
      })
    ).json(),
    problem('/classes/join', 'post', '404'),
  );
  assert.deepEqual(
    (await h.call('ta-2', 'GET', '/classes/class-1')).json(),
    problem('/classes/{classId}', 'get', '404'),
  );
  assert.deepEqual(
    (await h.call('student-1', 'GET', '/admin/classes')).json(),
    problem('/admin/classes', 'get', '403'),
  );
});

test('classes: admin renames a class; nobody else can', async (t) => {
  const h = await harness(t);
  const before = (await h.call('admin-1', 'GET', '/classes/class-1')).json()
    .class;
  const renamed = await h.call('admin-1', 'PATCH', '/admin/classes/class-1', {
    name: '  CS101 Sáng  ',
  });
  assert.equal(renamed.statusCode, 200, renamed.body);
  assert.deepEqual(renamed.json(), {
    class: { ...before, name: 'CS101 Sáng' },
  });
  assert.equal(
    (await h.call('student-1', 'GET', '/classes/class-1')).json().class.name,
    'CS101 Sáng',
  );
  for (const user of ['ta-1', 'student-1'])
    assertProblem(
      await h.call(user, 'PATCH', '/admin/classes/class-1', { name: 'X' }),
      403,
      'forbidden',
    );
  for (const body of [
    { name: '' },
    { name: 'x'.repeat(101) },
    { name: 'A', inviteCode: 'ABCDEFGH' },
  ])
    assertProblem(
      await h.call('admin-1', 'PATCH', '/admin/classes/class-1', body),
      400,
      'validation',
    );
  assertProblem(
    await h.call('admin-1', 'PATCH', '/admin/classes/missing', { name: 'X' }),
    404,
    'not-found',
  );
});

test('classes: admin and the TA of the class see its students; others do not', async (t) => {
  const h = await harness(t);
  for (const user of ['admin-1', 'ta-1']) {
    const response = await h.call(user, 'GET', '/classes/class-1/students');
    assert.equal(response.statusCode, 200, response.body);
    assert.equal(response.headers['cache-control'], 'no-store');
    assert.deepEqual(
      response.json().users.map(({ id }) => id),
      ['student-1', 'student-2'],
    );
    assert.deepEqual(Object.keys(response.json().users[0]).sort(), [
      'displayName',
      'id',
      'role',
      'username',
    ]);
  }
  for (const url of ['/classes/class-1/students', '/classes/missing/students'])
    assertProblem(await h.call('student-1', 'GET', url), 403, 'forbidden');
  assertProblem(
    await h.call('ta-2', 'GET', '/classes/class-1/students'),
    404,
    'not-found',
  );
  assertProblem(
    await h.call('admin-1', 'GET', '/classes/missing/students'),
    404,
    'not-found',
  );
});

test('classes: a wrong join is removed; a student who submitted is kept', async (t) => {
  const h = await harness(t);
  const code = (await h.store.getClass('class-2')).inviteCode;
  await h.call('student-1', 'POST', '/classes/join', { inviteCode: code });
  assertProblem(
    await h.call('ta-1', 'DELETE', '/classes/class-2/students/student-1'),
    404,
    'not-found',
  );
  for (const user of ['student-1', 'student-2'])
    assertProblem(
      await h.call(user, 'DELETE', '/classes/class-2/students/student-1'),
      403,
      'forbidden',
    );
  for (let i = 0; i < 2; i++) {
    const removed = await h.call(
      'ta-2',
      'DELETE',
      '/classes/class-2/students/student-1',
    );
    assert.equal(removed.statusCode, 204, removed.body);
  }
  assertProblem(
    await h.call('student-1', 'GET', '/classes/class-2'),
    404,
    'not-found',
  );
  assertProblem(
    await h.call('admin-1', 'DELETE', '/classes/class-2/students/missing'),
    404,
    'not-found',
  );
  assertProblem(
    await h.call('admin-1', 'DELETE', '/classes/missing/students/student-1'),
    404,
    'not-found',
  );

  await h.store.submit({
    labId: 'lab-sort',
    studentId: 'student-2',
    code: 'int main() {}\n',
  });
  assertProblem(
    await h.call('admin-1', 'DELETE', '/classes/class-1/students/student-2'),
    409,
    'student-has-submissions',
  );
  assert.equal(
    (await h.call('student-2', 'GET', '/classes/class-1')).statusCode,
    200,
  );
});

test('classes: OpenAPI rename and reset examples run; 409 and 403 examples match', async (t) => {
  const h = await harness(t);
  const spec = (await h.app.inject('/docs/json')).json();
  const rename = spec.paths['/admin/classes/{classId}'].patch;
  const renamed = await h.call(
    'admin-1',
    'PATCH',
    '/admin/classes/class-1',
    rename.requestBody.content['application/json'].example,
  );
  assert.equal(renamed.statusCode, 200, renamed.body);
  await h.store.submit({
    labId: 'lab-sort',
    studentId: 'student-1',
    code: 'int main() {}\n',
  });
  assert.deepEqual(
    (
      await h.call('ta-1', 'DELETE', '/classes/class-1/students/student-1')
    ).json(),
    spec.paths['/classes/{classId}/students/{userId}'].delete.responses['409']
      .content['application/problem+json'].example,
  );
  const reset = spec.paths['/admin/users/{userId}/password'].post;
  const example = reset.requestBody.content['application/json'].example;
  assert.equal(
    (
      await h.call(
        'admin-1',
        'POST',
        '/admin/users/student-2/password',
        example,
      )
    ).statusCode,
    204,
  );
  assert.deepEqual(
    (
      await h.call('admin-1', 'POST', '/admin/users/admin-1/password', example)
    ).json(),
    reset.responses['403'].content['application/problem+json'].example,
  );
});

test('classes: admin resets a TA or student password and ends their sessions', async (t) => {
  const h = await harness(t);
  const url = '/admin/users/student-1/password';
  const password = 'new-test-only-password';
  for (const user of ['ta-1', 'student-1'])
    assertProblem(
      await h.call(user, 'POST', url, { password }),
      403,
      'forbidden',
    );
  assertProblem(
    await h.call(undefined, 'POST', url, { password }),
    401,
    'unauthenticated',
  );
  for (const body of [{}, { password: 'short' }, { password, extra: 1 }])
    assertProblem(
      await h.call('admin-1', 'POST', url, body),
      400,
      'validation',
    );
  assertProblem(
    await h.call('admin-1', 'POST', '/admin/users/missing/password', {
      password,
    }),
    404,
    'not-found',
  );
  const adminTarget = await h.call(
    'admin-1',
    'POST',
    '/admin/users/admin-1/password',
    {
      password,
    },
  );
  assertProblem(adminTarget, 403, 'forbidden');
  assert.equal(
    adminTarget.json().detail,
    'Admin passwords are not reset through the API.',
  );

  assert.equal((await h.call('student-1', 'GET', '/classes')).statusCode, 200);
  const reset = await h.call('admin-1', 'POST', url, { password });
  assert.equal(reset.statusCode, 204, reset.body);
  assert.equal(reset.body, '');
  assertProblem(
    await h.call('student-1', 'GET', '/classes'),
    401,
    'unauthenticated',
  );
  assert.equal((await h.call('student-2', 'GET', '/classes')).statusCode, 200);
  const login = (value) =>
    h.app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { username: 'student1', password: value },
    });
  assert.equal((await login(password)).statusCode, 200);
  assert.equal(
    (await h.store.findUserByUsername('student1')).passwordHash,
    `test-hash:${password}`,
    'only the hash of the new password is stored',
  );
});

test('classes: admin-created accounts follow the same username and password rules as /auth/register', async (t) => {
  const h = await harness(t);
  const ok = 'p'.repeat(15);
  // [username suffix, password, accepted]; each endpoint adds its own prefix.
  const cases = [
    ['', ok, false], // 2 characters
    ['c', ok, true], // 3 characters
    ['u'.repeat(30), ok, true], // 32 characters
    ['u'.repeat(31), ok, false], // 33 characters
    ['d name', ok, false],
    ['d/name', ok, false],
    ['.MiXeD_1-x', ok, true], // lower-cased first
    ['14', 'p'.repeat(14), false],
    ['128', 'p'.repeat(128), true],
    ['129', 'p'.repeat(129), false],
    ['emoji', '\u{1F600}'.repeat(15), true], // counted in code points
    ['lone', '\uD800' + ok, false],
  ];
  for (const [index, [suffix, password, accepted]] of cases.entries()) {
    const id = String.fromCharCode(97 + index);
    const register = await h.call(undefined, 'POST', '/auth/register', {
      username: 'r' + id + suffix,
      password,
      displayName: 'Same Rules',
    });
    const admin = await h.call('admin-1', 'POST', '/admin/users', {
      username: 'a' + id + suffix,
      password,
      displayName: 'Same Rules',
      role: 'student',
    });
    for (const response of [register, admin])
      if (accepted) assert.equal(response.statusCode, 201, response.body);
      else assertProblem(response, 400, 'validation');
  }
});
