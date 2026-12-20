import type { Migration } from './types.js';

export const migration0013: Migration = {
  id: '0013_user_contact_details',
  sql: `
ALTER TABLE users
  ADD COLUMN email text CHECK (char_length(email) BETWEEN 1 AND 254),
  ADD COLUMN student_number text CHECK (
    student_number IS NULL OR (
      role = 'student' AND student_number ~ '^[A-Z0-9][A-Z0-9-]{0,31}$'
    )
  );
CREATE UNIQUE INDEX users_student_number_key
  ON users (student_number) WHERE student_number IS NOT NULL;
`,
};
