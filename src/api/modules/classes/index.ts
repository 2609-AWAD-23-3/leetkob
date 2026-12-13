import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import type { AuthStore } from '../../../db/auth-store.js';
import {
  normalizeClassName,
  type AccountRole,
  type ClassStore,
  type UserContact,
} from '../../../db/class-store.js';
import { isValidId } from '../../../db/validation.js';
import {
  isValidDisplayName,
  isValidNewPassword,
  isValidUsername,
  normalizeUsername,
} from '../../../shared/accounts.js';
import type { ClassDetails, User } from '../../../shared/domain/index.js';
import { passwords } from '../../../shared/passwords.js';
import type { PasswordService } from '../../../shared/passwords.js';
import { registerApiErrorHandling } from '../../auth/http-errors.js';
import {
  createValidationProblem,
  ProblemError,
} from '../../auth/problem-details.js';
import type {
  ProblemDetails,
  ProblemSlug,
  ValidationIssue,
} from '../../auth/types.js';
import { createSessionIdentityResolver } from '../../auth/session.js';
import { SubmissionLimiter } from '../submissions/limiter.js';

export interface ClassesOptions {
  store: AuthStore & ClassStore;
  clock?: () => Date;
  passwords?: Pick<PasswordService, 'hash'>;
  // Fixed window of 10 joins per student per minute (classes.md section 4).
  joinLimiter?: SubmissionLimiter;
}

function fail(
  status: ProblemDetails['status'],
  slug: ProblemSlug,
  detail: string,
): never {
  throw new ProblemError({
    type: `https://leetkob.example/problems/${slug}`,
    title: detail,
    status,
    detail,
  });
}

function invalid(errors: ValidationIssue[]): never {
  throw new ProblemError(createValidationProblem(errors));
}

const notFound = (): never => fail(404, 'not-found', 'Class not found.');

// Reads a JSON object with exactly the given string-or-any fields.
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
    if (typeof value[field] !== 'string')
      errors.push({ pointer: `/${field}`, detail: 'A string is required.' });
  if (errors.length) invalid(errors);
  return value;
}

function readNewUser(body: unknown): {
  username: string;
  password: string;
  displayName: string;
  role: AccountRole;
} {
  const value = readObject(body, [
    'username',
    'password',
    'displayName',
    'role',
  ]);
  const username = normalizeUsername(value.username as string);
  const password = value.password as string;
  const displayName = (value.displayName as string).trim();
  const role = value.role as string;
  const errors: ValidationIssue[] = [];
  if (!isValidUsername(username))
    errors.push({ pointer: '/username', detail: 'Invalid username.' });
  if (!isValidNewPassword(password))
    errors.push({
      pointer: '/password',
      detail: 'Password must be 15-128 characters of valid Unicode.',
    });
  if (!isValidDisplayName(displayName))
    errors.push({ pointer: '/displayName', detail: 'Invalid display name.' });
  if (role !== 'TA' && role !== 'student')
    errors.push({ pointer: '/role', detail: 'Role must be TA or student.' });
  if (errors.length) invalid(errors);
  return { username, password, displayName, role: role as AccountRole };
}

function readUserContact(body: unknown): Partial<UserContact> {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    invalid([{ pointer: '', detail: 'A JSON object is required.' }]);
  const changes: Partial<UserContact> = {};
  const errors: ValidationIssue[] = [];
  const entries = Object.entries(body);
  if (entries.length === 0)
    invalid([{ pointer: '', detail: 'Provide email or studentNumber.' }]);
  for (const [field, value] of entries) {
    if (field !== 'email' && field !== 'studentNumber') {
      errors.push({ pointer: `/${field}`, detail: 'Unknown field.' });
      continue;
    }
    if (
      value !== null &&
      (typeof value !== 'string' || !value.isWellFormed())
    ) {
      errors.push({
        pointer: `/${field}`,
        detail: 'A string or null is required.',
      });
      continue;
    }
    const trimmed = value?.trim() || null;
    const normalized =
      field === 'studentNumber' ? (trimmed?.toUpperCase() ?? null) : trimmed;
    if (
      normalized !== null &&
      (field === 'email'
        ? normalized.length > 254 ||
          !/^[^\s@\p{Cc}]+@[^\s@\p{Cc}]+\.[^\s@\p{Cc}]+$/u.test(normalized)
        : !/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(normalized))
    ) {
      errors.push({
        pointer: `/${field}`,
        detail:
          field === 'email'
            ? 'Invalid contact email.'
            : 'Use 1–32 letters, digits or hyphens, starting with a letter or digit.',
      });
      continue;
    }
    changes[field] = normalized;
  }
  if (errors.length) invalid(errors);
  return changes;
}

// Students never see the invite code or the member counts.
function classView(classDetails: ClassDetails, role: User['role']) {
  if (role !== 'student') return classDetails;
  const { id, name, createdAt, tas } = classDetails;
  return { id, name, createdAt, tas };
}

export function createClassesModule(
  options: ClassesOptions,
): FastifyPluginAsync {
  return async (scope) => {
    const { store } = options;
    const clock = options.clock ?? (() => new Date());
    const service = options.passwords ?? passwords;
    const limiter =
      options.joinLimiter ?? new SubmissionLimiter(() => clock().getTime());
    const identity = createSessionIdentityResolver(store);
    const principals = new WeakMap<FastifyRequest, User>();
    registerApiErrorHandling(
      scope,
      'Content-Type must be application/json.',
      false,
      'Too many join attempts.',
    );
    scope.removeContentTypeParser('text/plain');

    // Authentication, then role, then any lookup (classes.md section 2).
    scope.addHook('onRequest', async (request, reply) => {
      reply.header('Cache-Control', 'no-store');
      const user = await identity.resolve(request.headers);
      if (!user)
        fail(
          401,
          'unauthenticated',
          'Authentication credentials are invalid or missing.',
        );
      const url = request.routeOptions.url ?? '';
      const adminOrTa =
        url === '/admin/classes/:classId/invite-code' ||
        url.startsWith('/classes/:classId/students');
      const allowed = adminOrTa
        ? user.role === 'admin' || user.role === 'TA'
        : url.startsWith('/admin/')
          ? user.role === 'admin'
          : url === '/classes/join'
            ? user.role === 'student'
            : true;
      if (!allowed)
        fail(403, 'forbidden', 'This role cannot use this class operation.');
      const params = request.params as { classId?: string; userId?: string };
      for (const [name, id] of Object.entries(params))
        if (!isValidId(id))
          invalid([{ parameter: name, detail: 'Invalid ID.' }]);
      principals.set(request, user);
    });
    const caller = (request: FastifyRequest): User => principals.get(request)!;

    // Admin or a member of the class; anyone else gets the missing-class answer.
    const visibleClass = async (
      user: User,
      classId: string,
    ): Promise<ClassDetails> => {
      if (user.role !== 'admin') {
        const membership = await store.getMembership(user.id, classId);
        if (membership?.role !== user.role) notFound();
      }
      return (await store.getClass(classId)) ?? notFound();
    };

    const routeOptions = { bodyLimit: 8192 };

    scope.post('/admin/users', routeOptions, async (request, reply) => {
      const input = readNewUser(request.body);
      const passwordHash = await service.hash(input.password);
      const result = await store.createAccount({
        username: input.username,
        displayName: input.displayName,
        passwordHash,
        role: input.role,
      });
      if (result.kind === 'username-conflict')
        fail(409, 'conflict', 'Username is unavailable.');
      return reply.code(201).send({ user: result.user });
    });

    scope.post(
      '/admin/users/:userId/password',
      routeOptions,
      async (request, reply) => {
        const { userId } = request.params as { userId: string };
        const password = readObject(request.body, ['password'])
          .password as string;
        if (!isValidNewPassword(password))
          invalid([
            {
              pointer: '/password',
              detail: 'Password must be 15-128 characters of valid Unicode.',
            },
          ]);
        const target = await store.getUser(userId);
        if (!target) fail(404, 'not-found', 'User not found.');
        if (target.role === 'admin')
          fail(
            403,
            'forbidden',
            'Admin passwords are not reset through the API.',
          );
        const result = await store.resetPassword(
          userId,
          await service.hash(password),
        );
        if (result.kind === 'not-found')
          fail(404, 'not-found', 'User not found.');
        if (result.kind === 'is-admin')
          fail(
            403,
            'forbidden',
            'Admin passwords are not reset through the API.',
          );
        return reply.code(204).send();
      },
    );

    scope.get('/admin/users', routeOptions, async (request) => {
      const query = request.query as Record<string, unknown>;
      const extra = Object.keys(query).filter((name) => name !== 'role');
      if (extra.length)
        invalid(
          extra.map((name) => ({
            parameter: name,
            detail: 'Unknown parameter.',
          })),
        );
      const role = query.role;
      if (role !== undefined && role !== 'TA' && role !== 'student')
        invalid([{ parameter: 'role', detail: 'Role must be TA or student.' }]);
      return { users: await store.listUsers(role) };
    });

    scope.get<{ Params: { userId: string } }>(
      '/admin/users/:userId',
      routeOptions,
      async ({ params: { userId } }) => {
        const user = await store.getUserProfile(userId);
        if (!user) fail(404, 'not-found', 'User not found.');
        const classes = (await store.listClassesForUser(userId)).map(
          ({ id, name }) => ({ id, name }),
        );
        return { user, classes };
      },
    );

    scope.patch<{ Params: { userId: string } }>(
      '/admin/users/:userId',
      routeOptions,
      async (request) => {
        const result = await store.updateUserContact(
          request.params.userId,
          readUserContact(request.body),
        );
        switch (result.kind) {
          case 'not-found':
            fail(404, 'not-found', 'User not found.');
          case 'student-only':
            invalid([
              {
                pointer: '/studentNumber',
                detail: 'Only students can have a student number.',
              },
            ]);
          case 'student-number-conflict':
            fail(409, 'conflict', 'Student number is already in use.');
          case 'updated':
            return { user: result.user };
        }
      },
    );

    scope.post('/admin/classes', routeOptions, async (request, reply) => {
      const value = readObject(request.body, ['name']);
      let name: string;
      try {
        name = normalizeClassName(value.name);
      } catch {
        invalid([
          { pointer: '/name', detail: 'Name must be 1-100 characters.' },
        ]);
      }
      const created = await store.createClass({ name });
      return reply
        .code(201)
        .header('Location', `/classes/${created.id}`)
        .send({ class: created });
    });

    scope.get('/admin/classes', routeOptions, async () => ({
      classes: await store.listClasses(),
    }));

    scope.patch('/admin/classes/:classId', routeOptions, async (request) => {
      const { classId } = request.params as { classId: string };
      const value = readObject(request.body, ['name']);
      let name: string;
      try {
        name = normalizeClassName(value.name);
      } catch {
        invalid([
          { pointer: '/name', detail: 'Name must be 1-100 characters.' },
        ]);
      }
      return { class: (await store.renameClass(classId, name)) ?? notFound() };
    });

    scope.post(
      '/admin/classes/:classId/tas',
      routeOptions,
      async (request, reply) => {
        const { classId } = request.params as { classId: string };
        const userId = readObject(request.body, ['userId']).userId as string;
        if (!isValidId(userId))
          invalid([{ pointer: '/userId', detail: 'Invalid ID.' }]);
        const result = await store.assignTa(classId, userId);
        if (result.kind === 'class-not-found') notFound();
        if (result.kind === 'user-not-found')
          fail(404, 'not-found', 'User not found.');
        if (result.kind === 'not-a-ta')
          fail(409, 'not-a-ta', 'Only a TA account can be assigned.');
        return reply
          .code(result.kind === 'assigned' ? 201 : 200)
          .send({ classId, userId, role: 'TA' });
      },
    );

    scope.get('/admin/classes/:classId/tas', routeOptions, async (request) => {
      const { classId } = request.params as { classId: string };
      return { users: (await store.listClassTas(classId)) ?? notFound() };
    });

    scope.delete(
      '/admin/classes/:classId/tas/:userId',
      routeOptions,
      async (request, reply) => {
        const { classId, userId } = request.params as {
          classId: string;
          userId: string;
        };
        if (!(await store.getClass(classId))) notFound();
        if (!(await store.getUser(userId)))
          fail(404, 'not-found', 'User not found.');
        await store.removeTa(classId, userId);
        return reply.code(204).send();
      },
    );

    scope.post(
      '/admin/classes/:classId/invite-code',
      routeOptions,
      async (request) => {
        const { classId } = request.params as { classId: string };
        await visibleClass(caller(request), classId);
        return {
          class: (await store.rotateInviteCode(classId)) ?? notFound(),
        };
      },
    );

    scope.get('/classes', routeOptions, async (request) => {
      const user = caller(request);
      const classes =
        user.role === 'admin'
          ? await store.listClasses()
          : await store.listClassesForUser(user.id);
      return {
        classes: classes.map((classDetails) =>
          classView(classDetails, user.role),
        ),
      };
    });

    scope.get('/classes/:classId', routeOptions, async (request) => {
      const user = caller(request);
      const { classId } = request.params as { classId: string };
      return { class: classView(await visibleClass(user, classId), user.role) };
    });

    scope.get('/classes/:classId/students', routeOptions, async (request) => {
      const { classId } = request.params as { classId: string };
      await visibleClass(caller(request), classId);
      return { users: (await store.listClassStudents(classId)) ?? notFound() };
    });

    scope.delete(
      '/classes/:classId/students/:userId',
      routeOptions,
      async (request, reply) => {
        const { classId, userId } = request.params as {
          classId: string;
          userId: string;
        };
        await visibleClass(caller(request), classId);
        if (!(await store.getUser(userId)))
          fail(404, 'not-found', 'User not found.');
        const result = await store.removeStudent(classId, userId);
        if (result.kind === 'has-submissions')
          fail(
            409,
            'student-has-submissions',
            'This student has submitted to a lab of this class and cannot be removed.',
          );
        return reply.code(204).send();
      },
    );

    scope.post('/classes/join', routeOptions, async (request, reply) => {
      const user = caller(request);
      const inviteCode = readObject(request.body, ['inviteCode'])
        .inviteCode as string;
      // Counted after validation but before the lookup: every attempt that
      // could test a code counts; a malformed body cannot test one.
      limiter.request(user.id);
      const result = await store.joinClass(user.id, inviteCode);
      if (result.kind === 'invite-code-invalid')
        fail(404, 'invite-code-invalid', 'No class has this invite code.');
      return reply
        .code(result.kind === 'joined' ? 201 : 200)
        .send({ class: classView(result.class, 'student') });
    });
  };
}
