import { PassThrough } from 'node:stream';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { PublicationStore } from '../../../db/publication-store.js';
import type {
  RealtimeSignal,
  RealtimeStore,
} from '../../../db/realtime-store.js';
import type {
  SubmissionStore,
  SubmissionSummary,
} from '../../../db/submission-store.js';
import { studentStatus } from '../../../shared/domain/index.js';
import { ProblemError } from '../../auth/problem-details.js';
import { submissionQuery } from './pagination.js';

export const submissionEventsPath = '/labs/:labId/submissions/mine/events';
export const taLabEventsPath = '/labs/:labId/events';
const heartbeatMs = 15_000;
const maxStreams = 5;
const studentEventTypes = new Set([
  'snapshot',
  'submission',
  'published',
  'mark',
]);

type Dependencies = RealtimeStore &
  Pick<SubmissionStore, 'listSubmissionSummaries' | 'getCountedSubmission'> &
  Pick<PublicationStore, 'getPublication'>;

type Connection = {
  labId: string;
  userId: string;
  role: 'student' | 'TA';
  close(force?: boolean): void;
  enqueue(task: () => Promise<void>): void;
  send(value: string): void;
};

export function studentSummary(row: SubmissionSummary): SubmissionSummary {
  return { ...row, status: studentStatus(row.status, row.verdict) };
}

function frame(event: string, data: object): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export function createSubmissionEvents(
  scope: FastifyInstance,
  store: Dependencies,
  interval = heartbeatMs,
) {
  const byAccount = new Map<string, Set<Connection>>();
  let unsubscribe: (() => void) | undefined;
  let stopping = false;

  async function snapshot({ labId, userId, role }: Connection) {
    if (role === 'TA') return frame('snapshot', { labId });
    const { submissions, counted } = await store.listSubmissionSummaries(
      submissionQuery({}, labId, userId),
    );
    return frame('snapshot', {
      labId,
      submissions: submissions.map(studentSummary),
      counted,
    });
  }

  function deliver(
    audience: Connection[],
    read: () => Promise<string | undefined>,
  ) {
    const value = read().catch(() => {
      for (const connection of audience) connection.close(true);
      return undefined;
    });
    for (const connection of audience)
      connection.enqueue(async () => {
        const message = await value;
        if (message) connection.send(message);
      });
  }

  function broadcast(notice: RealtimeSignal) {
    const students: Connection[] = [];
    const allowStudent = studentEventTypes.has(notice.type);
    for (const connections of byAccount.values()) {
      for (const connection of connections) {
        if (notice.type !== 'snapshot' && notice.labId !== connection.labId)
          continue;
        if (connection.role === 'TA') {
          const data: { labId: string; submissionId?: string } = {
            labId: connection.labId,
          };
          if ('submissionId' in notice) data.submissionId = notice.submissionId;
          connection.enqueue(async () =>
            connection.send(frame(notice.type, data)),
          );
        } else if (
          allowStudent &&
          (!('studentId' in notice) || notice.studentId === connection.userId)
        )
          students.push(connection);
      }
    }
    if (students.length === 0) return;
    if (notice.type === 'snapshot') {
      for (const connection of students)
        connection.enqueue(async () =>
          connection.send(await snapshot(connection)),
        );
      return;
    }
    if (notice.type === 'published') {
      const publication = store.getPublication(notice.labId);
      // Share reads across tabs of the same student, never across students.
      for (const [studentId, tabs] of Map.groupBy(students, (c) => c.userId))
        deliver(tabs, async () => {
          const published = await publication;
          if (!published) return;
          const counted = await store.getCountedSubmission(
            notice.labId,
            studentId,
          );
          return frame('published', {
            labId: published.labId,
            publishedAt: published.publishedAt,
            counted,
          });
        });
      return;
    }
    if (!('studentId' in notice)) {
      // Lab-wide invalidations have no student-specific state to read.
      for (const connection of students)
        connection.enqueue(async () =>
          connection.send(frame(notice.type, { labId: notice.labId })),
        );
      return;
    }
    // Lookup committed state once, even if the student has several tabs open.
    deliver(students, async () => {
      const summary = await store.getSubmissionSummary(notice);
      if (!summary) return;
      if (notice.type === 'mark')
        return frame('mark', {
          labId: summary.labId,
          submissionId: summary.id,
        });
      const counted = await store.getCountedSubmission(
        notice.labId,
        notice.studentId,
      );
      return frame('submission', { ...studentSummary(summary), counted });
    });
  }

  scope.addHook('preClose', async () => {
    stopping = true;
    for (const connections of byAccount.values())
      for (const connection of connections) connection.close(true);
  });

  return {
    async open(
      reply: FastifyReply,
      labId: string,
      userId: string,
      role: Connection['role'],
      authorized: () => Promise<boolean>,
    ) {
      if (stopping) throw new Error('Server is closing');
      const connections = byAccount.get(userId) ?? new Set();
      if (connections.size >= maxStreams)
        throw new ProblemError({
          type: 'https://leetkob.example/problems/rate-limited',
          status: 429,
          title: 'Too many open submission streams.',
          detail: 'Close an existing stream before opening another.',
        });

      const body = new PassThrough();
      let closed = false;
      let pending = 0;
      let heartbeat: ReturnType<typeof setInterval> | undefined;
      let tasks: Promise<void>;
      const connection: Connection = {
        labId,
        userId,
        role,
        close(force = false) {
          if (closed) return;
          closed = true;
          if (heartbeat) clearInterval(heartbeat);
          connections.delete(connection);
          if (connections.size === 0) byAccount.delete(userId);
          if (byAccount.size === 0) {
            unsubscribe?.();
            unsubscribe = undefined;
          }
          reply.raw.off('close', onDisconnect);
          if (force) {
            reply.raw.destroy();
            body.destroy();
          } else body.end();
        },
        enqueue(task) {
          if (closed) return;
          if (pending >= 64) return connection.close(true);
          pending += 1;
          tasks = tasks
            .then(async () => {
              if (closed) return;
              if (await authorized()) await task();
              else connection.close();
            })
            .catch(() => connection.close())
            .finally(() => {
              pending -= 1;
            });
        },
        send(value) {
          if (!closed && !body.write(value)) connection.close(true);
        },
      };
      const onDisconnect = () => connection.close(true);
      reply.raw.once('close', onDisconnect);
      connections.add(connection);
      byAccount.set(userId, connections);
      const initial = snapshot(connection).then((value) =>
        connection.send(value),
      );
      tasks = initial;
      unsubscribe ??= store.subscribe(broadcast);
      try {
        await initial;
        if (closed) return reply;
        heartbeat = setInterval(
          () => connection.enqueue(async () => connection.send(': ping\n\n')),
          interval,
        );
        heartbeat.unref();
        return reply
          .type('text/event-stream; charset=utf-8')
          .header('X-Accel-Buffering', 'no')
          .send(body);
      } catch (error) {
        connection.close();
        throw error;
      }
    },
  };
}
