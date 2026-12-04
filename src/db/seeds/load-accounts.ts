import type { Pool } from 'pg';
import { validateAccount } from '../../shared/accounts.js';
import type { Role } from '../../shared/domain/index.js';
import { passwords } from '../../shared/passwords.js';
import { NORMALIZED_USERNAME_SQL } from '../postgres/account-sql.js';
import { transaction } from '../postgres/client.js';
import { readDeployPassword } from './deploy-accounts.js';

// PA05 load test (T08): 80 students and one TA in a class of their own, so
// the load never touches the grading accounts of deploy-accounts.ts. Every
// account shares DEPLOY_LOAD_PASSWORD, which lives only in the server
// environment and ACCESS.md, never in Git.

export const LOAD_STUDENT_COUNT = 80;
export const LOAD_PASSWORD_ENV = 'DEPLOY_LOAD_PASSWORD';
export const LOAD_CLASS = { id: 'pa5-load-class', name: 'PA05 Load Test' };

export interface LoadAccount {
  id: string;
  username: string;
  displayName: string;
  role: Role;
}

/** The fixed list of load-test accounts: one TA, then the 80 students. */
export function loadTestAccounts(): LoadAccount[] {
  const students = Array.from({ length: LOAD_STUDENT_COUNT }, (_, index) => {
    const n = String(index + 1).padStart(2, '0');
    return {
      id: `pa5-load-${n}`,
      username: `pa5.load${n}`,
      displayName: `Load Student ${n}`,
      role: 'student' as const,
    };
  });
  const accounts: LoadAccount[] = [
    {
      id: 'pa5-load-ta',
      username: 'pa5.load.ta',
      displayName: 'Load Test TA',
      role: 'TA',
    },
    ...students,
  ];
  for (const account of accounts)
    validateAccount({ ...account, passwordHash: 'validated-before-hashing' });
  return accounts;
}

export function loadLoadSeedPassword(
  env: NodeJS.ProcessEnv = process.env,
): string {
  return readDeployPassword(env, LOAD_PASSWORD_ENV);
}

/**
 * Creates the load-test class and accounts. Safe to run again: existing rows
 * are kept, and a changed password replaces the hash and ends old sessions
 * only with resetPasswords. Any conflict rolls the whole seed back.
 */
export async function seedLoadAccounts(
  pool: Pool,
  password: string,
  options: { resetPasswords?: boolean } = {},
): Promise<{ added: number; skipped: number; updated: number }> {
  const accounts = loadTestAccounts();
  // One hash for all accounts: they share the password, and scrypt is slow.
  const hash = await passwords.hash(password);
  return transaction(pool, async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(1279608148, 5)');
    await db.query(
      'LOCK TABLE users, classes, class_memberships IN SHARE ROW EXCLUSIVE MODE',
    );
    let added = 0;
    let skipped = 0;
    let updated = 0;
    // Accounts seeded together share one stored hash: verify each distinct
    // hash once, whether it matches the new password or not.
    const verified = new Map<string, boolean>();
    for (const user of accounts) {
      const { rows } = await db.query(
        'SELECT id, username, role, password_hash FROM users WHERE id = $1 OR ' +
          NORMALIZED_USERNAME_SQL +
          ' = $2',
        [user.id, user.username],
      );
      if (rows.length) {
        if (
          rows.length !== 1 ||
          rows[0].id !== user.id ||
          rows[0].username !== user.username ||
          rows[0].role !== user.role
        ) {
          throw new Error(
            'Load seed account conflicts with existing ID, username or role; rolled back',
          );
        }
        const stored = rows[0].password_hash as string;
        let current = true;
        if (options.resetPasswords) {
          const known = verified.get(stored);
          current = known ?? (await passwords.verify(password, stored));
          verified.set(stored, current);
        }
        if (current) {
          skipped++;
          continue;
        }
        await db.query('UPDATE users SET password_hash=$1 WHERE id=$2', [
          hash,
          user.id,
        ]);
        await db.query('DELETE FROM sessions WHERE user_id=$1', [user.id]);
        updated++;
        continue;
      }
      await db.query(
        'INSERT INTO users (id, username, display_name, role, password_hash) VALUES ($1,$2,$3,$4,$5)',
        [user.id, user.username, user.displayName, user.role, hash],
      );
      added++;
    }
    const existing = await db.query('SELECT name FROM classes WHERE id = $1', [
      LOAD_CLASS.id,
    ]);
    if (existing.rows.length && existing.rows[0].name !== LOAD_CLASS.name) {
      throw new Error('Load seed class conflicts with existing data');
    }
    // The invite code comes from the column default and is kept on re-runs.
    await db.query(
      'INSERT INTO classes (id, name) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING',
      [LOAD_CLASS.id, LOAD_CLASS.name],
    );
    for (const user of accounts) {
      const member = await db.query(
        'SELECT role FROM class_memberships WHERE user_id=$1 AND class_id=$2',
        [user.id, LOAD_CLASS.id],
      );
      if (member.rows.length && member.rows[0].role !== user.role) {
        throw new Error('Load seed membership conflicts with existing data');
      }
      await db.query(
        'INSERT INTO class_memberships (user_id, class_id, role) VALUES ($1,$2,$3) ON CONFLICT (user_id, class_id) DO NOTHING',
        [user.id, LOAD_CLASS.id, user.role],
      );
    }
    return { added, skipped, updated };
  });
}
