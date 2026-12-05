import { randomUUID } from 'node:crypto';
import type { Store } from '../store.js';
import type { RealtimeListener } from '../realtime-store.js';
import { submissionSummary } from '../submission-intake.js';
import { createAuthStore } from './auth.js';
import { createClassStore } from './classes.js';
import { createJobQueue } from './job-queue.js';
import { createLabStore } from './labs.js';
import { createMarkStore } from './marks.js';
import { createReviewStore } from './reviews.js';
import {
  buildState,
  emptyState,
  type Context,
  type StoreSeed,
} from './state.js';
import { createSubmissionStore } from './submissions.js';
import { createVerdictStore } from './verdicts.js';

export type { SeedUser, StoreSeed } from './state.js';

export interface InMemoryStoreOptions {
  random?: () => number;
  seed?: StoreSeed;
  clock?: () => Date;
  idGenerator?: () => string;
}

export interface InMemoryStoreFixture {
  store: Store;
  // Setup/test control only. Never expose through the runtime HTTP interface.
  reset(nextSeed?: StoreSeed): void;
}

// Fake Store for unit tests and for tasks that run before Postgres exists.
// Each call owns its own state; nothing is shared between instances.
export function createInMemoryStore(
  options: InMemoryStoreOptions = {},
): InMemoryStoreFixture {
  const clock = options.clock ?? (() => new Date());
  const newId = options.idGenerator ?? (() => randomUUID());
  const listeners = new Set<RealtimeListener>();
  const readClock = (): number => {
    const ms = clock().getTime();
    if (!Number.isFinite(ms))
      throw new TypeError('Clock returned an invalid date');
    return ms;
  };
  const ctx: Context = {
    random: options.random ?? Math.random,
    state: emptyState(),
    nowMs: readClock,
    now: () => new Date(readClock()).toISOString(),
    newId,
    notify(notice) {
      for (const listener of listeners) listener(notice);
    },
  };
  if (options.seed) ctx.state = buildState(options.seed, ctx.now());
  const store: Store = {
    ...createAuthStore(ctx),
    ...createClassStore(ctx),
    ...createLabStore(ctx),
    ...createSubmissionStore(ctx),
    ...createJobQueue(ctx),
    ...createVerdictStore(ctx),
    ...createReviewStore(ctx),
    ...createMarkStore(ctx),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async getSubmissionSummary({ labId, studentId, submissionId }) {
      const submission = ctx.state.submissions.get(submissionId);
      if (submission?.labId === labId && submission.studentId === studentId)
        return submissionSummary(submission);
    },
    async close() {
      listeners.clear();
    },
  };
  return {
    store,
    reset(nextSeed) {
      // buildState throws before anything is replaced, so a bad seed keeps the old state.
      ctx.state = nextSeed ? buildState(nextSeed, ctx.now()) : emptyState();
      for (const listener of listeners) listener({ type: 'snapshot' });
    },
  };
}
