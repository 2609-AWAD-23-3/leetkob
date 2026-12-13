import { createHash } from 'node:crypto';
import pg from 'pg';
import type {
  RealtimeListener,
  RealtimeNotice,
  RealtimeStore,
  SubmissionAddress,
} from '../realtime-store.js';
import type { SubmissionSummary } from '../submission-store.js';
import { isoRequired, type Queryable } from './client.js';

const defaultChannel = 'leetkob_events';
const reconnectMs = 1000;

// Runtime processes share the default channel. Isolated test schemas on the
// same database get separate channels even when they reuse fixture IDs.
export function realtimeChannel(schema?: string): string {
  return schema === undefined
    ? defaultChannel
    : `${defaultChannel}_${createHash('sha256').update(schema).digest('hex').slice(0, 32)}`;
}

export function notifyRealtime(
  tx: Queryable,
  notice: RealtimeNotice,
  channel = defaultChannel,
) {
  const { type, labId } = notice;
  const ids =
    'studentId' in notice
      ? {
          type,
          labId,
          studentId: notice.studentId,
          submissionId: notice.submissionId,
        }
      : { type, labId };
  return tx.query('SELECT pg_notify($1, $2)', [channel, JSON.stringify(ids)]);
}

export function notifySubmissionChanged(
  tx: Queryable,
  submissionId: string,
  channel = defaultChannel,
) {
  return tx.query(
    `SELECT pg_notify($1, json_build_object('type', 'submission',
       'labId', lab_id, 'studentId', student_id, 'submissionId', id)::text)
     FROM submissions WHERE id = $2`,
    [channel, submissionId],
  );
}

// T03 calls this in the transaction that decides an appeal or adjusts a mark.
// The existing publishLab methods already emit published for T03.
export function notifyMarkChanged(
  tx: Queryable,
  address: SubmissionAddress,
  channel = defaultChannel,
) {
  return notifyRealtime(tx, { type: 'mark', ...address }, channel);
}

function parseNotice(payload: string | undefined): RealtimeNotice | undefined {
  if (!payload) return;
  try {
    const notice: unknown = JSON.parse(payload);
    if (typeof notice !== 'object' || notice === null) return;
    if (
      !('type' in notice) ||
      !('labId' in notice) ||
      typeof notice.labId !== 'string'
    )
      return;
    if (
      notice.type === 'published' ||
      notice.type === 'review' ||
      notice.type === 'appeal'
    )
      return { type: notice.type, labId: notice.labId };
    if (
      (notice.type === 'submission' || notice.type === 'mark') &&
      'studentId' in notice &&
      typeof notice.studentId === 'string' &&
      'submissionId' in notice &&
      typeof notice.submissionId === 'string'
    )
      return {
        type: notice.type,
        labId: notice.labId,
        studentId: notice.studentId,
        submissionId: notice.submissionId,
      };
  } catch {
    // A malformed notification cannot produce a public event.
  }
}

export function createPostgresRealtime(
  connectionString: string,
  db: Queryable,
  channel: string,
): RealtimeStore & { close(): Promise<void> } {
  let active: pg.Client | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  const closing = new Set<Promise<void>>();
  const listeners = new Set<RealtimeListener>();

  function end(client: pg.Client) {
    const done = client.end().catch(() => {});
    closing.add(done);
    void done.then(() => closing.delete(done));
  }

  function reconnect(client: pg.Client) {
    if (active !== client) return;
    active = undefined;
    end(client);
    if (listeners.size === 0) return;
    retry = setTimeout(() => {
      retry = undefined;
      connect();
    }, reconnectMs);
    retry.unref();
  }

  function connect() {
    if (active || retry || listeners.size === 0) return;
    const client = new pg.Client({
      connectionString,
      connectionTimeoutMillis: 5000,
    });
    active = client;
    client.on('error', () => reconnect(client));
    client.on('end', () => reconnect(client));
    client.on('notification', (message) => {
      if (active !== client || message.channel !== channel) return;
      const event = parseNotice(message.payload);
      if (event) for (const listener of listeners) listener(event);
    });
    void client
      .connect()
      // This identifier is generated locally from a fixed prefix and a hex hash.
      .then(async () => {
        if (active === client) await client.query(`LISTEN ${channel}`);
      })
      .then(() => {
        if (active === client)
          for (const listener of listeners) listener({ type: 'snapshot' });
      })
      .catch(() => reconnect(client));
  }

  function stop() {
    if (retry) clearTimeout(retry);
    retry = undefined;
    const client = active;
    active = undefined;
    if (client) end(client);
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      connect();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) stop();
      };
    },
    async close() {
      listeners.clear();
      stop();
      await Promise.all(closing);
    },
    async getSubmissionSummary({ submissionId, labId, studentId }) {
      const { rows } = await db.query<
        Omit<SubmissionSummary, 'submittedAt'> & { submittedAt: Date }
      >(
        `SELECT id, lab_id AS "labId", student_id AS "studentId",
                submitted_at AS "submittedAt", status, judge_result->>'verdict' AS verdict
         FROM submissions WHERE id = $1 AND lab_id = $2 AND student_id = $3`,
        [submissionId, labId, studentId],
      );
      const row = rows[0];
      return row && { ...row, submittedAt: isoRequired(row.submittedAt) };
    },
  };
}
