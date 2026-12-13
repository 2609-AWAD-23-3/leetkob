import type { ClassDetails, User } from '../../shared/domain/index.js';
import { normalizeUsername, validateAccount } from '../../shared/accounts.js';
import {
  normalizeClassName,
  normalizeInviteCode,
  type ClassStore,
} from '../class-store.js';
import { requireId } from '../validation.js';
import { transaction, type PostgresContext, type Queryable } from './client.js';
import { NORMALIZED_USERNAME_SQL } from './account-sql.js';

interface ClassRow {
  id: string;
  name: string;
  invite_code: string;
  created_at: Date;
  tas: ClassDetails['tas'];
  student_count: number;
}

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  role: User['role'];
}

interface UserProfileRow extends UserRow {
  email: string | null;
  student_number: string | null;
}

// One query shape for every class read, so counts never drift between endpoints.
const CLASS_SELECT = `
  SELECT c.id, c.name, c.invite_code, c.created_at,
    (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', u.id, 'displayName', u.display_name)
      ORDER BY u.id COLLATE "C"), '[]'::jsonb)
      FROM class_memberships m JOIN users u ON u.id = m.user_id
      WHERE m.class_id = c.id AND m.role = 'TA') AS tas,
    (SELECT count(*)::int FROM class_memberships m
      WHERE m.class_id = c.id AND m.role = 'student') AS student_count
  FROM classes c`;
const CLASS_ORDER = 'ORDER BY c.created_at, c.id';
const USER_COLUMNS = 'u.id, u.username, u.display_name, u.role';
const USER_ORDER = 'ORDER BY u.username COLLATE "C"';

function toClass(row: ClassRow): ClassDetails {
  return {
    id: row.id,
    name: row.name,
    inviteCode: row.invite_code,
    taCount: row.tas.length,
    tas: row.tas,
    studentCount: row.student_count,
    createdAt: row.created_at.toISOString(),
  };
}

function toUser(row: UserRow): User {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
  };
}

function toUserProfile(row: UserProfileRow) {
  return {
    ...toUser(row),
    email: row.email,
    studentNumber: row.student_number,
  };
}

function isInviteCodeCollision(error: unknown): boolean {
  const { code, constraint } = (error ?? {}) as {
    code?: string;
    constraint?: string;
  };
  return code === '23505' && constraint === 'classes_invite_code_key';
}

// The database generates codes; on the rare duplicate, try a new one.
async function withFreshCode<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (!isInviteCodeCollision(error) || attempt >= 5) throw error;
    }
  }
}

async function readClass(
  db: Queryable,
  classId: string,
): Promise<ClassDetails | undefined> {
  const { rows } = await db.query<ClassRow>(`${CLASS_SELECT} WHERE c.id = $1`, [
    classId,
  ]);
  return rows[0] ? toClass(rows[0]) : undefined;
}

export function createClassStore(ctx: PostgresContext): ClassStore {
  const { pool } = ctx;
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
      await ctx.ready;
      const { rows } = await pool.query<UserRow>(
        `INSERT INTO users (id, username, display_name, role, password_hash)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (${NORMALIZED_USERNAME_SQL}) DO NOTHING
         RETURNING id, username, display_name, role`,
        [
          ctx.newId(),
          account.username,
          account.displayName,
          input.role,
          account.passwordHash,
        ],
      );
      return rows[0]
        ? { kind: 'created', user: toUser(rows[0]) }
        : { kind: 'username-conflict' };
    },

    async resetPassword(userId, passwordHash) {
      if (typeof passwordHash !== 'string' || passwordHash.length === 0)
        throw new TypeError('Missing password hash');
      await ctx.ready;
      return transaction(pool, async (client) => {
        const found = await client.query<{ role: User['role'] }>(
          'SELECT role FROM users WHERE id = $1 FOR UPDATE',
          [userId],
        );
        const role = found.rows[0]?.role;
        if (!role) return { kind: 'not-found' } as const;
        if (role === 'admin') return { kind: 'is-admin' } as const;
        await client.query(
          'UPDATE users SET password_hash = $2 WHERE id = $1',
          [userId, passwordHash],
        );
        await client.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
        return { kind: 'reset' } as const;
      });
    },

    async listUsers(role) {
      await ctx.ready;
      const { rows } = await pool.query<
        UserRow & Pick<UserProfileRow, 'student_number'>
      >(
        `SELECT ${USER_COLUMNS}, u.student_number FROM users u
         WHERE $1::text IS NULL OR u.role = $1 ${USER_ORDER}`,
        [role ?? null],
      );
      return rows.map((row) => ({
        ...toUser(row),
        ...(row.student_number ? { studentNumber: row.student_number } : {}),
      }));
    },

    async getUserProfile(userId) {
      await ctx.ready;
      const { rows } = await pool.query<UserProfileRow>(
        `SELECT ${USER_COLUMNS}, u.email, u.student_number FROM users u WHERE u.id = $1`,
        [userId],
      );
      return rows[0] && toUserProfile(rows[0]);
    },

    async updateUserContact(userId, { email, studentNumber }) {
      await ctx.ready;
      try {
        const { rows } = await pool.query<UserProfileRow>(
          `UPDATE users u SET
             email = CASE WHEN $2::boolean THEN $3::text ELSE u.email END,
             student_number = CASE WHEN $4::boolean THEN $5::text ELSE u.student_number END
           WHERE u.id = $1 AND ($5::text IS NULL OR u.role = 'student')
           RETURNING ${USER_COLUMNS}, u.email, u.student_number`,
          [
            userId,
            email !== undefined,
            email ?? null,
            studentNumber !== undefined,
            studentNumber ?? null,
          ],
        );
        if (rows[0]) return { kind: 'updated', user: toUserProfile(rows[0]) };
        const exists = await pool.query('SELECT 1 FROM users WHERE id = $1', [
          userId,
        ]);
        return { kind: exists.rowCount ? 'student-only' : 'not-found' };
      } catch (error) {
        const { code, constraint } = (error ?? {}) as {
          code?: string;
          constraint?: string;
        };
        if (code === '23505' && constraint === 'users_student_number_key')
          return { kind: 'student-number-conflict' };
        throw error;
      }
    },

    async createClass(input) {
      const name = normalizeClassName(input.name);
      const id = ctx.newId();
      requireId(id, 'class.id');
      await ctx.ready;
      await withFreshCode(() =>
        pool.query(
          'INSERT INTO classes (id, name, created_at) VALUES ($1, $2, $3)',
          [id, name, ctx.now()],
        ),
      );
      const created = await readClass(pool, id);
      if (!created) throw new Error('Created class is missing');
      return created;
    },

    async renameClass(classId, name) {
      const normalized = normalizeClassName(name);
      await ctx.ready;
      const updated = await pool.query(
        'UPDATE classes SET name = $2 WHERE id = $1',
        [classId, normalized],
      );
      return updated.rowCount ? readClass(pool, classId) : undefined;
    },

    async listClasses() {
      await ctx.ready;
      const { rows } = await pool.query<ClassRow>(
        `${CLASS_SELECT} ${CLASS_ORDER}`,
      );
      return rows.map(toClass);
    },

    async listClassesForUser(userId) {
      await ctx.ready;
      const { rows } = await pool.query<ClassRow>(
        `${CLASS_SELECT}
         WHERE EXISTS (SELECT 1 FROM class_memberships m
                       WHERE m.class_id = c.id AND m.user_id = $1)
         ${CLASS_ORDER}`,
        [userId],
      );
      return rows.map(toClass);
    },

    async getClass(classId) {
      await ctx.ready;
      return readClass(pool, classId);
    },

    async assignTa(classId, userId) {
      await ctx.ready;
      return transaction(pool, async (client) => {
        // Lock the class so a concurrent assign sees the same answer.
        const found = await client.query(
          'SELECT 1 FROM classes WHERE id = $1 FOR SHARE',
          [classId],
        );
        if (!found.rowCount) return { kind: 'class-not-found' } as const;
        const user = await client.query<{ role: User['role'] }>(
          'SELECT role FROM users WHERE id = $1',
          [userId],
        );
        if (!user.rows[0]) return { kind: 'user-not-found' } as const;
        if (user.rows[0].role !== 'TA') return { kind: 'not-a-ta' } as const;
        const inserted = await client.query(
          `INSERT INTO class_memberships (user_id, class_id, role)
           VALUES ($1, $2, 'TA') ON CONFLICT (user_id, class_id) DO NOTHING`,
          [userId, classId],
        );
        return inserted.rowCount
          ? ({ kind: 'assigned' } as const)
          : ({ kind: 'already-assigned' } as const);
      });
    },

    async removeTa(classId, userId) {
      await ctx.ready;
      await pool.query(
        `DELETE FROM class_memberships
         WHERE class_id = $1 AND user_id = $2 AND role = 'TA'`,
        [classId, userId],
      );
    },

    async listClassTas(classId) {
      await ctx.ready;
      const found = await pool.query('SELECT 1 FROM classes WHERE id = $1', [
        classId,
      ]);
      if (!found.rowCount) return undefined;
      const { rows } = await pool.query<UserRow>(
        `SELECT ${USER_COLUMNS} FROM class_memberships m
         JOIN users u ON u.id = m.user_id
         WHERE m.class_id = $1 AND m.role = 'TA' ${USER_ORDER}`,
        [classId],
      );
      return rows.map(toUser);
    },

    async listClassStudents(classId) {
      await ctx.ready;
      const found = await pool.query('SELECT 1 FROM classes WHERE id = $1', [
        classId,
      ]);
      if (!found.rowCount) return undefined;
      const { rows } = await pool.query<UserRow>(
        `SELECT ${USER_COLUMNS} FROM class_memberships m
         JOIN users u ON u.id = m.user_id
         WHERE m.class_id = $1 AND m.role = 'student' ${USER_ORDER}`,
        [classId],
      );
      return rows.map(toUser);
    },

    async removeStudent(classId, userId) {
      await ctx.ready;
      return transaction(pool, async (client) => {
        // Lock the membership row, then check submissions, in one transaction.
        const member = await client.query(
          `SELECT 1 FROM class_memberships
           WHERE class_id = $1 AND user_id = $2 AND role = 'student'
           FOR UPDATE`,
          [classId, userId],
        );
        if (!member.rowCount) return { kind: 'not-a-member' } as const;
        const submitted = await client.query(
          `SELECT 1 FROM submissions s JOIN labs l ON l.id = s.lab_id
           WHERE l.class_id = $1 AND s.student_id = $2 LIMIT 1`,
          [classId, userId],
        );
        if (submitted.rowCount) return { kind: 'has-submissions' } as const;
        await client.query(
          `DELETE FROM class_memberships
           WHERE class_id = $1 AND user_id = $2 AND role = 'student'`,
          [classId, userId],
        );
        return { kind: 'removed' } as const;
      });
    },

    async rotateInviteCode(classId) {
      await ctx.ready;
      const updated = await withFreshCode(() =>
        pool.query(
          'UPDATE classes SET invite_code = leetkob_new_invite_code() WHERE id = $1',
          [classId],
        ),
      );
      return updated.rowCount ? readClass(pool, classId) : undefined;
    },

    async joinClass(studentId, inviteCode) {
      const code = normalizeInviteCode(inviteCode);
      await ctx.ready;
      return transaction(pool, async (client) => {
        const student = await client.query<{ role: User['role'] }>(
          'SELECT role FROM users WHERE id = $1',
          [studentId],
        );
        if (student.rows[0]?.role !== 'student')
          throw new TypeError('Only students join classes');
        const found = await client.query<{ id: string }>(
          'SELECT id FROM classes WHERE invite_code = $1 FOR SHARE',
          [code],
        );
        const classId = found.rows[0]?.id;
        if (!classId) return { kind: 'invite-code-invalid' } as const;
        const inserted = await client.query(
          `INSERT INTO class_memberships (user_id, class_id, role)
           VALUES ($1, $2, 'student') ON CONFLICT (user_id, class_id) DO NOTHING`,
          [studentId, classId],
        );
        const joined = await readClass(client, classId);
        return {
          kind: inserted.rowCount ? 'joined' : 'already-member',
          class: joined!,
        } as const;
      });
    },
  };
}
