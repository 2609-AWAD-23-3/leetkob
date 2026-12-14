import type { ClassMembership, User } from '../shared/domain/index.js';

export interface UserCredentials {
  user: User;
  passwordHash: string;
}

export type OwnProfile = User & { email?: string };
export type OwnProfileChanges = { displayName?: string; email?: string | null };

// Used by PA03-T04 (login, sessions, membership checks).
// The store never decides access; the API checks role and membership first.
export interface AuthStore {
  createStudent(input: {
    username: string;
    displayName: string;
    passwordHash: string;
  }): Promise<{ kind: 'created'; user: User } | { kind: 'username-conflict' }>;
  findUserByUsername(username: string): Promise<UserCredentials | undefined>;
  getUser(userId: string): Promise<User | undefined>;
  getOwnProfile(userId: string): Promise<OwnProfile | undefined>;
  updateOwnProfile(
    userId: string,
    changes: OwnProfileChanges,
  ): Promise<OwnProfile | undefined>;
  changeOwnPassword(input: {
    userId: string;
    tokenHash: string;
    expectedPasswordHash: string;
    passwordHash: string;
  }): Promise<boolean>;
  // tokenHash is a hash of the random token; the raw token is never stored.
  createSession(input: {
    tokenHash: string;
    userId: string;
    expiresAt: string;
    expectedPasswordHash?: string;
  }): Promise<boolean>;
  // undefined when the session is unknown or expired.
  getSessionUser(tokenHash: string): Promise<User | undefined>;
  deleteSession(tokenHash: string): Promise<void>;
  getMembership(
    userId: string,
    classId: string,
  ): Promise<ClassMembership | undefined>;
  listMemberships(userId: string): Promise<ClassMembership[]>;
}
