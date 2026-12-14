import assert from 'node:assert/strict';
import { createApp } from '../../dist/api/app.js';
import { hashSessionToken } from '../../dist/api/auth/session.js';

export async function assertSelfServiceFlow(store, t) {
  const app = createApp({ auth: { store } });
  t.after(() => app.close());
  const currentPassword = 'current test password';
  const newPassword = 'replacement test password';
  const request = (method, url, payload, token) =>
    app.inject({
      method,
      url,
      payload,
      headers: token ? { authorization: 'Bearer ' + token } : {},
    });
  const login = (username, password = currentPassword) =>
    request('POST', '/auth/login', { username, password });
  const change = (token, payload) =>
    request('POST', '/auth/change-password', payload, token);
  const patch = (token, payload) =>
    request('PATCH', '/auth/me', payload, token);
  const me = (token) => request('GET', '/auth/me', undefined, token);
  for (const username of ['profile.owner', 'profile.other']) {
    assert.equal(
      (
        await request('POST', '/auth/register', {
          username,
          password: currentPassword,
          displayName: 'Initial Name',
        })
      ).statusCode,
      201,
    );
  }
  const first = (await login('profile.owner')).json();
  const second = (await login('profile.owner')).json();
  const other = (await login('profile.other')).json();
  for (const invalid of [
    {},
    { username: 'profile.other' },
    { role: 'admin' },
    { studentNumber: '123' },
    { email: 'invalid' },
  ]) {
    assert.equal((await patch(first.accessToken, invalid)).statusCode, 400);
  }
  assert.equal(
    (await patch(undefined, { displayName: 'Unsigned' })).statusCode,
    401,
  );
  const updated = await patch(first.accessToken, {
    displayName: '  Tên mới  ',
    email: '  OWNER@EXAMPLE.COM  ',
  });
  assert.equal(updated.statusCode, 200, updated.body);
  assert.deepEqual(updated.json().user, {
    ...first.user,
    displayName: 'Tên mới',
    email: 'OWNER@EXAMPLE.COM',
  });
  assert.deepEqual(
    (await me(second.accessToken)).json().user,
    updated.json().user,
  );
  assert.deepEqual((await me(other.accessToken)).json().user, other.user);
  assert.equal(
    (await patch(first.accessToken, { displayName: 'Tên sau' })).json().user
      .email,
    'OWNER@EXAMPLE.COM',
  );
  assert.equal('email' in (await login('profile.owner')).json().user, false);
  assert.equal(
    'email' in (await patch(first.accessToken, { email: null })).json().user,
    false,
  );
  assert.equal(
    (
      await change(first.accessToken, {
        currentPassword,
        newPassword: currentPassword,
      })
    ).statusCode,
    400,
  );
  assert.equal(
    (
      await change(first.accessToken, {
        currentPassword: 'wrong test password',
        newPassword,
      })
    ).statusCode,
    403,
  );
  assert.equal((await me(first.accessToken)).statusCode, 200);
  const prior = await store.findUserByUsername('profile.owner');
  const changed = await change(first.accessToken, {
    currentPassword,
    newPassword,
  });
  assert.equal(changed.statusCode, 204, changed.body);
  for (const token of [first.accessToken, second.accessToken]) {
    assert.equal((await me(token)).statusCode, 401);
  }
  assert.equal((await me(other.accessToken)).statusCode, 200);
  assert.equal(
    await store.createSession({
      tokenHash: hashSessionToken(first.accessToken),
      expiresAt: '2099-01-01T00:00:00.000Z',
      userId: first.user.id,
      expectedPasswordHash: prior.passwordHash,
    }),
    false,
  );
  assert.equal((await login('profile.owner')).statusCode, 401);
  assert.equal((await login('profile.owner', newPassword)).statusCode, 200);
}

export async function assertAuthFlow(store, t, extra = {}) {
  const app = createApp({ auth: { store, ...extra } });
  t.after(() => app.close());
  const password = '  test-only registration password  ';
  const register = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: { username: ' New.Student ', password, displayName: ' Student ' },
  });
  assert.equal(register.statusCode, 201, register.body);
  assert.equal(register.json().user.role, 'student');
  assert.equal(register.json().user.username, 'new.student');
  const userId = register.json().user.id;
  const login = async () =>
    app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { username: 'NEW.STUDENT', password },
    });
  const first = await login();
  assert.equal(first.statusCode, 200, first.body);
  const second = await login();
  assert.equal(second.statusCode, 200);
  assert.notEqual(first.json().accessToken, second.json().accessToken);
  const headers = { authorization: 'Bearer ' + first.json().accessToken };
  const me = await app.inject({ url: '/auth/me', headers });
  assert.equal(me.statusCode, 200);
  assert.deepEqual(me.json(), { user: register.json().user, memberships: [] });
  assert.equal(me.headers['cache-control'], 'no-store');
  assert.equal(
    (await app.inject({ method: 'POST', url: '/auth/logout', headers }))
      .statusCode,
    204,
  );
  assert.equal(
    (await app.inject({ method: 'POST', url: '/auth/logout', headers }))
      .statusCode,
    204,
  );
  assert.equal(
    (await app.inject({ url: '/auth/me', headers })).statusCode,
    401,
  );
  assert.equal(
    (
      await app.inject({
        url: '/auth/me',
        headers: { authorization: 'Bearer ' + second.json().accessToken },
      })
    ).statusCode,
    200,
  );
  assert.equal('passwordHash' in register.json().user, false);
  return { userId, token: second.json().accessToken, app };
}
