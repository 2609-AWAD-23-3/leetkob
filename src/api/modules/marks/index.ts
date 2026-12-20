import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import type { AuthStore } from '../../../db/auth-store.js';
import type { LabStore } from '../../../db/lab-store.js';
import {
  appealDeadline,
  isValidReason,
  isValidScore,
  type AppealPlace,
  type AppealStatus,
  type MarkStore,
  type SubmissionPlace,
} from '../../../db/mark-store.js';
import type { PublicationStore } from '../../../db/publication-store.js';
import { isValidId } from '../../../db/validation.js';
import { labPhase, type Lab, type User } from '../../../shared/domain/index.js';
import { registerApiErrorHandling } from '../../auth/http-errors.js';
import {
  createValidationProblem,
  ProblemError,
} from '../../auth/problem-details.js';
import { createSessionIdentityResolver } from '../../auth/session.js';
import type {
  ProblemDetails,
  ProblemSlug,
  ValidationIssue,
} from '../../auth/types.js';
import { renderLabMarksCsv, renderLabMarksXlsx } from './export.js';

// PA05-T03: published marks, mark adjustments and appeals
// (docs/contract/marks-appeals.md). FAQ-08, FAQ-11 to FAQ-14.
export interface MarksOptions {
  store: AuthStore & LabStore & PublicationStore & MarkStore;
  clock?: () => Date;
}

type Extra = Pick<
  ProblemDetails,
  'appealId' | 'appealDeadline' | 'appealStatus'
>;

function fail(
  status: ProblemDetails['status'],
  slug: ProblemSlug,
  detail: string,
  extra: Extra = {},
): never {
  throw new ProblemError({
    type: `https://leetkob.example/problems/${slug}`,
    title: detail,
    status,
    detail,
    ...extra,
  });
}

function invalid(errors: ValidationIssue[]): never {
  throw new ProblemError(createValidationProblem(errors));
}

function labNotFound(): never {
  return fail(404, 'not-found', 'Lab not found.');
}
function appealNotFound(): never {
  return fail(404, 'not-found', 'Appeal not found.');
}
// A2: the same answer for a missing submission and someone else's (FAQ-01).
function submissionNotFound(): never {
  return fail(404, 'submission-not-found', 'Submission not found.');
}

// Reads a JSON object with exactly the given fields; types are checked by the caller.
function readObject(
  body: unknown,
  fields: readonly string[],
): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    invalid([{ pointer: '', detail: 'A JSON object is required.' }]);
  const value = body as Record<string, unknown>;
  const errors: ValidationIssue[] = [];
  for (const field of Object.keys(value))
    if (!fields.includes(field))
      errors.push({ pointer: `/${field}`, detail: 'Unknown field.' });
  for (const field of fields)
    if (!Object.hasOwn(value, field))
      errors.push({ pointer: `/${field}`, detail: 'Required.' });
  if (errors.length) invalid(errors);
  return value;
}

const REASON_DETAIL =
  '1-2000 characters with at least one non-space character.';

const exportFormats = {
  csv: { contentType: 'text/csv; charset=utf-8', render: renderLabMarksCsv },
  xlsx: {
    contentType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    render: renderLabMarksXlsx,
  },
} as const;

// Which roles may call each route; everything else is 403 before any lookup.
const ROLES: Readonly<Record<string, readonly User['role'][]>> = {
  '/labs/:labId/marks/mine': ['student'],
  '/labs/:labId/marks': ['TA'],
  '/labs/:labId/marks/export.csv': ['TA'],
  '/labs/:labId/marks/export.xlsx': ['TA'],
  '/submissions/:submissionId/mark': ['TA', 'student'],
  '/submissions/:submissionId/mark-adjustments': ['TA'],
  '/submissions/:submissionId/appeals': ['student'],
  '/labs/:labId/appeals': ['TA'],
  '/ta/appeals': ['TA'],
  '/appeals/:appealId': ['TA', 'student'],
  '/appeals/:appealId/decision': ['TA'],
};

function readAppealStatus(query: unknown): AppealStatus | undefined {
  const { status, ...rest } = query as Record<string, unknown>;
  const errors: ValidationIssue[] = Object.keys(rest).map((name) => ({
    parameter: name,
    detail: 'Unknown parameter.',
  }));
  if (
    status !== undefined &&
    status !== 'pending' &&
    status !== 'accepted' &&
    status !== 'rejected'
  )
    errors.push({
      parameter: 'status',
      detail: 'One of pending, accepted, rejected.',
    });
  if (errors.length) invalid(errors);
  return status as AppealStatus | undefined;
}

export function createMarksModule(options: MarksOptions): FastifyPluginAsync {
  return async (scope) => {
    const { store } = options;
    const clock = options.clock ?? (() => new Date());
    const identity = createSessionIdentityResolver(store);
    const principals = new WeakMap<FastifyRequest, User>();
    registerApiErrorHandling(scope);
    scope.removeContentTypeParser('text/plain');

    // Session, then role, then path IDs, then any lookup (contract section 2).
    scope.addHook('onRequest', async (request, reply) => {
      reply.header('Cache-Control', 'no-store');
      const user = await identity.resolve(request.headers);
      if (!user)
        fail(
          401,
          'unauthenticated',
          'Authentication credentials are invalid or missing.',
        );
      const roles = ROLES[request.routeOptions.url ?? ''] ?? [];
      if (!roles.includes(user.role))
        fail(403, 'forbidden', 'This role cannot use this operation.');
      for (const [name, id] of Object.entries(
        request.params as Record<string, string>,
      ))
        if (!isValidId(id))
          invalid([{ parameter: name, detail: 'Invalid ID.' }]);
      principals.set(request, user);
    });
    const caller = (request: FastifyRequest): User => principals.get(request)!;

    const isMember = async (user: User, classId: string) =>
      (await store.getMembership(user.id, classId))?.role === user.role;

    // Students can only see a lab in their class from its opening time.
    const visibleLab = async (user: User, labId: string): Promise<Lab> => {
      const lab = await store.getLab(labId);
      if (
        !lab ||
        !(await isMember(user, lab.classId)) ||
        (user.role === 'student' && labPhase(lab, clock()) === 'draft')
      )
        labNotFound();
      return lab!;
    };

    // TA of the class, or the owner student who is still a member (step 3).
    const visibleSubmission = async (
      user: User,
      submissionId: string,
    ): Promise<SubmissionPlace> => {
      const place = await store.getSubmissionPlace(submissionId);
      if (
        !place ||
        (user.role === 'student' && place.studentId !== user.id) ||
        !(await isMember(user, place.classId))
      )
        submissionNotFound();
      return place!;
    };

    const visibleAppeal = async (
      user: User,
      appealId: string,
    ): Promise<AppealPlace> => {
      const place = await store.getAppeal(appealId);
      if (
        !place ||
        (user.role === 'student' && place.studentId !== user.id) ||
        !(await isMember(user, place.classId))
      )
        appealNotFound();
      return place!;
    };

    const routeOptions = { bodyLimit: 16384 };

    scope.get('/labs/:labId/marks/mine', async (request) => {
      const user = caller(request);
      const { labId } = request.params as { labId: string };
      await visibleLab(user, labId);
      const publication = await store.getPublication(labId);
      // FAQ-08: before Publish only the fact that it is not published.
      if (!publication) return { labId, published: false };
      return {
        labId,
        published: true,
        publishedAt: publication.publishedAt,
        appealDeadline: appealDeadline(publication.publishedAt),
        mark: await store.getStudentMark(labId, user.id),
      };
    });

    scope.get('/labs/:labId/marks', async (request) => {
      const { labId } = request.params as { labId: string };
      await visibleLab(caller(request), labId);
      const publication = await store.getPublication(labId);
      return {
        labId,
        published: Boolean(publication),
        publishedAt: publication?.publishedAt ?? null,
        appealDeadline: publication
          ? appealDeadline(publication.publishedAt)
          : null,
        marks: (await store.listLabMarks(labId))?.map(
          ({ username: _username, studentNumber: _studentNumber, ...row }) =>
            row,
        ),
      };
    });

    for (const [extension, { contentType, render }] of Object.entries(
      exportFormats,
    ))
      scope.get(
        `/labs/:labId/marks/export.${extension}`,
        async (request, reply) => {
          const { labId } = request.params as { labId: string };
          await visibleLab(caller(request), labId);
          if (!(await store.getPublication(labId)))
            fail(
              409,
              'lab-not-published',
              'Export is available after Publish.',
            );
          const rows = await store.listLabMarks(labId);
          if (!rows) return labNotFound();
          const file = await render(rows);
          return reply
            .type(contentType)
            .header(
              'Content-Disposition',
              `attachment; filename="bang-diem-${labId}.${extension}"`,
            )
            .send(file);
        },
      );

    scope.get('/submissions/:submissionId/mark', async (request) => {
      const user = caller(request);
      const { submissionId } = request.params as { submissionId: string };
      const place = await visibleSubmission(user, submissionId);
      if (user.role === 'student' && !place.published)
        fail(409, 'lab-not-published', 'Marks are shown after Publish.');
      return { mark: await store.getSubmissionMark(submissionId) };
    });

    scope.post(
      '/submissions/:submissionId/mark-adjustments',
      routeOptions,
      async (request, reply) => {
        const user = caller(request);
        const { submissionId } = request.params as { submissionId: string };
        const place = await visibleSubmission(user, submissionId);
        if (!place.published)
          fail(
            409,
            'lab-not-published',
            'Before Publish, change decisions in the review queue.',
          );
        if (!place.counted)
          fail(
            409,
            'submission-not-counted',
            'This is not the counted submission.',
          );
        const value = readObject(request.body, ['score', 'reason']);
        const errors: ValidationIssue[] = [];
        if (!isValidScore(value.score))
          errors.push({
            pointer: '/score',
            detail: 'A number from 0 to 10 with at most two decimals.',
          });
        if (!isValidReason(value.reason))
          errors.push({ pointer: '/reason', detail: REASON_DETAIL });
        if (errors.length) invalid(errors);
        const result = await store.adjustMark({
          submissionId,
          taId: user.id,
          score: value.score as number,
          reason: value.reason as string,
        });
        if (result.kind === 'not-found') submissionNotFound();
        if (result.kind === 'not-published')
          fail(409, 'lab-not-published', 'The lab is not published.');
        if (result.kind === 'not-counted')
          fail(
            409,
            'submission-not-counted',
            'This is not the counted submission.',
          );
        return reply.code(201).send({ mark: result.mark });
      },
    );

    // Check order of marks-appeals.md section 4, steps 3-9.
    scope.post(
      '/submissions/:submissionId/appeals',
      routeOptions,
      async (request, reply) => {
        const user = caller(request);
        const { submissionId } = request.params as { submissionId: string };
        const place = await visibleSubmission(user, submissionId); // A2
        if (!place.published)
          fail(
            409,
            'appeal-before-publish',
            'Appeals open when the lab is published.',
          ); // A1
        if (!place.counted)
          fail(
            409,
            'submission-not-counted',
            'This is not the counted submission.',
          );
        const value = readObject(request.body, ['constraintId', 'explanation']);
        const errors: ValidationIssue[] = [];
        if (
          typeof value.constraintId !== 'string' ||
          !isValidId(value.constraintId)
        )
          errors.push({ pointer: '/constraintId', detail: 'Invalid ID.' });
        if (!isValidReason(value.explanation))
          errors.push({ pointer: '/explanation', detail: REASON_DETAIL });
        if (errors.length) invalid(errors);
        const result = await store.createAppeal({
          submissionId,
          constraintId: value.constraintId as string,
          explanation: value.explanation as string,
        });
        switch (result.kind) {
          case 'created':
            return reply
              .code(201)
              .header('Location', `/appeals/${result.appeal.id}`)
              .send({ appeal: result.appeal });
          case 'not-found':
            return submissionNotFound();
          case 'not-published':
            return fail(
              409,
              'appeal-before-publish',
              'Appeals open when the lab is published.',
            );
          case 'not-counted':
            return fail(
              409,
              'submission-not-counted',
              'This is not the counted submission.',
            );
          case 'window-closed':
            return fail(
              409,
              'appeal-window-closed',
              'The 7-day appeal window has closed.',
              { appealDeadline: result.appealDeadline },
            );
          case 'deduction-not-found':
            return fail(
              404,
              'deduction-not-found',
              'This constraint is not a deduction of the submission.',
            );
          case 'already-exists':
            return fail(
              409,
              'appeal-already-exists',
              'This deduction already has an appeal.',
              { appealId: result.appealId },
            );
        }
      },
    );

    scope.get('/labs/:labId/appeals', async (request) => {
      const { labId } = request.params as { labId: string };
      await visibleLab(caller(request), labId);
      return {
        appeals: await store.listLabAppeals(
          labId,
          readAppealStatus(request.query),
        ),
      };
    });

    scope.get('/ta/appeals', async (request) => ({
      appeals: await store.listTaAppeals(
        caller(request).id,
        readAppealStatus(request.query) ?? 'pending',
      ),
    }));

    scope.get('/appeals/:appealId', async (request) => {
      const { appealId } = request.params as { appealId: string };
      return {
        appeal: (await visibleAppeal(caller(request), appealId)).appeal,
      };
    });

    scope.post('/appeals/:appealId/decision', routeOptions, async (request) => {
      const user = caller(request);
      const { appealId } = request.params as { appealId: string };
      await visibleAppeal(user, appealId);
      const value = readObject(request.body, ['decision', 'reason']);
      const errors: ValidationIssue[] = [];
      if (value.decision !== 'accepted' && value.decision !== 'rejected')
        errors.push({
          pointer: '/decision',
          detail: 'accepted or rejected.',
        });
      if (!isValidReason(value.reason))
        errors.push({ pointer: '/reason', detail: REASON_DETAIL });
      if (errors.length) invalid(errors);
      const result = await store.decideAppeal({
        appealId,
        taId: user.id,
        decision: value.decision as 'accepted' | 'rejected',
        reason: value.reason as string,
      });
      if (result.kind === 'not-found') appealNotFound();
      if (result.kind === 'already-decided')
        fail(409, 'appeal-already-decided', 'This appeal is already decided.', {
          appealStatus: result.status,
        });
      return { appeal: result.appeal, mark: result.mark };
    });
  };
}
