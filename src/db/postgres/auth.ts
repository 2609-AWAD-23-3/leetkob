import type { ClassMembership, User } from '../../shared/domain/index.js';
import type { AuthStore } from '../auth-store.js';
import {
  isValidDisplayName,
  normalizeUsername,
  validateAccount,
} from '../../shared/accounts.js';
import { requireId, requireTimestamp } from '../validation.js';
import { transaction, type PostgresContext } from './client.js';
import { NORMALIZED_USERNAME_SQL } from './account-sql.js';

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  role: User['role'];
  password_hash: string;
  email?: string | null;
}

function toOwnProfile(row: UserRow) {
  return { ...toUser(row), ...(row.email ? { email: row.email } : {}) };
}

function toUser(row: UserRow): User {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
  };
}

function toMembership(row: {
  user_id: string;
  class_id: string;
  role: ClassMembership['role'];
}): ClassMembership {
  return { userId: row.user_id, classId: row.class_id, role: row.role };
}

export function createAuthStore(ctx: PostgresContext): AuthStore {
  const { pool } = ctx;
  return {
    async createStudent(input) {
      const account = { ...input, username: normalizeUsername(input.username) };
      validateAccount(account);
      await ctx.ready;
      const { rows } = await pool.query<UserRow>(
        `INSERT INTO users (id, username, display_name, role, password_hash)
         VALUES ($1, $2, $3, 'student', $4)
         ON CONFLICT (${NORMALIZED_USERNAME_SQL}) DO NOTHING RETURNING *`,
        [
          ctx.newId(),
          account.username,
          account.displayName,
          account.passwordHash,
        ],
      );
      return rows[0]
        ? { kind: 'created', user: toUser(rows[0]) }
        : { kind: 'username-conflict' };
    },
    async findUserByUsername(username) {
      await ctx.ready;
      const { rows } = await pool.query<UserRow>(
        `SELECT * FROM users WHERE ${NORMALIZED_USERNAME_SQL} = $1`,
        [normalizeUsername(username)],
      );
      const row = rows[0];
      return row
        ? { user: toUser(row), passwordHash: row.password_hash }
        : undefined;
    },

    async getUser(userId) {
      await ctx.ready;
      const { rows } = await pool.query<UserRow>(
        'SELECT * FROM users WHERE id = $1',
        [userId],
      );
      return rows[0] ? toUser(rows[0]) : undefined;
    },

    async getOwnProfile(userId) {
      await ctx.ready;
      const { rows } = await pool.query<UserRow>(
        'SELECT id, username, display_name, role, email FROM users WHERE id = $1',
        [userId],
      );
      return rows[0] && toOwnProfile(rows[0]);
    },

    async updateOwnProfile(userId, { displayName, email }) {
      if (displayName !== undefined && !isValidDisplayName(displayName))
        throw new TypeError('Invalid display name');
      await ctx.ready;
      const { rows } = await pool.query<UserRow>(
        `UPDATE users SET display_name = COALESCE($2::text, display_name),
           email = CASE WHEN $3::boolean THEN $4::text ELSE email END
         WHERE id = $1 AND role IN ('TA', 'student')
         RETURNING id, username, display_name, role, email`,
        [userId, displayName ?? null, email !== undefined, email ?? null],
      );
      return rows[0] && toOwnProfile(rows[0]);
    },

    async changeOwnPassword({
      userId,
      tokenHash,
      expectedPasswordHash,
      passwordHash,
    }) {
      await ctx.ready;
      return transaction(pool, async (client) => {
        const locked = await client.query(
          `SELECT id FROM users WHERE id = $1 AND password_hash = $2
           AND role IN ('TA', 'student') FOR UPDATE`,
          [userId, expectedPasswordHash],
        );
        if (!locked.rowCount) return false;
        const session = await client.query(
          'SELECT 1 FROM sessions WHERE token_hash = $1 AND user_id = $2 AND expires_at > $3 FOR UPDATE',
          [tokenHash, userId, ctx.now()],
        );
        if (!session.rowCount) return false;
        await client.query(
          'UPDATE users SET password_hash = $2 WHERE id = $1',
          [userId, passwordHash],
        );
        await client.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
        return true;
      });
    },

    async createSession({
      tokenHash,
      userId,
      expiresAt,
      expectedPasswordHash,
    }) {
      await ctx.ready;
      if (typeof tokenHash !== 'string' || tokenHash.length === 0)
        throw new TypeError('tokenHash must be a nonempty string');
      requireId(userId, 'userId');
      requireTimestamp(expiresAt, 'expiresAt');
      return transaction(pool, async (client) => {
        const { rows } = await client.query<{ password_hash: string }>(
          'SELECT password_hash FROM users WHERE id = $1 FOR SHARE',
          [userId],
        );
        if (!rows[0]) throw new TypeError('Unknown user');
        if (
          expectedPasswordHash !== undefined &&
          rows[0].password_hash !== expectedPasswordHash
        )
          return false;
        await client.query(
          `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)
         ON CONFLICT (token_hash) DO UPDATE SET user_id = $2, expires_at = $3`,
          [tokenHash, userId, expiresAt],
        );
        return true;
      });
    },

    async getSessionUser(tokenHash) {
      await ctx.ready;
      const { rows } = await pool.query<UserRow & { expires_at: Date }>(
        `SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = $1`,
        [tokenHash],
      );
      const row = rows[0];
      if (!row) return undefined;
      if (row.expires_at.getTime() <= ctx.nowMs()) {
        await pool.query('DELETE FROM sessions WHERE token_hash = $1', [
          tokenHash,
        ]);
        return undefined;
      }
      return toUser(row);
    },

    async deleteSession(tokenHash) {
      await ctx.ready;
      await pool.query('DELETE FROM sessions WHERE token_hash = $1', [
        tokenHash,
      ]);
    },

    async getMembership(userId, classId) {
      await ctx.ready;
      const { rows } = await pool.query(
        'SELECT * FROM class_memberships WHERE user_id = $1 AND class_id = $2',
        [userId, classId],
      );
      return rows[0] ? toMembership(rows[0]) : undefined;
    },

    async listMemberships(userId) {
      await ctx.ready;
      const { rows } = await pool.query(
        'SELECT * FROM class_memberships WHERE user_id = $1 ORDER BY seq',
        [userId],
      );
      return rows.map(toMembership);
    },
  };
}
