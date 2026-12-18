import {
  LOAD_STUDENT_COUNT,
  loadLoadSeedPassword,
  seedLoadAccounts,
} from '../dist/db/seeds/load-accounts.js';
import { createPool, migrate } from '../dist/db/postgres/client.js';
import { loadDatabaseUrl } from '../dist/shared/config.js';

// PA05-T14: seeds the load-test class, its TA and 80 students (T08).
const confirmed =
  process.argv.includes('--confirm-load-seed') ||
  process.env.CONFIRM_LOAD_SEED === '1';

try {
  if (!confirmed) {
    throw new Error(
      `Pass --confirm-load-seed or set CONFIRM_LOAD_SEED=1 to seed the load-test TA and ${LOAD_STUDENT_COUNT} students.`,
    );
  }
  const password = loadLoadSeedPassword(process.env);
  const pool = createPool(loadDatabaseUrl());
  try {
    await migrate(pool);
    const result = await seedLoadAccounts(pool, password, {
      resetPasswords: true,
    });
    console.log(
      `Load-test accounts: ${result.added} added, ${result.updated} passwords updated, ${result.skipped} unchanged.`,
    );
  } finally {
    await pool.end();
  }
} catch (error) {
  console.error(
    error instanceof Error
      ? error.message
      : 'Load-test seed failed. Database changes were rolled back.',
  );
  process.exitCode = 1;
}
