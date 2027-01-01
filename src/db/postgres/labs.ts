import {
  DEFAULT_LAB_MODEL_COST_CAP_USD,
  type Lab,
} from '../../shared/domain/index.js';
import {
  normalizeLabKey,
  normalizeNewLab,
  labFingerprint,
  LAB_CREATION_TTL_MS,
} from '../lab-creation.js';
import {
  changedLabFields,
  constraintsMayChange,
  changedDeductionsAreCents,
  constraintChanges,
  labContent,
  validateDeadlineExtension,
  validateLabContentEdit,
  type ClassLabSummary,
  type LabContentChange,
  type LabContentSnapshot,
  type LabStore,
  type StudentLabStatus,
} from '../lab-store.js';
import { scoreAfterDeductions } from '../mark-store.js';
import { notifyRealtime, notifySubmissionChanged } from './realtime.js';
import {
  enqueueJob,
  COUNTED_SUBMISSIONS_SQL,
  COUNTED_WINDOW_SQL,
  SUBMISSION_RECENCY_SQL,
} from './submissions.js';
import {
  copyNewLab,
  requireOpensBeforeDeadline,
  validateNewLab,
} from '../validation.js';
import {
  isoRequired,
  iso,
  transaction,
  type PostgresContext,
  type Queryable,
} from './client.js';

interface LabRow {
  id: string;
  class_id: string;
  title: string;
  statement: string;
  opens_at: Date;
  deadline: Date;
  cpu_time_ms: number;
  memory_mb: number;
  model_cost_cap_usd: number;
  created_by: string;
  created_at: Date;
  content_changed_at: Date | null;
}

interface ClassLabRow extends Pick<
  LabRow,
  'id' | 'class_id' | 'title' | 'opens_at' | 'deadline' | 'created_at'
> {
  published_at: Date | null;
  last_status: StudentLabStatus['lastStatus'];
  last_verdict: StudentLabStatus['lastVerdict'];
  counted_id: string | null;
  counted_verdict: StudentLabStatus['lastVerdict'];
  pending_appeals: number;
  score_after: string | null;
  active_deductions: number[];
}

// Loads full labs (with tests and constraints in their original order).
export async function loadLabs(
  db: Queryable,
  where: string,
  params: unknown[],
): Promise<Lab[]> {
  const { rows } = await db.query<LabRow & Pick<Lab, 'tests' | 'constraints'>>(
    `SELECT l.*,
       (SELECT changed_at FROM lab_content_changes c WHERE c.lab_id = l.id
        ORDER BY revision DESC LIMIT 1) AS content_changed_at,
       COALESCE((SELECT json_agg(json_build_object(
         'id', t.id, 'input', t.input, 'expectedOutput', t.expected_output
       ) ORDER BY t.position) FROM lab_tests t WHERE t.lab_id = l.id), '[]') AS tests,
       COALESCE((SELECT json_agg(json_build_object(
         'id', c.id, 'text', c.text, 'deduction', c.deduction
       ) ORDER BY c.position) FROM lab_constraints c WHERE c.lab_id = l.id), '[]') AS constraints
     FROM labs l WHERE ${where} ORDER BY l.seq`,
    params,
  );
  return rows.map((row) => ({
    id: row.id,
    classId: row.class_id,
    title: row.title,
    statement: row.statement,
    opensAt: isoRequired(row.opens_at),
    deadline: isoRequired(row.deadline),
    limits: { cpuTimeMs: row.cpu_time_ms, memoryMb: row.memory_mb },
    modelCostCapUsd: row.model_cost_cap_usd,
    tests: row.tests,
    constraints: row.constraints,
    createdBy: row.created_by,
    createdAt: isoRequired(row.created_at),
    ...(row.content_changed_at && {
      contentChangedAt: isoRequired(row.content_changed_at),
    }),
  }));
}

export async function getLab(
  db: Queryable,
  labId: string,
): Promise<Lab | undefined> {
  return (await loadLabs(db, 'id = $1', [labId]))[0];
}

export async function insertLab(db: Queryable, lab: Lab): Promise<void> {
  await db.query(
    `INSERT INTO labs (id, class_id, title, statement, opens_at, deadline,
       cpu_time_ms, memory_mb, model_cost_cap_usd, created_by, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      lab.id,
      lab.classId,
      lab.title,
      lab.statement,
      lab.opensAt,
      lab.deadline,
      lab.limits.cpuTimeMs,
      lab.limits.memoryMb,
      lab.modelCostCapUsd,
      lab.createdBy,
      lab.createdAt,
    ],
  );
  await insertLabTests(db, lab.id, lab.tests);
  await insertLabConstraints(db, lab.id, lab.constraints);
}

async function insertLabTests(
  db: Queryable,
  labId: string,
  tests: Lab['tests'],
) {
  for (const [position, test] of tests.entries()) {
    await db.query(
      `INSERT INTO lab_tests (lab_id, id, position, input, expected_output)
       VALUES ($1, $2, $3, $4, $5)`,
      [labId, test.id, position, test.input, test.expectedOutput],
    );
  }
}

async function insertLabConstraints(
  db: Queryable,
  labId: string,
  constraints: Lab['constraints'],
) {
  for (const [position, constraint] of constraints.entries()) {
    await db.query(
      `INSERT INTO lab_constraints (lab_id, id, position, text, deduction)
       VALUES ($1, $2, $3, $4, $5)`,
      [labId, constraint.id, position, constraint.text, constraint.deduction],
    );
  }
}

async function contentBlock(
  db: Queryable,
  labId: string,
): Promise<LabContentSnapshot['blockedBy']> {
  const {
    rows: [row],
  } = await db.query<{ published: boolean; submitted: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM publications WHERE lab_id = $1) AS published,
            EXISTS (SELECT 1 FROM submissions WHERE lab_id = $1) AS submitted`,
    [labId],
  );
  if (row!.published) return 'published';
  return row!.submitted ? 'has-submissions' : null;
}

export function createLabStore(ctx: PostgresContext): LabStore {
  return {
    async getLabContent(labId) {
      await ctx.ready;
      return transaction(ctx.pool, async (client) => {
        await client.query(
          'SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY',
        );
        const lab = await getLab(client, labId);
        if (!lab) return undefined;
        const blockedBy = await contentBlock(client, labId);
        const { rows } = await client.query<{
          revision: number;
          fields: LabContentChange['fields'];
          constraint_changes: LabContentChange['constraintChanges'] | null;
          changed_at: Date;
          changed_by: string;
          display_name: string;
        }>(
          `SELECT c.*, u.display_name FROM lab_content_changes c
           JOIN users u ON u.id = c.changed_by
           WHERE c.lab_id = $1 ORDER BY c.revision DESC`,
          [labId],
        );
        return {
          content: labContent(lab),
          revision: rows[0]?.revision ?? 0,
          blockedBy,
          constraintsLimited: ctx.now() >= lab.opensAt,
          history: rows.map((row) => ({
            revision: row.revision,
            fields: row.fields,
            ...(row.constraint_changes && {
              constraintChanges: row.constraint_changes,
            }),
            changedAt: isoRequired(row.changed_at),
            changedBy: { id: row.changed_by, displayName: row.display_name },
          })),
        };
      });
    },
    async editLabContent(labId, changedBy, input) {
      const { content } = validateLabContentEdit({
        ...input.content,
        revision: input.revision,
      });
      await ctx.ready;
      return transaction(ctx.pool, async (client) => {
        // Intake and Publish use the same lab row lock.
        const access = await client.query(
          `SELECT 1 FROM labs l
           JOIN class_memberships m ON m.class_id = l.class_id
           JOIN users u ON u.id = m.user_id
           WHERE l.id = $1 AND u.id = $2 AND u.role = 'TA' AND m.role = 'TA'
           FOR UPDATE OF l FOR SHARE OF m`,
          [labId, changedBy],
        );
        if (!access.rowCount) return { kind: 'not-found' };
        const blockedBy = await contentBlock(client, labId);
        if (blockedBy === 'published') return { kind: blockedBy };
        const { rows } = await client.query<{ revision: number }>(
          'SELECT revision FROM lab_content_changes WHERE lab_id = $1 ORDER BY revision DESC LIMIT 1',
          [labId],
        );
        const revision = rows[0]?.revision ?? 0;
        if (revision !== input.revision) return { kind: 'stale' };
        const lab = (await getLab(client, labId))!;
        const fields = changedLabFields(lab, content);
        if (
          blockedBy === 'has-submissions' &&
          fields.some((field) => field !== 'constraints')
        )
          return { kind: blockedBy };
        const changes = constraintChanges(lab.constraints, content.constraints);
        if (!changedDeductionsAreCents(changes))
          return { kind: 'invalid-deduction' };
        if (fields.length === 0) return { kind: 'saved', revision };
        const changedAt = ctx.now();
        if (
          fields.includes('constraints') &&
          !constraintsMayChange(lab, content.constraints, changedAt)
        )
          return { kind: 'constraint-locked' };
        if (fields.includes('statement'))
          await client.query('UPDATE labs SET statement = $2 WHERE id = $1', [
            labId,
            content.statement,
          ]);
        if (fields.includes('tests')) {
          await client.query('DELETE FROM lab_tests WHERE lab_id = $1', [
            labId,
          ]);
          await insertLabTests(client, labId, content.tests);
        }
        if (changes.length && blockedBy === 'has-submissions') {
          // Lock jobs before submissions (same order as claim/fail). Any worker
          // already reading an older version must lose its lease before we commit.
          const pending = await client.query<{
            submission_id: string;
            enqueued_at: Date | null;
            trace_context: string | null;
          }>(
            `UPDATE jobs j SET done=true,lease_owner=NULL,lease_token=NULL,lease_expires_at=NULL
 FROM submissions s WHERE j.submission_id=s.id AND s.lab_id=$1 AND NOT j.done
 RETURNING j.submission_id, j.enqueued_at, j.trace_context`,
            [labId],
          );
          const affected = changes.flatMap((c) =>
            c.before ? [c.before.id] : [],
          );
          await client.query(
            `DELETE FROM verdicts v USING submissions s
 WHERE v.submission_id=s.id AND s.lab_id=$1 AND v.constraint_id=ANY($2::text[])`,
            [labId, affected],
          );
          // Only the counted attempt is graded (FAQ-02), so a superseded AC one
          // is not rechecked. Unfinished attempts still need their judge result.
          // A failed recheck resumes on any edit, also when its rule is removed.
          const updated = await client.query<{ id: string }>(
            `UPDATE submissions SET status='queued'
 WHERE lab_id=$1 AND (id=ANY($2::text[]) OR (($3 OR status='failed') AND judge_result->>'verdict'='AC'
   AND id IN (SELECT id FROM (${COUNTED_SUBMISSIONS_SQL}) c))) RETURNING id`,
            [
              labId,
              pending.rows.map((r) => r.submission_id),
              changes.some((c) => c.after !== null),
            ],
          );
          // Replacing an unfinished job keeps its wait and its trace back to the
          // request that queued it; a recheck starts a new wait.
          const replaced = new Map(
            pending.rows.map((r) => [r.submission_id, r]),
          );
          for (const { id } of updated.rows) {
            const old = replaced.get(id);
            await enqueueJob(
              client,
              ctx,
              id,
              old?.trace_context,
              undefined,
              old ? (old.enqueued_at?.toISOString() ?? null) : changedAt,
            );
            await notifySubmissionChanged(client, id, ctx.realtimeChannel);
          }
          await notifyRealtime(
            client,
            { type: 'review', labId },
            ctx.realtimeChannel,
          );
        }
        if (fields.includes('constraints')) {
          await client.query('DELETE FROM lab_constraints WHERE lab_id = $1', [
            labId,
          ]);
          await insertLabConstraints(client, labId, content.constraints);
        }
        await client.query('DELETE FROM review_samples WHERE lab_id = $1', [
          labId,
        ]);
        await client.query(
          `INSERT INTO lab_content_changes (lab_id, revision, fields, changed_at, changed_by,constraint_changes)
           VALUES ($1, $2, $3, $4, $5,$6)`,
          [
            labId,
            revision + 1,
            fields,
            changedAt,
            changedBy,
            changes.length ? JSON.stringify(changes) : null,
          ],
        );
        return { kind: 'saved', revision: revision + 1 };
      });
    },
    async listLabDeadlineChanges(labId) {
      await ctx.ready;
      const { rows } = await ctx.pool.query<{
        previous_deadline: Date;
        deadline: Date;
        changed_at: Date;
        changed_by: string;
        display_name: string;
        reason: string;
      }>(
        `SELECT c.previous_deadline, c.deadline, c.changed_at, c.changed_by,
                c.reason, u.display_name
         FROM lab_deadline_changes c JOIN users u ON u.id = c.changed_by
         WHERE c.lab_id = $1 ORDER BY c.deadline DESC`,
        [labId],
      );
      return rows.map((row) => ({
        previousDeadline: isoRequired(row.previous_deadline),
        deadline: isoRequired(row.deadline),
        changedAt: isoRequired(row.changed_at),
        changedBy: { id: row.changed_by, displayName: row.display_name },
        reason: row.reason,
      }));
    },
    async extendLabDeadline(labId, changedBy, deadline, reason) {
      const input = validateDeadlineExtension(deadline, reason);
      await ctx.ready;
      return transaction(ctx.pool, async (client) => {
        // Same lab-row lock as Publish and submission intake.
        const { rows } = await client.query<{
          deadline: Date;
          display_name: string;
        }>(
          `SELECT l.deadline, u.display_name FROM labs l
           JOIN class_memberships m ON m.class_id = l.class_id
           JOIN users u ON u.id = m.user_id
           WHERE l.id = $1 AND u.id = $2 AND u.role = 'TA' AND m.role = 'TA'
           FOR UPDATE OF l FOR SHARE OF m`,
          [labId, changedBy],
        );
        const lab = rows[0];
        if (!lab) return { kind: 'not-found' };
        const publication = await client.query(
          'SELECT 1 FROM publications WHERE lab_id = $1',
          [labId],
        );
        if (publication.rowCount) return { kind: 'published' };
        const changedAt = ctx.now();
        if (
          Date.parse(deadline) <=
          Math.max(lab.deadline.getTime(), Date.parse(changedAt))
        )
          return { kind: 'invalid-time' };
        const change = {
          ...input,
          previousDeadline: isoRequired(lab.deadline),
          changedAt,
          changedBy: { id: changedBy, displayName: lab.display_name },
        };
        await client.query('UPDATE labs SET deadline = $2 WHERE id = $1', [
          labId,
          deadline,
        ]);
        await client.query('DELETE FROM review_samples WHERE lab_id = $1', [
          labId,
        ]);
        await client.query(
          `INSERT INTO lab_deadline_changes
           (lab_id, previous_deadline, deadline, changed_at, changed_by, reason)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [labId, lab.deadline, deadline, changedAt, changedBy, change.reason],
        );
        return { kind: 'extended', change };
      });
    },
    async getLabSummary(labId) {
      await ctx.ready;
      const { rows } = await ctx.pool.query<
        Pick<
          LabRow,
          'id' | 'class_id' | 'title' | 'opens_at' | 'deadline' | 'created_at'
        >
      >(
        'SELECT id,class_id,title,opens_at,deadline,created_at FROM labs WHERE id=$1',
        [labId],
      );
      const row = rows[0];
      return row
        ? {
            id: row.id,
            classId: row.class_id,
            title: row.title,
            opensAt: isoRequired(row.opens_at),
            deadline: isoRequired(row.deadline),
            createdAt: isoRequired(row.created_at),
          }
        : undefined;
    },
    async createLabIdempotently(value, key) {
      const input = normalizeNewLab(value);
      const normalizedKey = normalizeLabKey(key);
      const fingerprint = labFingerprint(input);
      await ctx.ready;
      return transaction(ctx.pool, async (client) => {
        const scope = JSON.stringify([
          't04-lab-create',
          input.createdBy,
          input.classId,
          normalizedKey,
        ]);
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [scope],
        );
        const now = ctx.nowMs();
        const args = [input.createdBy, input.classId, normalizedKey];
        const { rows } = await client.query<{
          fingerprint: string;
          lab_id: string;
          expires_at: Date;
        }>(
          'SELECT fingerprint, lab_id, expires_at FROM lab_creation_requests WHERE created_by=$1 AND class_id=$2 AND key=$3',
          args,
        );
        const existing = rows[0];
        if (existing && existing.expires_at.getTime() > now) {
          if (existing.fingerprint !== fingerprint) return { kind: 'conflict' };
          const lab = await getLab(client, existing.lab_id);
          if (!lab) throw new Error('Missing idempotent lab');
          return { kind: 'replayed', lab };
        }
        if (
          Date.parse(input.deadline) <= now ||
          Date.parse(input.opensAt ?? new Date(now).toISOString()) >=
            Date.parse(input.deadline)
        )
          return { kind: 'invalid-time' };
        const refs = await client.query(
          'SELECT (SELECT count(*) FROM classes WHERE id=$1)::int AS classes, (SELECT count(*) FROM users WHERE id=$2)::int AS users',
          [input.classId, input.createdBy],
        );
        if (!refs.rows[0].classes || !refs.rows[0].users)
          throw new TypeError('Unknown lab class or creator');
        const copied = copyNewLab(input);
        const lab: Lab = {
          id: ctx.newId(),
          ...copied,
          modelCostCapUsd:
            copied.modelCostCapUsd ?? DEFAULT_LAB_MODEL_COST_CAP_USD,
          opensAt: input.opensAt ?? new Date(now).toISOString(),
          createdAt: new Date(now).toISOString(),
        };
        if (existing)
          await client.query(
            'DELETE FROM lab_creation_requests WHERE created_by=$1 AND class_id=$2 AND key=$3',
            args,
          );
        await insertLab(client, lab);
        await client.query(
          'INSERT INTO lab_creation_requests (created_by,class_id,key,fingerprint,lab_id,created_at,expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7)',
          [
            ...args,
            fingerprint,
            lab.id,
            lab.createdAt,
            new Date(now + LAB_CREATION_TTL_MS).toISOString(),
          ],
        );
        return { kind: 'created', lab };
      });
    },
    async listLabSummariesForClass(classId, studentId) {
      await ctx.ready;
      const { rows } = await ctx.pool.query<ClassLabRow>(
        `SELECT l.id, l.class_id, l.title, l.opens_at, l.deadline, l.created_at, p.published_at,
                latest.status AS last_status, latest.verdict AS last_verdict,
                counted.id AS counted_id, counted.verdict AS counted_verdict,
                (SELECT count(*)::int FROM appeals a
                 WHERE a.submission_id = counted.id AND a.status = 'pending') AS pending_appeals,
                (SELECT e.score_after FROM mark_events e
                 WHERE e.submission_id = counted.id ORDER BY e.seq DESC LIMIT 1) AS score_after,
                ARRAY(SELECT c.deduction FROM lab_constraints c
                      JOIN verdicts v ON v.constraint_id = c.id AND v.submission_id = counted.id
                      LEFT JOIN appeals a ON a.submission_id = v.submission_id
                           AND a.constraint_id = c.id AND a.status = 'accepted'
                      WHERE c.lab_id = l.id
                        AND v.ta_decision = 'violation' AND a.id IS NULL
                        AND counted.verdict = 'AC' AND p.published_at IS NOT NULL
                      ORDER BY c.position) AS active_deductions
         FROM labs l LEFT JOIN publications p ON p.lab_id = l.id
         LEFT JOIN LATERAL (
           SELECT s.status, s.judge_result->>'verdict' AS verdict
           FROM submissions s WHERE s.lab_id = l.id AND s.student_id = $2
           ORDER BY ${SUBMISSION_RECENCY_SQL} LIMIT 1
         ) latest ON true
         LEFT JOIN LATERAL (
           SELECT s.id, CASE WHEN s.status = 'judged' THEN s.judge_result->>'verdict' END AS verdict
           FROM submissions s WHERE s.lab_id = l.id AND s.student_id = $2
             AND ${COUNTED_WINDOW_SQL}
           ORDER BY ${SUBMISSION_RECENCY_SQL} LIMIT 1
         ) counted ON true
         WHERE l.class_id = $1
         ORDER BY l.created_at DESC, l.id COLLATE "C"`,
        [classId, studentId ?? null],
      );
      return rows.map((row): ClassLabSummary => {
        const summary = {
          id: row.id,
          classId: row.class_id,
          title: row.title,
          opensAt: isoRequired(row.opens_at),
          deadline: isoRequired(row.deadline),
          createdAt: isoRequired(row.created_at),
          publishedAt: iso(row.published_at),
        };
        if (studentId === undefined) return summary;
        const published = summary.publishedAt !== null;
        const score =
          row.score_after === null
            ? scoreAfterDeductions(
                row.counted_verdict === 'AC' ? 10 : 0,
                row.active_deductions.reduce((a, b) => a + b, 0),
              )
            : Number(row.score_after);
        return {
          ...summary,
          mine: {
            submitted: row.last_status !== null,
            lastStatus: row.last_status,
            lastVerdict: row.last_verdict,
            counted: row.counted_id
              ? { submissionId: row.counted_id, final: published }
              : null,
            published,
            score: published ? score : null,
            pendingAppeals: published ? row.pending_appeals : 0,
          },
        };
      });
    },
    async createLab(input) {
      await ctx.ready;
      validateNewLab(input);
      const createdAt = ctx.now();
      const opensAt = input.opensAt ?? createdAt;
      requireOpensBeforeDeadline(opensAt, input.deadline);
      const copied = copyNewLab(input);
      const lab: Lab = {
        id: ctx.newId(),
        ...copied,
        modelCostCapUsd:
          copied.modelCostCapUsd ?? DEFAULT_LAB_MODEL_COST_CAP_USD,
        opensAt,
        createdAt,
      };
      await transaction(ctx.pool, async (client) => {
        const refs = await client.query(
          `SELECT (SELECT count(*) FROM classes WHERE id = $1)::int AS classes,
                  (SELECT count(*) FROM users WHERE id = $2)::int AS users`,
          [lab.classId, lab.createdBy],
        );
        if (refs.rows[0].classes === 0)
          throw new TypeError('lab.classId is unknown');
        if (refs.rows[0].users === 0)
          throw new TypeError('lab.createdBy is unknown');
        await insertLab(client, lab);
      });
      return lab;
    },

    async getLab(labId) {
      await ctx.ready;
      return getLab(ctx.pool, labId);
    },

    async listLabsForUser(userId) {
      await ctx.ready;
      return loadLabs(
        ctx.pool,
        'class_id IN (SELECT class_id FROM class_memberships WHERE user_id = $1)',
        [userId],
      );
    },
  };
}
