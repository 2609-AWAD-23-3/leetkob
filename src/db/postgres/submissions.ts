import type { Submission } from '../../shared/domain/index.js';
import type {
  CountedSubmission,
  SubmissionStore,
} from '../submission-store.js';
import { normalizeLabKey } from '../lab-creation.js';
import {
  codeFingerprint,
  validateIntake,
  validateSubmissionQuery,
  SUBMISSION_TTL_MS,
} from '../submission-intake.js';
import { requireId } from '../validation.js';
import { notifySubmissionChanged } from './realtime.js';
import {
  isoRequired,
  transaction,
  type PostgresContext,
  type Queryable,
} from './client.js';

export interface SubmissionRow {
  id: string;
  lab_id: string;
  student_id: string;
  code: string;
  submitted_at: Date;
  status: Submission['status'];
  judge_result: Submission['judgeResult'];
  seq: string;
}

export function toSubmission(row: SubmissionRow): Submission {
  return {
    id: row.id,
    labId: row.lab_id,
    studentId: row.student_id,
    code: row.code,
    submittedAt: isoRequired(row.submitted_at),
    status: row.status,
    judgeResult: row.judge_result,
  };
}

// The last submission received in [opens_at, deadline) of each student
// (FAQ-02), ordered by arrival. Ties on time go to the later insert.
export const COUNTED_WINDOW_SQL =
  's.submitted_at >= l.opens_at AND s.submitted_at < l.deadline';
export const SUBMISSION_RECENCY_SQL = 's.submitted_at DESC, s.seq DESC';

export const COUNTED_SUBMISSIONS_SQL = `
  SELECT counted.* FROM (
    SELECT DISTINCT ON (s.student_id) s.*
    FROM submissions s JOIN labs l ON l.id = s.lab_id
    WHERE s.lab_id = $1
      AND ${COUNTED_WINDOW_SQL}
    ORDER BY s.student_id, ${SUBMISSION_RECENCY_SQL}
  ) counted
  ORDER BY counted.seq`;

const countedForStudentSql = `
  SELECT s.id AS "submissionId",
         EXISTS (SELECT 1 FROM publications WHERE lab_id = $1) AS final
  FROM (${COUNTED_SUBMISSIONS_SQL}) s
  WHERE s.student_id = $2`;

type SummaryRow = Pick<
  SubmissionRow,
  'id' | 'lab_id' | 'student_id' | 'submitted_at' | 'status' | 'seq'
> & { verdict: NonNullable<Submission['judgeResult']>['verdict'] | null };

export async function enqueueJob(
  db: Queryable,
  ctx: PostgresContext,
  submissionId: string,
  traceContext: string | null = null,
  requestedBy?: string,
  enqueuedAt: string | null = null,
): Promise<void> {
  await db.query(
    'INSERT INTO jobs (id, submission_id, trace_context,requeued_by,requeued_at,enqueued_at) VALUES ($1,$2,$3,$4,$5,$6)',
    [
      ctx.newId(),
      submissionId,
      traceContext ?? null,
      requestedBy ?? null,
      requestedBy === undefined ? null : enqueuedAt,
      enqueuedAt,
    ],
  );
}

// Takes the lab lock that serializes Publish. False once published, or when the
// requester is not a TA of the class: membership can change between HTTP
// authorization and taking the lock.
async function lockForRequeue(
  client: Queryable,
  labId: string,
  requestedBy: string | undefined,
): Promise<boolean> {
  await client.query('SELECT 1 FROM labs WHERE id = $1 FOR UPDATE', [labId]);
  const published = await client.query(
    'SELECT 1 FROM publications WHERE lab_id = $1',
    [labId],
  );
  if (published.rowCount) return false;
  if (requestedBy === undefined) return true;
  const access = await client.query(
    `SELECT 1 FROM labs l
     JOIN class_memberships m ON m.class_id=l.class_id
     JOIN users u ON u.id=m.user_id
     WHERE l.id=$1 AND m.user_id=$2 AND m.role='TA' AND u.role='TA'
     FOR SHARE OF m,u`,
    [labId, requestedBy],
  );
  return Boolean(access.rowCount);
}

export function createSubmissionStore(ctx: PostgresContext): SubmissionStore {
  const { pool } = ctx;
  return {
    async submitIdempotently(value, requestKey) {
      const submittedAt = ctx.now();
      const input = {
        labId: value.labId,
        studentId: value.studentId,
        code: value.code,
      };
      validateIntake(input);
      const key = normalizeLabKey(requestKey);
      const fingerprint = codeFingerprint(input.code);
      await ctx.ready;
      return transaction(pool, async (client) => {
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',
          [
            JSON.stringify([
              't04-submission',
              input.studentId,
              input.labId,
              key,
            ]),
          ],
        );
        await client.query('SELECT 1 FROM labs WHERE id = $1 FOR UPDATE', [
          input.labId,
        ]);
        const lab = (
          await client.query<{ opens_at: Date; deadline: Date }>(
            `SELECT l.opens_at,l.deadline FROM labs l
          JOIN class_memberships m ON m.class_id=l.class_id AND m.user_id=$2 AND m.role='student'
          JOIN users u ON u.id=m.user_id AND u.role='student' WHERE l.id=$1`,
            [input.labId, input.studentId],
          )
        ).rows[0];
        if (!lab) return { kind: 'not-found' };
        const now = ctx.nowMs();
        const args = [input.studentId, input.labId, key];
        const existing = (
          await client.query<{
            fingerprint: string;
            submission_id: string;
            expires_at: Date;
          }>(
            'SELECT fingerprint,submission_id,expires_at FROM submission_intake_requests WHERE student_id=$1 AND lab_id=$2 AND key=$3',
            args,
          )
        ).rows[0];
        if (existing && existing.expires_at.getTime() > now) {
          if (existing.fingerprint !== fingerprint) return { kind: 'conflict' };
          const row = (
            await client.query<SubmissionRow>(
              'SELECT * FROM submissions WHERE id=$1',
              [existing.submission_id],
            )
          ).rows[0];
          if (!row) throw new Error('Missing idempotent submission');
          return { kind: 'replayed', submission: toSubmission(row) };
        }
        if (
          (
            await client.query('SELECT 1 FROM publications WHERE lab_id = $1', [
              input.labId,
            ])
          ).rowCount
        )
          return { kind: 'not-open' };
        const received = Date.parse(submittedAt);
        if (
          received < lab.opens_at.getTime() ||
          received >= lab.deadline.getTime()
        )
          return { kind: 'not-open' };
        if (existing)
          await client.query(
            'DELETE FROM submission_intake_requests WHERE student_id=$1 AND lab_id=$2 AND key=$3',
            args,
          );
        const row = (
          await client.query<SubmissionRow>(
            `INSERT INTO submissions (id,lab_id,student_id,code,submitted_at,status)
          VALUES ($1,$2,$3,$4,$5,'queued') RETURNING *`,
            [
              ctx.newId(),
              input.labId,
              input.studentId,
              input.code,
              submittedAt,
            ],
          )
        ).rows[0]!;
        await enqueueJob(client, ctx, row.id, value.traceContext ?? null);
        const keyCreatedAt = ctx.nowMs();
        await client.query(
          `INSERT INTO submission_intake_requests (student_id,lab_id,key,fingerprint,submission_id,created_at,expires_at)
          VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            ...args,
            fingerprint,
            row.id,
            new Date(keyCreatedAt).toISOString(),
            new Date(keyCreatedAt + SUBMISSION_TTL_MS).toISOString(),
          ],
        );
        await notifySubmissionChanged(client, row.id, ctx.realtimeChannel);
        return { kind: 'created', submission: toSubmission(row) };
      });
    },
    async listSubmissionSummaries(query) {
      validateSubmissionQuery(query);
      await ctx.ready;
      const args: unknown[] = [query.labId];
      const where = ['lab_id=$1'];
      if (query.studentId !== undefined) {
        args.push(query.studentId);
        where.push(`student_id=$${args.length}`);
      }
      if (query.status !== undefined) {
        args.push(query.status);
        where.push(`status=$${args.length}`);
      }
      if (query.after) {
        args.push(query.after.submittedAt, query.after.seq);
        where.push(
          `(submitted_at,seq)<($${args.length - 1}::timestamptz,$${args.length}::bigint)`,
        );
      }
      args.push(query.limit + 1);
      const pageSql = `SELECT id,lab_id,student_id,submitted_at,status,seq,judge_result->>'verdict' AS verdict
        FROM submissions WHERE ${where.join(' AND ')} ORDER BY submitted_at DESC,seq DESC LIMIT $${args.length}`;
      let counted: CountedSubmission | null = null;
      let rows: SummaryRow[];
      if (query.studentId === undefined) {
        rows = (await pool.query<SummaryRow>(pageSql, args)).rows;
      } else {
        // One statement reads the page and the lab-wide selection from the same
        // database snapshot. The left joins retain metadata even for an empty page.
        const result = await pool.query<
          (SummaryRow | { id: null }) & {
            counted_id: string | null;
            counted_final: boolean | null;
          }
        >(
          `WITH page AS (${pageSql})
           SELECT page.*, chosen."submissionId" AS counted_id, chosen.final AS counted_final
           FROM (VALUES (1)) AS scope
           LEFT JOIN (${countedForStudentSql}) chosen ON true
           LEFT JOIN page ON true
           ORDER BY page.submitted_at DESC, page.seq DESC`,
          args,
        );
        const first = result.rows[0];
        if (first?.counted_id != null)
          counted = {
            submissionId: first.counted_id,
            final: first.counted_final === true,
          };
        rows = result.rows.filter((row) => row.id !== null);
      }
      const page = rows.slice(0, query.limit);
      const last = page.at(-1);
      return {
        counted,
        submissions: page.map((row) => ({
          id: row.id,
          labId: row.lab_id,
          studentId: row.student_id,
          submittedAt: isoRequired(row.submitted_at),
          status: row.status,
          verdict: row.verdict,
        })),
        next:
          rows.length > query.limit && last
            ? { submittedAt: isoRequired(last.submitted_at), seq: last.seq }
            : null,
      };
    },
    async getCountedSubmission(labId, studentId) {
      await ctx.ready;
      const { rows } = await pool.query<CountedSubmission>(
        countedForStudentSql,
        [labId, studentId],
      );
      return rows[0] ?? null;
    },
    async submit({ labId, studentId, code, traceContext }) {
      // Preserve server receive time, even if readiness or database I/O
      // waits until after the deadline. Never take this value from input.
      const submittedAt = ctx.now();
      await ctx.ready;
      requireId(labId, 'labId');
      requireId(studentId, 'studentId');
      if (typeof code !== 'string')
        throw new TypeError('code must be a string');
      return transaction(pool, async (client) => {
        await client.query('SELECT 1 FROM labs WHERE id = $1 FOR UPDATE', [
          labId,
        ]);
        if (
          (
            await client.query('SELECT 1 FROM publications WHERE lab_id = $1', [
              labId,
            ])
          ).rowCount
        )
          throw new TypeError('Lab is already published');
        const refs = await client.query(
          `SELECT (SELECT count(*) FROM labs WHERE id = $1)::int AS labs,
                  (SELECT count(*) FROM users WHERE id = $2)::int AS users`,
          [labId, studentId],
        );
        if (refs.rows[0].labs === 0) throw new TypeError('Unknown lab');
        if (refs.rows[0].users === 0) throw new TypeError('Unknown student');
        // Submission and job are written in the same transaction.
        const { rows } = await client.query<SubmissionRow>(
          `INSERT INTO submissions (id, lab_id, student_id, code, submitted_at, status)
           VALUES ($1, $2, $3, $4, $5, 'queued') RETURNING *`,
          [ctx.newId(), labId, studentId, code, submittedAt],
        );
        const row = rows[0] as SubmissionRow;
        await enqueueJob(client, ctx, row.id, traceContext ?? null);
        await notifySubmissionChanged(client, row.id, ctx.realtimeChannel);
        return toSubmission(row);
      });
    },

    async getSubmission(submissionId) {
      await ctx.ready;
      const { rows } = await pool.query<SubmissionRow>(
        'SELECT * FROM submissions WHERE id = $1',
        [submissionId],
      );
      return rows[0] ? toSubmission(rows[0]) : undefined;
    },

    async listSubmissions(labId, studentId) {
      await ctx.ready;
      const { rows } = await pool.query<SubmissionRow>(
        `SELECT * FROM submissions WHERE lab_id = $1 AND student_id = $2
         ORDER BY seq DESC`,
        [labId, studentId],
      );
      return rows.map(toSubmission);
    },

    async listCountedSubmissions(labId) {
      await ctx.ready;
      const { rows } = await pool.query<SubmissionRow>(
        COUNTED_SUBMISSIONS_SQL,
        [labId],
      );
      return rows.map(toSubmission);
    },

    async listSubmissionRequeues(submissionId) {
      await ctx.ready;
      const { rows } = await pool.query<{
        requeued_by: string;
        requeued_at: Date;
      }>(
        'SELECT requeued_by,requeued_at FROM jobs WHERE submission_id=$1 AND requeued_by IS NOT NULL ORDER BY seq',
        [submissionId],
      );
      return rows.map((row) => ({
        requestedBy: row.requeued_by,
        requestedAt: isoRequired(row.requeued_at),
      }));
    },

    async listLabRequeues(labId) {
      await ctx.ready;
      const { rows } = await pool.query<{
        submission_id: string;
        student_id: string;
        requeued_by: string;
        display_name: string;
        requeued_at: Date;
      }>(
        `SELECT j.submission_id, s.student_id, j.requeued_by, u.display_name, j.requeued_at
         FROM jobs j
         JOIN submissions s ON s.id = j.submission_id
         JOIN users u ON u.id = j.requeued_by
         WHERE s.lab_id = $1 AND j.requeued_by IS NOT NULL
         ORDER BY j.seq DESC`,
        [labId],
      );
      return rows.map((row) => ({
        submissionId: row.submission_id,
        studentId: row.student_id,
        requestedBy: row.requeued_by,
        requestedByDisplayName: row.display_name,
        requestedAt: isoRequired(row.requeued_at),
      }));
    },

    async requeue(submissionId, traceContext = null, requestedBy) {
      await ctx.ready;
      return transaction(pool, async (client) => {
        const row = (
          await client.query<{ lab_id: string }>(
            'SELECT lab_id FROM submissions WHERE id = $1',
            [submissionId],
          )
        ).rows[0];
        if (!row) return false;
        if (!(await lockForRequeue(client, row.lab_id, requestedBy)))
          return false;
        const updated = await client.query(
          `UPDATE submissions SET status = 'queued'
           WHERE id = $1 AND status = 'failed' RETURNING id`,
          [submissionId],
        );
        if (!updated.rowCount) return false;
        await enqueueJob(
          client,
          ctx,
          submissionId,
          traceContext,
          requestedBy,
          ctx.now(),
        );
        await notifySubmissionChanged(
          client,
          submissionId,
          ctx.realtimeChannel,
        );
        return true;
      });
    },

    async requeueFailed(labId, requestedBy, traceContext = null) {
      await ctx.ready;
      return transaction(pool, async (client) => {
        if (!(await lockForRequeue(client, labId, requestedBy))) return [];
        const { rows } = await client.query<{ id: string; seq: string }>(
          `UPDATE submissions SET status = 'queued'
           WHERE lab_id = $1 AND status = 'failed'
             AND id IN (SELECT id FROM (${COUNTED_SUBMISSIONS_SQL}) c)
           RETURNING id, seq`,
          [labId],
        );
        const now = ctx.now();
        const ids = rows
          .sort((a, b) => Number(a.seq) - Number(b.seq))
          .map(({ id }) => id);
        for (const id of ids) {
          await enqueueJob(client, ctx, id, traceContext, requestedBy, now);
          await notifySubmissionChanged(client, id, ctx.realtimeChannel);
        }
        return ids;
      });
    },
  };
}
