export type Role = 'admin' | 'TA' | 'student';

export interface User {
  id: string;
  username: string;
  displayName: string;
  role: Role;
}

export interface ClassRoom {
  id: string;
  name: string;
}

// Invite codes use 8 characters without 0, O, 1, I and L (classes.md).
export const INVITE_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITE_CODE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/;

// Admin and TA view of a class. The API removes inviteCode and the counts
// before answering a student (classes.md section 3).
export interface ClassDetails extends ClassRoom {
  inviteCode: string;
  taCount: number;
  studentCount: number;
  createdAt: string;
  tas: Pick<User, 'id' | 'displayName'>[];
}

// A TA may belong to many classes; a student may study in many classes (FAQ-01).
export interface ClassMembership {
  classId: string;
  userId: string;
  role: 'TA' | 'student';
}
