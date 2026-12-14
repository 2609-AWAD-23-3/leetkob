import { trace } from '@opentelemetry/api';
import Fastify, { LogController } from 'fastify';
import type {
  FastifyLoggerOptions,
  FastifyPluginAsync,
  FastifyRequest,
} from 'fastify';
import { loadBuildVersion, type BuildVersion } from '../shared/config.js';
import {
  createLoggerOptions,
  createOtelLogStream,
  recordHttpRequestDuration,
} from '../observability/index.js';
import {
  submissionsModule,
  createSubmissionsModule,
  type SubmissionsOptions,
} from './modules/submissions/index.js';
import {
  createReviewQueueModule,
  reviewQueueModule,
  type ReviewQueueOptions,
} from './modules/review-queue/index.js';
import {
  createPublishModule,
  publishModule,
  type PublishModuleOptions,
} from './modules/publish/index.js';
import { createAuthModule, type AuthOptions } from './modules/auth/index.js';
import { registerApiDocs } from './modules/api-docs/index.js';
import { createLabsModule, type LabsOptions } from './modules/labs/index.js';
import {
  createClassesModule,
  type ClassesOptions,
} from './modules/classes/index.js';
import { createMarksModule, type MarksOptions } from './modules/marks/index.js';

export interface AppModules {
  submissions: FastifyPluginAsync;
  reviewQueue: FastifyPluginAsync;
  publish: FastifyPluginAsync;
}

export interface AppOptions {
  submissions?: SubmissionsOptions;
  labs?: LabsOptions;
  classes?: ClassesOptions;
  marks?: MarksOptions;
  auth?: AuthOptions;
  reviewQueue?: ReviewQueueOptions;
  publish?: PublishModuleOptions;
  logger?: boolean | FastifyLoggerOptions;
  trustProxy?: false | string | readonly string[] | undefined;
  version?: BuildVersion | undefined;
  modules?: Partial<AppModules>;
}

class AccessLogController extends LogController {
  override routeNotFound(request: FastifyRequest) {
    // Fastify's default message includes the raw URL, bypassing serializers.
    if (!this.isLogDisabled(request)) request.log.info('Route not found');
  }
}

// Construction only: caller owns ready/listen/close. Importing never opens a socket.
// Module replacement is a programmatic composition seam, never an HTTP option.
export function createApp(options: AppOptions = {}) {
  const trustProxy =
    options.trustProxy === undefined || options.trustProxy === false
      ? false
      : typeof options.trustProxy === 'string'
        ? options.trustProxy
        : [...options.trustProxy];
  const loggerConfig: boolean | FastifyLoggerOptions =
    options.logger === true
      ? {
          ...createLoggerOptions({ service: 'leetkob-api' }),
          stream: createOtelLogStream('leetkob-api'),
        }
      : options.logger || false;
  const app = Fastify({
    logger: loggerConfig && {
      ...loggerConfig,
      serializers: {
        ...loggerConfig.serializers,
        req: (request: FastifyRequest) => ({
          method: request.method,
          url: request.routeOptions?.url ?? '<unmatched>',
        }),
      },
    },
    logController: new AccessLogController(),
    trustProxy,
  });

  app.addHook('onRequest', async (request) => {
    const activeSpan = trace.getActiveSpan();
    if (activeSpan) {
      activeSpan.setAttribute('leetkob.request_id', request.id);
    }
  });

  app.addHook('onResponse', async (request, reply) => {
    const route = request.routeOptions.url ?? '<unmatched>';
    recordHttpRequestDuration({
      method: request.method,
      route,
      statusCode: reply.statusCode,
      durationSeconds: reply.elapsedTime / 1000,
    });
  });

  const version = options.version ?? loadBuildVersion();
  app.get('/health', async () => ({ status: 'ok' }));
  app.get('/version', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store');
    return version;
  });
  if (options.submissions && options.modules?.submissions)
    throw new TypeError('Choose submissions dependencies or a module override');
  if (options.reviewQueue && options.modules?.reviewQueue)
    throw new TypeError(
      'Choose review queue dependencies or a module override',
    );
  if (options.publish && options.modules?.publish)
    throw new TypeError('Choose publish dependencies or a module override');
  if (
    options.auth ||
    options.labs ||
    options.classes ||
    options.marks ||
    options.submissions ||
    options.reviewQueue ||
    options.publish
  )
    registerApiDocs(app, {
      auth: Boolean(options.auth),
      labs: Boolean(options.labs),
      classes: Boolean(options.classes),
      marks: Boolean(options.marks),
      submissions: Boolean(options.submissions),
      reviewQueue: Boolean(options.reviewQueue),
      publish: Boolean(options.publish),
    });
  if (options.auth) app.register(createAuthModule(options.auth));
  if (options.labs) app.register(createLabsModule(options.labs));
  if (options.classes) app.register(createClassesModule(options.classes));
  if (options.marks) app.register(createMarksModule(options.marks));

  app.register(
    options.modules?.submissions ??
      (options.submissions
        ? createSubmissionsModule(options.submissions)
        : submissionsModule),
  );
  app.register(
    options.modules?.reviewQueue ??
      (options.reviewQueue
        ? createReviewQueueModule(options.reviewQueue)
        : reviewQueueModule),
  );
  app.register(
    options.modules?.publish ??
      (options.publish ? createPublishModule(options.publish) : publishModule),
  );

  return app;
}
