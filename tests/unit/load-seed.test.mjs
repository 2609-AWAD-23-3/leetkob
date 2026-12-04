import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_PASSWORD } from '../../dist/db/seeds/demo-accounts.js';
import {
  LOAD_CLASS,
  LOAD_STUDENT_COUNT,
  loadLoadSeedPassword,
  loadTestAccounts,
} from '../../dist/db/seeds/load-accounts.js';
import { DEPLOY_CLASSES } from '../../dist/db/seeds/deploy-accounts.js';

test('load seed: one TA and 80 students with unique IDs and usernames', () => {
  const accounts = loadTestAccounts();
  assert.equal(LOAD_STUDENT_COUNT, 80);
  assert.equal(accounts.length, 81);
  assert.deepEqual(
    accounts.filter((a) => a.role === 'TA').map((a) => a.id),
    ['pa5-load-ta'],
  );
  assert.equal(accounts.filter((a) => a.role === 'student').length, 80);
  assert.equal(new Set(accounts.map((a) => a.id)).size, 81);
  assert.equal(new Set(accounts.map((a) => a.username)).size, 81);
  assert.deepEqual(
    [accounts[1].username, accounts[80].username],
    ['pa5.load01', 'pa5.load80'],
  );
  assert.ok(accounts.every((a) => a.role !== 'admin'));
});

test('load seed: its class is separate from the grading classes', () => {
  assert.ok(!DEPLOY_CLASSES.some(({ id }) => id === LOAD_CLASS.id));
});

test('load seed: password comes only from DEPLOY_LOAD_PASSWORD', () => {
  assert.equal(
    loadLoadSeedPassword({ DEPLOY_LOAD_PASSWORD: 'load-strong-deploy-pass-6' }),
    'load-strong-deploy-pass-6',
  );
  for (const value of [undefined, '', 'too-short-pass', DEMO_PASSWORD])
    assert.throws(
      () => loadLoadSeedPassword({ DEPLOY_LOAD_PASSWORD: value }),
      /DEPLOY_LOAD_PASSWORD/,
    );
});
