import assert from 'node:assert/strict';
import test from 'node:test';
import { createStoreSeed } from '../../dist/db/index.js';

export const CLASS_NOW = '2026-12-05T08:00:00.000Z';
const INVITE_CODE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/;

// Same Store rules for the in-memory fake and Postgres (PA05-T02, classes.md).
export function defineClassConformance(label, makeFixture) {
  const open = async () => {
    const fixture = makeFixture({
      seed: createStoreSeed(),
      clock: () => new Date(CLASS_NOW),
    });
    await fixture.ready;
    return fixture.store;
  };

  test(`${label}: seeded classes have invite codes, counts and created time`, async () => {
    const store = await open();
    const classes = await store.listClasses();
    assert.deepEqual(
      classes.map(({ id, name, taCount, studentCount }) => ({
        id,
        name,
        taCount,
        studentCount,
      })),
      [
        { id: 'class-1', name: 'Class 1', taCount: 1, studentCount: 2 },
        { id: 'class-2', name: 'Class 2', taCount: 1, studentCount: 0 },
      ],
    );
    for (const classDetails of classes) {
      assert.match(classDetails.inviteCode, INVITE_CODE);
      assert.ok(!Number.isNaN(Date.parse(classDetails.createdAt)));
    }
    assert.notEqual(classes[0].inviteCode, classes[1].inviteCode);
    assert.deepEqual(
      classes.map(({ tas }) => tas),
      [
        [{ id: 'ta-1', displayName: 'TA One' }],
        [{ id: 'ta-2', displayName: 'TA Two' }],
      ],
    );
    assert.deepEqual(await store.getClass('class-1'), classes[0]);
    assert.equal(await store.getClass('missing'), undefined);
  });

  test(`${label}: admin creates accounts with a role but never an admin`, async () => {
    const store = await open();
    const created = await store.createAccount({
      username: ' New.TA ',
      displayName: 'New TA',
      passwordHash: 'test-only-hash',
      role: 'TA',
    });
    assert.equal(created.kind, 'created');
    assert.deepEqual(
      { ...created.user, id: undefined },
      { id: undefined, username: 'new.ta', displayName: 'New TA', role: 'TA' },
    );
    assert.equal('passwordHash' in created.user, false);
    assert.deepEqual(
      await store.createAccount({
        username: 'NEW.TA',
        displayName: 'Other',
        passwordHash: 'test-only-hash',
        role: 'student',
      }),
      { kind: 'username-conflict' },
    );
    await assert.rejects(
      store.createAccount({
        username: 'root2',
        displayName: 'Root',
        passwordHash: 'test-only-hash',
        role: 'admin',
      }),
      TypeError,
    );
    assert.deepEqual(
      (await store.listUsers('TA')).map(({ username }) => username),
      ['new.ta', 'ta1', 'ta2'],
    );
    assert.deepEqual(
      (await store.listUsers('student')).map(({ username }) => username),
      ['student1', 'student2'],
    );
    assert.equal((await store.listUsers()).length, 6);
  });

  test(`${label}: contact updates keep unique student numbers and leave public users unchanged`, async () => {
    const store = await open();
    const first = await store.getUserProfile('student-1');
    const second = await store.getUserProfile('student-2');
    assert.equal(first.studentNumber, null);
    assert.equal(second.studentNumber, null);
    const results = await Promise.all([
      store.updateUserContact('student-1', { studentNumber: '00123' }),
      store.updateUserContact('student-2', { studentNumber: '00123' }),
    ]);
    assert.deepEqual(results.map(({ kind }) => kind).sort(), [
      'student-number-conflict',
      'updated',
    ]);
    const { user } = results.find(({ kind }) => kind === 'updated');
    assert.equal(
      (
        await store.updateUserContact(user.id, {
          email: 'student@example.test',
        })
      ).user.studentNumber,
      '00123',
    );
    assert.equal('email' in (await store.getUser(user.id)), false);
    assert.equal(
      (await store.updateUserContact('ta-1', { studentNumber: '00456' })).kind,
      'student-only',
    );
  });

  test(`${label}: createClass trims the name, generates a code and starts empty`, async () => {
    const store = await open();
    const created = await store.createClass({ name: '  CS101  ' });
    assert.equal(created.name, 'CS101');
    assert.match(created.inviteCode, INVITE_CODE);
    assert.equal(created.taCount, 0);
    assert.equal(created.studentCount, 0);
    assert.equal(created.createdAt, CLASS_NOW);
    assert.deepEqual(await store.getClass(created.id), created);
    for (const name of ['', '   ', 'x'.repeat(101)])
      await assert.rejects(store.createClass({ name }), TypeError);
    assert.equal((await store.listClasses()).length, 3);
  });

  test(`${label}: assignTa is idempotent and only accepts TA accounts`, async () => {
    const store = await open();
    assert.deepEqual(await store.assignTa('class-2', 'ta-1'), {
      kind: 'assigned',
    });
    assert.deepEqual(await store.assignTa('class-2', 'ta-1'), {
      kind: 'already-assigned',
    });
    assert.deepEqual(await store.assignTa('class-2', 'student-1'), {
      kind: 'not-a-ta',
    });
    assert.deepEqual(await store.assignTa('class-2', 'admin-1'), {
      kind: 'not-a-ta',
    });
    assert.deepEqual(await store.assignTa('missing', 'ta-1'), {
      kind: 'class-not-found',
    });
    assert.deepEqual(await store.assignTa('class-2', 'missing'), {
      kind: 'user-not-found',
    });
    assert.deepEqual(
      (await store.listClassTas('class-2')).map(({ id }) => id),
      ['ta-1', 'ta-2'],
    );
    assert.equal(await store.listClassTas('missing'), undefined);
    assert.equal((await store.getMembership('ta-1', 'class-2')).role, 'TA');
    assert.deepEqual(
      (await store.listClassesForUser('ta-1')).map(({ id }) => id),
      ['class-1', 'class-2'],
    );
    assert.equal((await store.getClass('class-2')).taCount, 2);
  });

  test(`${label}: removeTa drops only the TA membership and is idempotent`, async () => {
    const store = await open();
    await store.removeTa('class-1', 'ta-1');
    await store.removeTa('class-1', 'ta-1');
    await store.removeTa('class-1', 'student-1');
    assert.equal(await store.getMembership('ta-1', 'class-1'), undefined);
    assert.equal(
      (await store.getMembership('student-1', 'class-1')).role,
      'student',
    );
    assert.deepEqual(await store.listClassTas('class-1'), []);
  });

  test(`${label}: students join by invite code, case-insensitive, never twice`, async () => {
    const store = await open();
    const target = await store.getClass('class-2');
    const joined = await store.joinClass(
      'student-1',
      target.inviteCode.toLowerCase(),
    );
    assert.equal(joined.kind, 'joined');
    assert.equal(joined.class.id, 'class-2');
    assert.equal(joined.class.studentCount, 1);
    const again = await store.joinClass('student-1', target.inviteCode);
    assert.equal(again.kind, 'already-member');
    assert.deepEqual(again.class, joined.class);
    assert.deepEqual(
      (await store.listClassesForUser('student-1')).map(({ id }) => id),
      ['class-1', 'class-2'],
    );
    assert.deepEqual(await store.joinClass('student-2', 'ZZZZZZZZ'), {
      kind: 'invite-code-invalid',
    });
    const both = await Promise.all([
      store.joinClass('student-2', target.inviteCode),
      store.joinClass('student-2', target.inviteCode),
    ]);
    assert.deepEqual(both.map(({ kind }) => kind).sort(), [
      'already-member',
      'joined',
    ]);
    assert.equal((await store.getClass('class-2')).studentCount, 2);
  });

  test(`${label}: rotating the invite code keeps members and kills the old code`, async () => {
    const store = await open();
    const before = await store.getClass('class-1');
    const rotated = await store.rotateInviteCode('class-1');
    assert.match(rotated.inviteCode, INVITE_CODE);
    assert.notEqual(rotated.inviteCode, before.inviteCode);
    assert.equal(rotated.studentCount, before.studentCount);
    assert.deepEqual(await store.joinClass('student-1', before.inviteCode), {
      kind: 'invite-code-invalid',
    });
    assert.equal(
      (await store.joinClass('student-1', rotated.inviteCode)).kind,
      'already-member',
    );
    assert.equal(await store.rotateInviteCode('missing'), undefined);
  });

  test(`${label}: renameClass trims the name and keeps code and members`, async () => {
    const store = await open();
    const before = await store.getClass('class-1');
    const renamed = await store.renameClass('class-1', '  CS101 Sáng  ');
    assert.deepEqual(renamed, { ...before, name: 'CS101 Sáng' });
    assert.deepEqual(await store.getClass('class-1'), renamed);
    for (const name of ['', '  ', 'x'.repeat(101)])
      await assert.rejects(store.renameClass('class-1', name), TypeError);
    assert.equal(await store.renameClass('missing', 'Name'), undefined);
    assert.equal((await store.getClass('class-1')).name, 'CS101 Sáng');
  });

  test(`${label}: listClassStudents returns only students, by username`, async () => {
    const store = await open();
    assert.deepEqual(
      (await store.listClassStudents('class-1')).map(({ id, role }) => [
        id,
        role,
      ]),
      [
        ['student-1', 'student'],
        ['student-2', 'student'],
      ],
    );
    assert.deepEqual(await store.listClassStudents('class-2'), []);
    assert.equal(await store.listClassStudents('missing'), undefined);
    assert.equal(
      'passwordHash' in (await store.listClassStudents('class-1'))[0],
      false,
    );
  });

  test(`${label}: removeStudent removes a wrong join but never one who submitted`, async () => {
    const store = await open();
    const code = (await store.getClass('class-2')).inviteCode;
    await store.joinClass('student-1', code);
    assert.deepEqual(await store.removeStudent('class-2', 'student-1'), {
      kind: 'removed',
    });
    assert.deepEqual(await store.removeStudent('class-2', 'student-1'), {
      kind: 'not-a-member',
    });
    assert.equal(await store.getMembership('student-1', 'class-2'), undefined);
    assert.deepEqual(await store.removeStudent('class-1', 'ta-1'), {
      kind: 'not-a-member',
    });
    assert.equal((await store.getMembership('ta-1', 'class-1')).role, 'TA');

    await store.submit({
      labId: 'lab-sort',
      studentId: 'student-2',
      code: 'int main() {}\n',
    });
    assert.deepEqual(await store.removeStudent('class-1', 'student-2'), {
      kind: 'has-submissions',
    });
    assert.equal(
      (await store.getMembership('student-2', 'class-1')).role,
      'student',
    );
    assert.deepEqual(await store.removeStudent('class-1', 'student-1'), {
      kind: 'removed',
    });
    assert.equal(
      (await store.joinClass('student-1', code)).kind,
      'joined',
      'a removed student can join again',
    );
  });

  test(`${label}: resetPassword replaces the hash and ends only that user's sessions`, async () => {
    const store = await open();
    const session = async (tokenHash, userId) =>
      store.createSession({
        tokenHash,
        userId,
        expiresAt: '2027-01-01T00:00:00.000Z',
      });
    await session('hash-ta1-a', 'ta-1');
    await session('hash-ta1-b', 'ta-1');
    await session('hash-ta2', 'ta-2');
    assert.deepEqual(await store.resetPassword('ta-1', 'new-test-hash'), {
      kind: 'reset',
    });
    assert.equal(
      (await store.findUserByUsername('ta1')).passwordHash,
      'new-test-hash',
    );
    assert.equal(await store.getSessionUser('hash-ta1-a'), undefined);
    assert.equal(await store.getSessionUser('hash-ta1-b'), undefined);
    assert.equal((await store.getSessionUser('hash-ta2')).id, 'ta-2');
    assert.deepEqual(await store.resetPassword('admin-1', 'new-test-hash'), {
      kind: 'is-admin',
    });
    assert.equal(
      (await store.findUserByUsername('admin')).passwordHash,
      'test-hash-admin',
    );
    assert.deepEqual(await store.resetPassword('missing', 'new-test-hash'), {
      kind: 'not-found',
    });
    await assert.rejects(store.resetPassword('ta-1', ''), TypeError);
  });
}
