import { registerApiErrorHandling } from '../../auth/http-errors.js';
import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import type { AuthStore, OwnProfileChanges } from '../../../db/auth-store.js';
import {
  normalizeUsername,
  isValidDisplayName,
  isValidContactEmail,
  isValidNewPassword,
  isValidUsername,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../../../shared/accounts.js';
import { passwords, DUMMY_PASSWORD_HASH } from '../../../shared/passwords.js';
import type { PasswordService } from '../../../shared/passwords.js';
import { ProblemError } from '../../auth/problem-details.js';
import type { ProblemDetails, ProblemSlug } from '../../auth/types.js';
import { AuthLimiter } from '../../auth/rate-limit.js';
import {
  createSessionIdentityResolver,
  generateSessionToken,
  hashSessionToken,
  readSessionToken,
} from '../../auth/session.js';

export interface AuthOptions {
  store: AuthStore;
  clock?: () => Date;
  generateToken?: () => string;
  passwords?: Pick<PasswordService, 'hash' | 'verify'>;
  limiter?: AuthLimiter;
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

export function validateAuthBody(
  body: unknown,
  register: boolean,
): { username: string; password: string; displayName: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    fail(400, 'validation', 'A JSON object is required.');
  const value = body as Record<string, unknown>;
  const fields = register
    ? ['username', 'password', 'displayName']
    : ['username', 'password'];
  if (
    Object.keys(value).length !== fields.length ||
    fields.some(
      (key) => !Object.hasOwn(value, key) || typeof value[key] !== 'string',
    )
  )
    fail(400, 'validation', 'Missing, unexpected or incorrectly typed fields.');
  const username = normalizeUsername(value.username as string);
  const password = value.password as string;
  const displayName = register ? (value.displayName as string).trim() : '';
  if (!isValidUsername(username)) fail(400, 'validation', 'Invalid username.');
  const length = [...password].length;
  if (!password.isWellFormed())
    fail(400, 'validation', 'Password must contain valid Unicode.');
  if (
    length < (register ? PASSWORD_MIN_LENGTH : 1) ||
    length > PASSWORD_MAX_LENGTH
  )
    fail(400, 'validation', 'Invalid password length.');
  if (register && !isValidDisplayName(displayName))
    fail(400, 'validation', 'Invalid display name.');
  return { username, password, displayName };
}

function readOwnProfileChanges(body: unknown): OwnProfileChanges {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    fail(400, 'validation', 'A JSON object is required.');
  const fields = Object.keys(body);
  if (
    !fields.length ||
    fields.some((field) => field !== 'displayName' && field !== 'email')
  )
    fail(400, 'validation', 'Only displayName and email can be updated.');
  const { displayName, email } = body as Record<string, unknown>;
  const changes: OwnProfileChanges = {};
  if (Object.hasOwn(body, 'displayName')) {
    if (
      typeof displayName !== 'string' ||
      !isValidDisplayName(displayName.trim())
    )
      fail(400, 'validation', 'Invalid display name.');
    changes.displayName = displayName.trim();
  }
  if (Object.hasOwn(body, 'email')) {
    if (email !== null && (typeof email !== 'string' || !email.isWellFormed()))
      fail(400, 'validation', 'Invalid contact email.');
    const normalized = email?.trim() || null;
    if (normalized && !isValidContactEmail(normalized))
      fail(400, 'validation', 'Invalid contact email.');
    changes.email = normalized;
  }
  return changes;
}

function readPasswordChange(body: unknown) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).length !== 2
  )
    fail(400, 'validation', 'Current and new passwords are required.');
  const { currentPassword, newPassword } = body as Record<string, unknown>;
  if (
    typeof currentPassword !== 'string' ||
    !currentPassword.isWellFormed() ||
    !currentPassword.length ||
    [...currentPassword].length > PASSWORD_MAX_LENGTH
  )
    fail(400, 'validation', 'Invalid current password length.');
  if (
    typeof newPassword !== 'string' ||
    !isValidNewPassword(newPassword) ||
    currentPassword === newPassword
  )
    fail(
      400,
      'validation',
      'Use a different new password with 15–128 characters.',
    );
  return { currentPassword, newPassword };
}

export function createAuthModule(options: AuthOptions): FastifyPluginAsync {
  return async (scope) => {
    const clock = options.clock ?? (() => new Date());
    const service = options.passwords ?? passwords;
    const limiter = options.limiter ?? new AuthLimiter(() => clock().getTime());
    const identity = createSessionIdentityResolver(options.store);
    scope.addHook('onRequest', async (_request, reply) => {
      reply.header('Cache-Control', 'no-store');
    });
    scope.removeContentTypeParser('text/plain');
    registerApiErrorHandling(scope);
    const routeOptions = { bodyLimit: 8192 };
    scope.post('/auth/register', routeOptions, async (request, reply) => {
      const input = validateAuthBody(request.body, true);
      limiter.request('register', request.ip);
      const passwordHash = await service.hash(input.password);
      const result = await options.store.createStudent({
        username: input.username,
        displayName: input.displayName,
        passwordHash,
      });
      if (result.kind === 'username-conflict')
        fail(409, 'conflict', 'Username is unavailable.');
      return reply.code(201).send({ user: result.user });
    });
    scope.post('/auth/login', routeOptions, async (request) => {
      const input = validateAuthBody(request.body, false);
      limiter.request('login', request.ip);
      const reservation = limiter.reserveLogin(request.ip, input.username);
      try {
        const credentials = await options.store.findUserByUsername(
          input.username,
        );
        const valid = await service.verify(
          input.password,
          credentials?.passwordHash ?? DUMMY_PASSWORD_HASH,
        );
        if (!credentials || !valid)
          fail(401, 'unauthenticated', 'Invalid username or password.');
        const token = (options.generateToken ?? generateSessionToken)();
        if (readSessionToken({ authorization: `Bearer ${token}` }) !== token)
          throw new Error('Invalid token generator');
        const expiresAt = new Date(
          clock().getTime() + 12 * 60 * 60 * 1000,
        ).toISOString();
        const created = await options.store.createSession({
          tokenHash: hashSessionToken(token),
          userId: credentials.user.id,
          expiresAt,
          expectedPasswordHash: credentials.passwordHash,
        });
        if (!created)
          fail(401, 'unauthenticated', 'Invalid username or password.');
        reservation.succeed();
        return {
          accessToken: token,
          tokenType: 'Bearer',
          expiresAt,
          user: credentials.user,
        };
      } catch (error) {
        if (!(error instanceof ProblemError && error.problem.status === 401))
          reservation.cancel();
        throw error;
      }
    });
    const unauthorized = (reply: FastifyReply): never => {
      reply.header('WWW-Authenticate', 'Bearer');
      return fail(
        401,
        'unauthenticated',
        'Authentication credentials are invalid or missing.',
      );
    };
    scope.get('/auth/me', routeOptions, async (request, reply) => {
      const user = await identity.resolve(request.headers);
      if (!user) return unauthorized(reply);
      const profile = await options.store.getOwnProfile(user.id);
      if (!profile) return unauthorized(reply);
      return {
        user: profile,
        memberships: await options.store.listMemberships(user.id),
      };
    });
    scope.patch('/auth/me', routeOptions, async (request, reply) => {
      const user = await identity.resolve(request.headers);
      if (!user) return unauthorized(reply);
      if (user.role === 'admin')
        fail(
          403,
          'forbidden',
          'Only TAs and students can edit their own profile.',
        );
      const profile = await options.store.updateOwnProfile(
        user.id,
        readOwnProfileChanges(request.body),
      );
      if (!profile) return unauthorized(reply);
      return { user: profile };
    });
    scope.post(
      '/auth/change-password',
      routeOptions,
      async (request, reply) => {
        const token = readSessionToken(request.headers);
        if (!token) return unauthorized(reply);
        const tokenHash = hashSessionToken(token);
        const user = await options.store.getSessionUser(tokenHash);
        if (!user) return unauthorized(reply);
        if (user.role === 'admin')
          fail(
            403,
            'forbidden',
            'Only TAs and students can change their password here.',
          );
        const { currentPassword, newPassword } = readPasswordChange(
          request.body,
        );
        limiter.request('login', request.ip);
        const reservation = limiter.reserveLogin(request.ip, user.username);
        try {
          const credentials = await options.store.findUserByUsername(
            user.username,
          );
          const valid = await service.verify(
            currentPassword,
            credentials?.passwordHash ?? DUMMY_PASSWORD_HASH,
          );
          if (!valid || credentials?.user.id !== user.id)
            fail(403, 'forbidden', 'Current password is incorrect.');
          const changed = await options.store.changeOwnPassword({
            userId: user.id,
            tokenHash,
            expectedPasswordHash: credentials.passwordHash,
            passwordHash: await service.hash(newPassword),
          });
          if (!changed) return unauthorized(reply);
          reservation.succeed();
          return reply.code(204).send();
        } catch (error) {
          if (!(error instanceof ProblemError && error.problem.status === 403))
            reservation.cancel();
          throw error;
        }
      },
    );
    scope.post('/auth/logout', routeOptions, async (request, reply) => {
      const token = readSessionToken(request.headers);
      if (!token) return unauthorized(reply);
      await options.store.deleteSession(hashSessionToken(token));
      return reply.code(204).send();
    });
  };
}
