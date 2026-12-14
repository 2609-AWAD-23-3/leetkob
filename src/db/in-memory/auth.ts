import type { AuthStore } from '../auth-store.js';
import {
  isValidDisplayName,
  normalizeUsername,
  validateAccount,
} from '../../shared/accounts.js';
import {
  clone,
  key,
  requireId,
  requireTimestamp,
  toPublicUser,
  type Context,
  type SeedUser,
} from './state.js';

function toOwnProfile(user: SeedUser) {
  return {
    ...toPublicUser(user),
    ...(user.email ? { email: user.email } : {}),
  };
}

export function createAuthStore(ctx: Context): AuthStore {
  return {
    async createStudent(input) {
      const account = { ...input, username: normalizeUsername(input.username) };
      validateAccount(account);
      if (ctx.state.userIdsByUsername.has(account.username))
        return { kind: 'username-conflict' };
      const id = ctx.newId();
      if (ctx.state.users.has(id))
        throw new Error('Duplicate generated user ID');
      const user = { ...account, id, role: 'student' as const };
      ctx.state.users.set(id, user);
      ctx.state.userIdsByUsername.set(account.username, id);
      return { kind: 'created', user: toPublicUser(user) };
    },
    async findUserByUsername(username) {
      const userId = ctx.state.userIdsByUsername.get(
        normalizeUsername(username),
      );
      const user =
        userId === undefined ? undefined : ctx.state.users.get(userId);
      if (!user) return undefined;
      return { user: toPublicUser(user), passwordHash: user.passwordHash };
    },

    async getUser(userId) {
      const user = ctx.state.users.get(userId);
      return user ? toPublicUser(user) : undefined;
    },

    async getOwnProfile(userId) {
      const user = ctx.state.users.get(userId);
      return user && toOwnProfile(user);
    },

    async updateOwnProfile(userId, { displayName, email }) {
      if (displayName !== undefined && !isValidDisplayName(displayName))
        throw new TypeError('Invalid display name');
      const user = ctx.state.users.get(userId);
      if (!user || user.role === 'admin') return undefined;
      if (displayName !== undefined) user.displayName = displayName;
      if (email !== undefined) user.email = email;
      return toOwnProfile(user);
    },

    async changeOwnPassword({
      userId,
      tokenHash,
      expectedPasswordHash,
      passwordHash,
    }) {
      const user = ctx.state.users.get(userId);
      const session = ctx.state.sessions.get(tokenHash);
      if (
        !user ||
        user.role === 'admin' ||
        user.passwordHash !== expectedPasswordHash ||
        session?.userId !== userId ||
        Date.parse(session.expiresAt) <= ctx.nowMs()
      )
        return false;
      user.passwordHash = passwordHash;
      for (const [hash, entry] of ctx.state.sessions)
        if (entry.userId === userId) ctx.state.sessions.delete(hash);
      return true;
    },

    async createSession({
      tokenHash,
      userId,
      expiresAt,
      expectedPasswordHash,
    }) {
      if (typeof tokenHash !== 'string' || tokenHash.length === 0)
        throw new TypeError('tokenHash must be a nonempty string');
      requireId(userId, 'userId');
      requireTimestamp(expiresAt, 'expiresAt');
      const user = ctx.state.users.get(userId);
      if (!user) throw new TypeError('Unknown user');
      if (
        expectedPasswordHash !== undefined &&
        user.passwordHash !== expectedPasswordHash
      )
        return false;
      ctx.state.sessions.set(tokenHash, { userId, expiresAt });
      return true;
    },

    async getSessionUser(tokenHash) {
      const session = ctx.state.sessions.get(tokenHash);
      if (!session) return undefined;
      if (Date.parse(session.expiresAt) <= ctx.nowMs()) {
        ctx.state.sessions.delete(tokenHash);
        return undefined;
      }
      const user = ctx.state.users.get(session.userId);
      return user ? toPublicUser(user) : undefined;
    },

    async deleteSession(tokenHash) {
      ctx.state.sessions.delete(tokenHash);
    },

    async getMembership(userId, classId) {
      const membership = ctx.state.memberships.get(key(userId, classId));
      return membership ? clone(membership) : undefined;
    },

    async listMemberships(userId) {
      return [...ctx.state.memberships.values()]
        .filter((membership) => membership.userId === userId)
        .map(clone);
    },
  };
}
