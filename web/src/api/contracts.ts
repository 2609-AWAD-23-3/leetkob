export type Role = 'student' | 'TA' | 'admin';
export type User = {
  id: string;
  username: string;
  displayName: string;
  role: Role;
};
export type Membership = {
  userId: string;
  classId: string;
  role: 'student' | 'TA';
};
export type Me = { user: User; memberships: Membership[] };
export type Login = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: string;
  user: User;
};

export type Version = {
  commit: string;
  shortCommit: string;
  tag: string | null;
  builtAt: string;
};
export type ClassName = { id: string; name: string };
export type Phase = 'draft' | 'open' | 'closed';
export type LabSummary = {
  id: string;
  classId: string;
  title: string;
  opensAt: string;
  deadline: string;
  phase: Phase;
  createdAt: string;
};
export type Lab = Omit<LabSummary, 'createdAt'> & {
  statement: string;
  limits: { cpuTimeMs: number; memoryMb: number };
  constraints: { id: string; text: string; deduction: number }[];
};
