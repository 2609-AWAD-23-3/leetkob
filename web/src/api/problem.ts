import type { AppealStatus } from './contracts';

export type FieldProblem = {
  detail: string;
  pointer?: string;
  parameter?: string;
};

export class Problem extends Error {
  readonly slug: string;

  constructor(
    readonly type: string,
    readonly title: string,
    readonly status: number,
    readonly detail = '',
    readonly errors: readonly FieldProblem[] = [],
    readonly extensions: {
      pendingCount?: number;
      deadline?: string;
      appealDeadline?: string;
      appealId?: string;
      appealStatus?: AppealStatus;
      retryAfter?: string;
    } = {},
  ) {
    super(title);
    this.name = 'Problem';
    this.slug = type.split(/[/#]/).filter(Boolean).at(-1) ?? 'internal';
  }
}

export function localProblem(
  slug: string,
  title: string,
  status: number,
): Problem {
  return new Problem(`https://leetkob.example/problems/${slug}`, title, status);
}

export function asProblem(error: unknown): Problem {
  return error instanceof Problem
    ? error
    : localProblem('internal', 'Máy chủ đang gặp lỗi', 500);
}
