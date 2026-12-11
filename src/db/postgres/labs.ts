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
  validateDeadlineExtension,
  type ClassLabSummary,
  type LabStore,
  type StudentLabStatus,
} from '../lab-store.js';
import { scoreAfterDeductions } from '../mark-store.js';
import { COUNTED_WINDOW_SQL, SUBMISSION_RECENCY_SQL } from './submissions.js';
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
  const { rows } = await db.query<LabRow>(
    `SELECT * FROM labs WHERE ${where} ORDER BY seq`,
    params,
  );
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const tests = await db.query(
    'SELECT * FROM lab_tests WHERE lab_id = ANY($1) ORDER BY position',
    [ids],
  );
  const constraints = await db.query(
    'SELECT * FROM lab_constraints WHERE lab_id = ANY($1) ORDER BY position',
    [ids],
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
    tests: tests.rows
      .filter((t) => t.lab_id === row.id)
      .map((t) => ({
        id: t.id,
        input: t.input,
        expectedOutput: t.expected_output,
      })),
    constraints: constraints.rows
      .filter((c) => c.lab_id === row.id)
      .map((c) => ({ id: c.id, text: c.text, deduction: c.deduction })),
    createdBy: row.created_by,
    createdAt: isoRequired(row.created_at),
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
  for (const [position, test] of lab.tests.entries()) {
    await db.query(
      `INSERT INTO lab_tests (lab_id, id, position, input, expected_output)
       VALUES ($1, $2, $3, $4, $5)`,
      [lab.id, test.id, position, test.input, test.expectedOutput],
    );
  }
  for (const [position, constraint] of lab.constraints.entries()) {
    await db.query(
      `INSERT INTO lab_constraints (lab_id, id, position, text, deduction)
       VALUES ($1, $2, $3, $4, $5)`,
      [lab.id, constraint.id, position, constraint.text, constraint.deduction],
    );
  }
}

export function createLabStore(ctx: PostgresContext): LabStore {
  return {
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
