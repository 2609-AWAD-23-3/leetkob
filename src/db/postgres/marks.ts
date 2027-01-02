import type {
  Evidence,
  JudgeVerdict,
  Submission,
  TaDecision,
} from '../../shared/domain/index.js';
import {
  appealDeadline,
  compareStudentNames,
  computeMark,
  isValidScore,
  requireReason,
  roundScore,
  summarizeDeductions,
  type Appeal,
  type AppealStatus,
  type Mark,
  type MarkStore,
  type MarkSource,
} from '../mark-store.js';
import {
  isoRequired,
  iso,
  transaction,
  type PostgresContext,
  type Queryable,
} from './client.js';
import { notifyMarkChanged, notifyRealtime } from './realtime.js';
import { COUNTED_SUBMISSIONS_SQL } from './submissions.js';

interface SubmissionRow {
  id: string;
  lab_id: string;
  student_id: string;
  status: Submission['status'];
  judge_result: Submission['judgeResult'];
}

interface AppealRow {
  id: string;
  submission_id: string;
  lab_id: string;
  constraint_id: string;
  explanation: string;
  status: AppealStatus;
  created_at: Date;
  decided_by: string | null;
  decider_name: string | null;
  decided_at: Date | null;
  decision_reason: string | null;
}

const SUBMISSION_COLUMNS = 'id, lab_id, student_id, status, judge_result';
const APPEAL_SELECT = `
  SELECT a.id, a.submission_id, a.lab_id, a.constraint_id, a.explanation,
         a.status, a.created_at, a.decided_by, u.display_name AS decider_name,
         a.decided_at, a.decision_reason
  FROM appeals a LEFT JOIN users u ON u.id = a.decided_by`;

function toAppeal(row: AppealRow): Appeal {
  return {
    id: row.id,
    submissionId: row.submission_id,
    labId: row.lab_id,
    constraintId: row.constraint_id,
    explanation: row.explanation,
    status: row.status,
    createdAt: isoRequired(row.created_at),
    decidedBy: row.decided_by
      ? { id: row.decided_by, displayName: row.decider_name ?? '' }
      : null,
    decidedAt: iso(row.decided_at),
    decisionReason: row.decision_reason,
  };
}

async function countedId(
  db: Queryable,
  labId: string,
  studentId: string,
): Promise<string | undefined> {
  const { rows } = await db.query<{ id: string }>(
    `SELECT s.id FROM (${COUNTED_SUBMISSIONS_SQL}) s WHERE s.student_id = $2`,
    [labId, studentId],
  );
  return rows[0]?.id;
}

async function readSubmission(
  db: Queryable,
  submissionId: string,
  lock = false,
): Promise<SubmissionRow | undefined> {
  const { rows } = await db.query<SubmissionRow>(
    `SELECT ${SUBMISSION_COLUMNS} FROM submissions WHERE id = $1
     ${lock ? 'FOR UPDATE' : ''}`,
    [submissionId],
  );
  return rows[0];
}

// Reads everything computeMark needs, so both Stores compute marks the same way.
async function loadMark(
  db: Queryable,
  labId: string,
  submission: SubmissionRow | undefined,
): Promise<Mark> {
  const constraints = await db.query<{
    id: string;
    text: string;
    deduction: number;
  }>(
    'SELECT id, text, deduction FROM lab_constraints WHERE lab_id = $1 ORDER BY position',
    [labId],
  );
  const source: MarkSource = {
    submissionId: submission?.id ?? null,
    judgeVerdict:
      submission?.status === 'judged'
        ? ((submission.judge_result?.verdict as JudgeVerdict | undefined) ??
          null)
        : null,
    constraints: constraints.rows,
    verdicts: new Map(),
    appeals: [],
    events: [],
  };
  if (submission) {
    const verdicts = await db.query<{
      constraint_id: string;
      verdict: string;
      ta_decision: TaDecision | null;
      evidence: Evidence[];
      ta_evidence: Evidence[];
      reason: string | null;
    }>(
      `SELECT constraint_id, verdict, ta_decision, evidence, ta_evidence, reason
       FROM verdicts WHERE submission_id = $1`,
      [submission.id],
    );
    for (const row of verdicts.rows)
      source.verdicts.set(row.constraint_id, {
        verdict: row.verdict,
        taDecision: row.ta_decision,
        evidence: row.evidence,
        taEvidence: row.ta_evidence,
        reason: row.reason,
      });
    const appeals = await db.query<AppealRow>(
      `${APPEAL_SELECT} WHERE a.submission_id = $1 ORDER BY a.seq`,
      [submission.id],
    );
    source.appeals = appeals.rows.map(toAppeal);
    const events = await db.query<{
      kind: 'adjustment' | 'appeal-accepted';
      score_before: string;
      score_after: string;
      reason: string;
      changed_by: string;
      display_name: string;
      changed_at: Date;
      appeal_id: string | null;
    }>(
      `SELECT e.kind, e.score_before, e.score_after, e.reason, e.changed_by,
              u.display_name, e.changed_at, e.appeal_id
       FROM mark_events e JOIN users u ON u.id = e.changed_by
       WHERE e.submission_id = $1 ORDER BY e.seq`,
      [submission.id],
    );
    source.events = events.rows.map((row) => ({
      kind: row.kind,
      scoreBefore: Number(row.score_before),
      scoreAfter: Number(row.score_after),
      reason: row.reason,
      by: { id: row.changed_by, displayName: row.display_name },
      at: isoRequired(row.changed_at),
      appealId: row.appeal_id,
    }));
  }
  return computeMark(source);
}

async function requireUser(db: Queryable, userId: string): Promise<void> {
  const found = await db.query('SELECT 1 FROM users WHERE id = $1', [userId]);
  if (!found.rowCount) throw new TypeError('Unknown user');
}

async function publishedAt(
  db: Queryable,
  labId: string,
): Promise<string | undefined> {
  const { rows } = await db.query<{ published_at: Date }>(
    'SELECT published_at FROM publications WHERE lab_id = $1',
    [labId],
  );
  return rows[0] ? isoRequired(rows[0].published_at) : undefined;
}

export function createMarkStore(ctx: PostgresContext): MarkStore {
  const { pool } = ctx;
  const notify = (db: Queryable, submission: SubmissionRow) =>
    notifyMarkChanged(
      db,
      {
        labId: submission.lab_id,
        studentId: submission.student_id,
        submissionId: submission.id,
      },
      ctx.realtimeChannel,
    );

  return {
    async getStudentMark(labId, studentId) {
      await ctx.ready;
      const lab = await pool.query('SELECT 1 FROM labs WHERE id = $1', [labId]);
      if (!lab.rowCount) return undefined;
      const id = await countedId(pool, labId, studentId);
      return loadMark(
        pool,
        labId,
        id ? await readSubmission(pool, id) : undefined,
      );
    },

    async getSubmissionMark(submissionId) {
      await ctx.ready;
      const submission = await readSubmission(pool, submissionId);
      return submission
        ? loadMark(pool, submission.lab_id, submission)
        : undefined;
    },

    async getSubmissionPlace(submissionId) {
      await ctx.ready;
      const { rows } = await pool.query<{
        lab_id: string;
        class_id: string;
        student_id: string;
        published: boolean;
      }>(
        `SELECT s.lab_id, l.class_id, s.student_id,
                EXISTS (SELECT 1 FROM publications p WHERE p.lab_id = s.lab_id)
                  AS published
         FROM submissions s JOIN labs l ON l.id = s.lab_id WHERE s.id = $1`,
        [submissionId],
      );
      const row = rows[0];
      if (!row) return undefined;
      return {
        submissionId,
        labId: row.lab_id,
        classId: row.class_id,
        studentId: row.student_id,
        published: row.published,
        counted:
          (await countedId(pool, row.lab_id, row.student_id)) === submissionId,
      };
    },

    async listLabMarks(labId) {
      await ctx.ready;
      const lab = await pool.query<{ class_id: string }>(
        'SELECT class_id FROM labs WHERE id = $1',
        [labId],
      );
      const classId = lab.rows[0]?.class_id;
      if (!classId) return undefined;
      const published = (await publishedAt(pool, labId)) !== undefined;
      const students = await pool.query<{
        id: string;
        displayName: string;
        username: string;
        student_number: string | null;
      }>(
        `SELECT u.id, u.display_name AS "displayName", u.username, u.student_number FROM class_memberships m
         JOIN users u ON u.id = m.user_id
         WHERE m.class_id = $1 AND m.role = 'student'`,
        [classId],
      );
      const counted = await pool.query<SubmissionRow>(
        `SELECT ${SUBMISSION_COLUMNS} FROM (${COUNTED_SUBMISSIONS_SQL}) s`,
        [labId],
      );
      const byStudent = new Map(counted.rows.map((r) => [r.student_id, r]));
      const rows = [];
      for (const student of students.rows.sort(compareStudentNames)) {
        const mark = await loadMark(pool, labId, byStudent.get(student.id));
        rows.push({
          studentId: student.id,
          displayName: student.displayName,
          username: student.username,
          studentNumber: student.student_number,
          submissionId: mark.submissionId,
          score: published ? mark.score : null,
          ...summarizeDeductions(mark.deductions),
        });
      }
      return rows;
    },

    async createAppeal({ submissionId, constraintId, explanation }) {
      requireReason(explanation, 'explanation');
      // Server time when the request arrives, before waiting for readiness or
      // the lock (contract section 4), as submit does for submittedAt.
      const now = ctx.now();
      await ctx.ready;
      return transaction(pool, async (client) => {
        // Steps 4-9 under the submission lock: concurrent appeals serialize.
        const submission = await readSubmission(client, submissionId, true);
        if (!submission) return { kind: 'not-found' } as const;
        const published = await publishedAt(client, submission.lab_id);
        if (!published) return { kind: 'not-published' } as const;
        if (
          (await countedId(
            client,
            submission.lab_id,
            submission.student_id,
          )) !== submission.id
        )
          return { kind: 'not-counted' } as const;
        const deadline = appealDeadline(published);
        if (Date.parse(now) >= Date.parse(deadline))
          return { kind: 'window-closed', appealDeadline: deadline } as const;
        const mark = await loadMark(client, submission.lab_id, submission);
        const deduction = mark.deductions.find(
          (d) => d.constraintId === constraintId,
        );
        if (!deduction) return { kind: 'deduction-not-found' } as const;
        if (deduction.appeal)
          return {
            kind: 'already-exists',
            appealId: deduction.appeal.id,
          } as const;
        const id = ctx.newId();
        await client.query(
          `INSERT INTO appeals (id, submission_id, lab_id, constraint_id,
             explanation, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            id,
            submission.id,
            submission.lab_id,
            constraintId,
            explanation,
            now,
          ],
        );
        const { rows } = await client.query<AppealRow>(
          `${APPEAL_SELECT} WHERE a.id = $1`,
          [id],
        );
        await notifyRealtime(
          client,
          { type: 'appeal', labId: submission.lab_id },
          ctx.realtimeChannel,
        );
        return { kind: 'created', appeal: toAppeal(rows[0]!) } as const;
      });
    },

    async getAppeal(appealId) {
      await ctx.ready;
      const { rows } = await pool.query<
        AppealRow & { class_id: string; student_id: string }
      >(
        `SELECT q.*, l.class_id, s.student_id FROM (${APPEAL_SELECT}) q
         JOIN labs l ON l.id = q.lab_id
         JOIN submissions s ON s.id = q.submission_id
         WHERE q.id = $1`,
        [appealId],
      );
      const row = rows[0];
      return row
        ? {
            appeal: toAppeal(row),
            classId: row.class_id,
            studentId: row.student_id,
          }
        : undefined;
    },

    async listLabAppeals(labId, status) {
      await ctx.ready;
      const { rows } = await pool.query<AppealRow>(
        `${APPEAL_SELECT}
         WHERE a.lab_id = $1 AND ($2::text IS NULL OR a.status = $2)
         ORDER BY a.created_at, a.seq`,
        [labId, status ?? null],
      );
      return rows.map(toAppeal);
    },

    async listTaAppeals(taId, status) {
      await ctx.ready;
      const { rows } = await pool.query<
        AppealRow & {
          lab_title: string;
          class_id: string;
          class_name: string;
          student_id: string;
          student_name: string;
        }
      >(
        `SELECT q.*, l.title AS lab_title, c.id AS class_id, c.name AS class_name,
                s.student_id, student.display_name AS student_name
         FROM (${APPEAL_SELECT}) q
         JOIN labs l ON l.id = q.lab_id
         JOIN classes c ON c.id = l.class_id
         JOIN class_memberships m ON m.class_id = c.id AND m.user_id = $1 AND m.role = 'TA'
         JOIN submissions s ON s.id = q.submission_id
         JOIN users student ON student.id = s.student_id
         WHERE q.status = $2 ORDER BY q.created_at, q.id COLLATE "C"`,
        [taId, status],
      );
      return rows.map((row) => ({
        ...toAppeal(row),
        labTitle: row.lab_title,
        classId: row.class_id,
        className: row.class_name,
        student: { id: row.student_id, displayName: row.student_name },
      }));
    },

    async decideAppeal({ appealId, taId, decision, reason }) {
      requireReason(reason, 'reason');
      if (decision !== 'accepted' && decision !== 'rejected')
        throw new TypeError('decision must be accepted or rejected');
      await ctx.ready;
      await requireUser(pool, taId);
      return transaction(pool, async (client) => {
        const found = await client.query<{ submission_id: string }>(
          'SELECT submission_id FROM appeals WHERE id = $1',
          [appealId],
        );
        const submissionId = found.rows[0]?.submission_id;
        if (!submissionId) return { kind: 'not-found' } as const;
        // Same lock as appeals and adjustments, then read the appeal again.
        const submission = (await readSubmission(client, submissionId, true))!;
        const current = await client.query<{ status: AppealStatus }>(
          'SELECT status FROM appeals WHERE id = $1',
          [appealId],
        );
        const status = current.rows[0]!.status;
        if (status !== 'pending')
          return { kind: 'already-decided', status } as const;
        const before = await loadMark(client, submission.lab_id, submission);
        const now = ctx.now();
        await client.query(
          `UPDATE appeals SET status = $2, decided_by = $3, decided_at = $4,
             decision_reason = $5
           WHERE id = $1`,
          [appealId, decision, taId, now, reason],
        );
        if (decision === 'accepted') {
          const after = await loadMark(client, submission.lab_id, submission);
          await client.query(
            `INSERT INTO mark_events (id, submission_id, lab_id, kind,
               score_before, score_after, reason, changed_by, changed_at,
               appeal_id)
             VALUES ($1, $2, $3, 'appeal-accepted', $4, $5, $6, $7, $8, $9)`,
            [
              ctx.newId(),
              submission.id,
              submission.lab_id,
              before.score,
              after.computedScore,
              reason,
              taId,
              now,
              appealId,
            ],
          );
        }
        // pg_notify is delivered when the transaction commits.
        await notify(client, submission);
        const appeal = await client.query<AppealRow>(
          `${APPEAL_SELECT} WHERE a.id = $1`,
          [appealId],
        );
        return {
          kind: 'decided',
          appeal: toAppeal(appeal.rows[0]!),
          mark: await loadMark(client, submission.lab_id, submission),
        } as const;
      });
    },

    async adjustMark({ submissionId, taId, score, reason }) {
      requireReason(reason, 'reason');
      if (!isValidScore(score))
        throw new TypeError('score must be 0-10 with at most two decimals');
      await ctx.ready;
      await requireUser(pool, taId);
      return transaction(pool, async (client) => {
        const submission = await readSubmission(client, submissionId, true);
        if (!submission) return { kind: 'not-found' } as const;
        if (!(await publishedAt(client, submission.lab_id)))
          return { kind: 'not-published' } as const;
        if (
          (await countedId(
            client,
            submission.lab_id,
            submission.student_id,
          )) !== submission.id
        )
          return { kind: 'not-counted' } as const;
        const before = await loadMark(client, submission.lab_id, submission);
        await client.query(
          `INSERT INTO mark_events (id, submission_id, lab_id, kind,
             score_before, score_after, reason, changed_by, changed_at)
           VALUES ($1, $2, $3, 'adjustment', $4, $5, $6, $7, $8)`,
          [
            ctx.newId(),
            submission.id,
            submission.lab_id,
            before.score,
            roundScore(score),
            reason,
            taId,
            ctx.now(),
          ],
        );
        await notify(client, submission);
        return {
          kind: 'adjusted',
          mark: await loadMark(client, submission.lab_id, submission),
        } as const;
      });
    },
  };
}
