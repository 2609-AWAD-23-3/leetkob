import type { Lab, PublishResult, PublishStore } from '../../db/types.js';

export type PrincipalRole = 'admin' | 'TA' | 'student';

export interface Principal {
  readonly id: string;
  readonly role: PrincipalRole;
}

export type UnauthenticatedReason =
  'missing_credentials' | 'malformed_credentials' | 'invalid_credentials';

export type IdentityResolution =
  | { readonly kind: 'authenticated'; readonly principal: Principal }
  | {
      readonly kind: 'unauthenticated';
      readonly reason: UnauthenticatedReason;
    };

export type IncomingHeaders = Readonly<
  Record<string, string | readonly string[] | undefined>
>;

export interface IdentityResolver {
  resolve(headers: IncomingHeaders): IdentityResolution;
}

export interface TokenIdentityResolverOptions {
  readonly tokens?:
    ReadonlyMap<string, Principal> | Readonly<Record<string, Principal>>;
}

export interface TestHeaderIdentityResolverOptions {
  // Explicit test-only opt-in. Must remain false in default server startup.
  readonly allowTestHeader?: boolean;
  readonly fallbackResolver?: IdentityResolver;
}

export type PublishAccessDecision =
  | { readonly kind: 'unauthenticated'; readonly reason: UnauthenticatedReason }
  | { readonly kind: 'forbidden_role'; readonly principal: Principal }
  | { readonly kind: 'lab_not_found'; readonly labId: string }
  | {
      readonly kind: 'forbidden_class';
      readonly principal: Principal & { readonly role: 'TA' };
      readonly labId: string;
    }
  | {
      readonly kind: 'authorized';
      readonly principal: Principal & { readonly role: 'TA' };
      readonly lab: Lab;
    };

export interface AuthorizePublishInput {
  readonly headers: IncomingHeaders;
  readonly labId: string;
  readonly store: Pick<PublishStore, 'getLab' | 'isTaAssignedToClass'>;
  readonly identityResolver: IdentityResolver;
}

type MaybePromise<T> = T | Promise<T>;

// PA03-T09: Publish runs on either the PA02 synchronous PublishStore or the
// async Store (PublicationStore + LabStore), with token or session identity.
export interface PublishIdentityResolver {
  resolve(headers: IncomingHeaders): MaybePromise<IdentityResolution>;
}

export interface PublishRouteStore {
  getLab(labId: string): MaybePromise<Lab | undefined>;
  isTaAssignedToClass(taId: string, classId: string): MaybePromise<boolean>;
  publishLab(input: {
    labId: string;
    publishedBy: string;
  }): MaybePromise<PublishResult>;
}

export interface AuthorizePublishAsyncInput {
  readonly headers: IncomingHeaders;
  readonly labId: string;
  readonly store: Pick<PublishRouteStore, 'getLab' | 'isTaAssignedToClass'>;
  readonly identityResolver: PublishIdentityResolver;
}

export type ProblemSlug =
  | 'unauthenticated'
  | 'forbidden'
  | 'invalid-json'
  | 'validation'
  | 'not-found'
  | 'conflict'
  | 'before-deadline'
  | 'pending-reviews'
  | 'payload-too-large'
  | 'unsupported-media-type'
  | 'unprocessable-content'
  | 'rate-limited'
  | 'not-a-ta'
  | 'invite-code-invalid'
  | 'student-has-submissions'
  | 'appeal-before-publish'
  | 'submission-not-requeueable'
  | 'submission-not-found'
  | 'appeal-already-exists'
  | 'appeal-window-closed'
  | 'deduction-not-found'
  | 'submission-not-counted'
  | 'appeal-already-decided'
  | 'lab-not-published'
  | 'lab-content-published'
  | 'lab-content-has-submissions'
  | 'lab-content-stale'
  | 'lab-content-constraint-locked'
  | 'client-error'
  | 'internal';

export type ValidationIssue =
  | { readonly parameter: string; readonly detail: string }
  | { readonly pointer: string; readonly detail: string };

export interface ProblemDetails {
  readonly type: `https://leetkob.example/problems/${ProblemSlug}`;
  readonly title: string;
  readonly status:
    400 | 401 | 403 | 404 | 405 | 409 | 413 | 415 | 422 | 429 | 500 | 503;
  readonly detail: string;
  readonly errors?: readonly ValidationIssue[];
  readonly deadline?: string;
  readonly pendingCount?: number;
  // marks-appeals.md section 5.
  readonly appealId?: string;
  readonly appealDeadline?: string;
  readonly appealStatus?: string;
}

export type PublishResultProblem = Exclude<
  PublishResult,
  { kind: 'published' } | { kind: 'already_published' }
>;
