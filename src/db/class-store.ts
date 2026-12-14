import type { ClassDetails, User } from '../shared/domain/index.js';

export type AccountRole = 'TA' | 'student';

export type UserContact = {
  email: string | null;
  studentNumber: string | null;
};
export type UserProfile = User & UserContact;
export type AdminUser = User & { studentNumber?: string };
export type UpdateUserContactResult =
  | { kind: 'updated'; user: UserProfile }
  | { kind: 'not-found' | 'student-only' | 'student-number-conflict' };

export type AssignTaResult =
  | { kind: 'assigned' | 'already-assigned' }
  | { kind: 'class-not-found' | 'user-not-found' | 'not-a-ta' };

export type RemoveStudentResult = {
  kind: 'removed' | 'not-a-member' | 'has-submissions';
};

export type JoinClassResult =
  | { kind: 'joined' | 'already-member'; class: ClassDetails }
  | { kind: 'invite-code-invalid' };

// Used by PA05-T02 (classes.md). The store never decides access; the API
// checks role and membership first. Classes are listed oldest first.
export interface ClassStore {
  // Admin creates TA and student accounts; admins come from the seed only,
  // so role 'admin' throws TypeError.
  createAccount(input: {
    username: string;
    displayName: string;
    passwordHash: string;
    role: AccountRole;
  }): Promise<{ kind: 'created'; user: User } | { kind: 'username-conflict' }>;
  // Replaces the hash and ends every session of the user in one step.
  // Admin accounts come from the seed and are never reset here.
  resetPassword(
    userId: string,
    passwordHash: string,
  ): Promise<{ kind: 'reset' | 'not-found' | 'is-admin' }>;
  // Ordered by username; every role when role is omitted.
  listUsers(role?: AccountRole): Promise<AdminUser[]>;
  getUserProfile(userId: string): Promise<UserProfile | undefined>;
  updateUserContact(
    userId: string,
    change: Partial<UserContact>,
  ): Promise<UpdateUserContactResult>;
  // Name is trimmed and must be 1-100 characters; a new invite code is generated.
  createClass(input: { name: string }): Promise<ClassDetails>;
  // undefined when the class does not exist; code, members and labs stay.
  renameClass(classId: string, name: string): Promise<ClassDetails | undefined>;
  listClasses(): Promise<ClassDetails[]>;
  listClassesForUser(userId: string): Promise<ClassDetails[]>;
  getClass(classId: string): Promise<ClassDetails | undefined>;
  assignTa(classId: string, userId: string): Promise<AssignTaResult>;
  // Removes only a TA membership; nothing to remove is not an error.
  removeTa(classId: string, userId: string): Promise<void>;
  // undefined when the class does not exist.
  listClassTas(classId: string): Promise<User[] | undefined>;
  // undefined when the class does not exist.
  listClassStudents(classId: string): Promise<User[] | undefined>;
  // Removes only a student membership, and only before the student's first
  // submission to a lab of the class (classes.md section 6).
  removeStudent(classId: string, userId: string): Promise<RemoveStudentResult>;
  // undefined when the class does not exist. Members stay.
  rotateInviteCode(classId: string): Promise<ClassDetails | undefined>;
  // inviteCode is compared after trimming and upper-casing. Only students.
  joinClass(studentId: string, inviteCode: string): Promise<JoinClassResult>;
}

export function normalizeInviteCode(value: string): string {
  return value.trim().toUpperCase();
}

export function normalizeClassName(value: unknown): string {
  if (typeof value !== 'string') throw new TypeError('name must be a string');
  const name = value.trim();
  const length = [...name].length;
  if (length < 1 || length > 100)
    throw new TypeError('name must be 1-100 characters after trimming');
  return name;
}
