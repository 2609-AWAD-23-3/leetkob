import type { ClassDetails, User } from '../../shared/domain/index.js';
import { normalizeUsername, validateAccount } from '../../shared/accounts.js';
import {
  normalizeClassName,
  normalizeInviteCode,
  type ClassStore,
} from '../class-store.js';
import {
  key,
  newInviteCode,
  requireId,
  toPublicUser,
  type Context,
  type SeedUser,
  type StoredClass,
} from './state.js';

function toUserProfile(user: SeedUser) {
  return {
    ...toPublicUser(user),
    email: user.email ?? null,
    studentNumber: user.studentNumber ?? null,
  };
}

function byCreated(a: ClassDetails, b: ClassDetails): number {
  return a.createdAt === b.createdAt
    ? a.id < b.id
      ? -1
      : a.id > b.id
        ? 1
        : 0
    : a.createdAt < b.createdAt
      ? -1
      : 1;
}

function byUsername(a: User, b: User): number {
  return a.username < b.username ? -1 : a.username > b.username ? 1 : 0;
}

export function createClassStore(ctx: Context): ClassStore {
  const details = (stored: StoredClass): ClassDetails => {
    const tas: ClassDetails['tas'] = [];
    let studentCount = 0;
    for (const membership of ctx.state.memberships.values())
      if (membership.classId === stored.id) {
        if (membership.role === 'TA') {
          const { id, displayName } = ctx.state.users.get(membership.userId)!;
          tas.push({ id, displayName });
        } else studentCount++;
      }
    tas.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return { ...stored, taCount: tas.length, studentCount, tas };
  };
  const members = (classId: string, role: 'TA' | 'student'): User[] =>
    [...ctx.state.memberships.values()]
      .filter((m) => m.classId === classId && m.role === role)
      .map((m) => toPublicUser(ctx.state.users.get(m.userId)!))
      .sort(byUsername);

  return {
    async createAccount(input) {
      if (input.role !== 'TA' && input.role !== 'student')
        throw new TypeError('role must be TA or student');
      const account = {
        username: normalizeUsername(input.username),
        displayName: input.displayName,
        passwordHash: input.passwordHash,
      };
      validateAccount(account);
      if (ctx.state.userIdsByUsername.has(account.username))
        return { kind: 'username-conflict' };
      const id = ctx.newId();
      if (ctx.state.users.has(id))
        throw new Error('Duplicate generated user ID');
      const user = { ...account, id, role: input.role };
      ctx.state.users.set(id, user);
      ctx.state.userIdsByUsername.set(account.username, id);
      return { kind: 'created', user: toPublicUser(user) };
    },

    async resetPassword(userId, passwordHash) {
      if (typeof passwordHash !== 'string' || passwordHash.length === 0)
        throw new TypeError('Missing password hash');
      const user = ctx.state.users.get(userId);
      if (!user) return { kind: 'not-found' };
      if (user.role === 'admin') return { kind: 'is-admin' };
      user.passwordHash = passwordHash;
      for (const [tokenHash, session] of ctx.state.sessions)
        if (session.userId === userId) ctx.state.sessions.delete(tokenHash);
      return { kind: 'reset' };
    },

    async listUsers(role) {
      return [...ctx.state.users.values()]
        .filter((user) => role === undefined || user.role === role)
        .map((user) => ({
          ...toPublicUser(user),
          ...(user.studentNumber ? { studentNumber: user.studentNumber } : {}),
        }))
        .sort(byUsername);
    },

    async getUserProfile(userId) {
      const user = ctx.state.users.get(userId);
      return user && toUserProfile(user);
    },

    async updateUserContact(userId, { email, studentNumber }) {
      const user = ctx.state.users.get(userId);
      if (!user) return { kind: 'not-found' };
      if (studentNumber && user.role !== 'student')
        return { kind: 'student-only' };
      if (
        studentNumber &&
        [...ctx.state.users.values()].some(
          (other) =>
            other.id !== userId && other.studentNumber === studentNumber,
        )
      )
        return { kind: 'student-number-conflict' };
      if (email !== undefined) user.email = email;
      if (studentNumber !== undefined) user.studentNumber = studentNumber;
      return { kind: 'updated', user: toUserProfile(user) };
    },

    async createClass(input) {
      const name = normalizeClassName(input.name);
      const id = ctx.newId();
      requireId(id, 'class.id');
      if (ctx.state.classes.has(id))
        throw new Error('Duplicate generated class ID');
      const stored: StoredClass = {
        id,
        name,
        inviteCode: newInviteCode(ctx.state.classes),
        createdAt: ctx.now(),
      };
      ctx.state.classes.set(id, stored);
      return details(stored);
    },

    async renameClass(classId, name) {
      const normalized = normalizeClassName(name);
      const stored = ctx.state.classes.get(classId);
      if (!stored) return undefined;
      stored.name = normalized;
      return details(stored);
    },

    async listClasses() {
      return [...ctx.state.classes.values()].map(details).sort(byCreated);
    },

    async listClassesForUser(userId) {
      return [...ctx.state.memberships.values()]
        .filter((membership) => membership.userId === userId)
        .map((membership) =>
          details(ctx.state.classes.get(membership.classId)!),
        )
        .sort(byCreated);
    },

    async getClass(classId) {
      const stored = ctx.state.classes.get(classId);
      return stored ? details(stored) : undefined;
    },

    async assignTa(classId, userId) {
      if (!ctx.state.classes.has(classId)) return { kind: 'class-not-found' };
      const user = ctx.state.users.get(userId);
      if (!user) return { kind: 'user-not-found' };
      if (user.role !== 'TA') return { kind: 'not-a-ta' };
      const membershipKey = key(userId, classId);
      if (ctx.state.memberships.has(membershipKey))
        return { kind: 'already-assigned' };
      ctx.state.memberships.set(membershipKey, { userId, classId, role: 'TA' });
      return { kind: 'assigned' };
    },

    async removeTa(classId, userId) {
      const membershipKey = key(userId, classId);
      if (ctx.state.memberships.get(membershipKey)?.role === 'TA')
        ctx.state.memberships.delete(membershipKey);
    },

    async listClassTas(classId) {
      return ctx.state.classes.has(classId)
        ? members(classId, 'TA')
        : undefined;
    },

    async listClassStudents(classId) {
      return ctx.state.classes.has(classId)
        ? members(classId, 'student')
        : undefined;
    },

    async removeStudent(classId, userId) {
      const membershipKey = key(userId, classId);
      if (ctx.state.memberships.get(membershipKey)?.role !== 'student')
        return { kind: 'not-a-member' };
      for (const submission of ctx.state.submissions.values())
        if (
          submission.studentId === userId &&
          ctx.state.labs.get(submission.labId)?.classId === classId
        )
          return { kind: 'has-submissions' };
      ctx.state.memberships.delete(membershipKey);
      return { kind: 'removed' };
    },

    async rotateInviteCode(classId) {
      const stored = ctx.state.classes.get(classId);
      if (!stored) return undefined;
      stored.inviteCode = newInviteCode(ctx.state.classes);
      return details(stored);
    },

    async joinClass(studentId, inviteCode) {
      if (ctx.state.users.get(studentId)?.role !== 'student')
        throw new TypeError('Only students join classes');
      const code = normalizeInviteCode(inviteCode);
      const stored = [...ctx.state.classes.values()].find(
        (c) => c.inviteCode === code,
      );
      if (!stored) return { kind: 'invite-code-invalid' };
      const membershipKey = key(studentId, stored.id);
      const kind = ctx.state.memberships.has(membershipKey)
        ? 'already-member'
        : 'joined';
      if (kind === 'joined')
        ctx.state.memberships.set(membershipKey, {
          userId: studentId,
          classId: stored.id,
          role: 'student',
        });
      return { kind, class: details(stored) };
    },
  };
}
