import type {
  Evidence,
  ReviewDecisionLog,
  ReviewItem,
  TaDecision,
} from '../../shared/domain/index.js';
import type { PublicationStore } from '../publication-store.js';
import {
  pendingReviewBlockers,
  type ReviewBlocker,
  type ReviewStore,
} from '../review-store.js';
import {
  decisionFingerprint,
  requiredItems,
  reviewFingerprint,
  samplePassIds,
  type ReviewSample,
} from '../review-sampling.js';
import type { Publication, ReviewState } from '../types.js';
import {
  copyEvidence,
  requireId,
  sameEvidence,
  validateEvidenceList,
} from '../validation.js';
import {
  iso,
  isoRequired,
  transaction,
  type PostgresContext,
  type Queryable,
} from './client.js';
import { COUNTED_SUBMISSIONS_SQL } from './submissions.js';
import { notifyRealtime } from './realtime.js';
import type { VerdictRow } from './verdicts.js';

interface QueueRow extends VerdictRow {
  submission_code: string;
  lab_id: string;
  student_id: string;
  constraint_text: string;
  deduction: number;
}

// Verdicts of the counted, Accepted submissions of a lab, in submission then
// constraint order. $1 is the lab id; extra conditions go into `filter`.
function queueSql(filter = ''): string {
  return `
    SELECT v.*, s.code AS submission_code, s.lab_id, s.student_id, c.text AS constraint_text, c.deduction
    FROM (${COUNTED_SUBMISSIONS_SQL}) s
    JOIN lab_constraints c ON c.lab_id = s.lab_id
    JOIN verdicts v ON v.submission_id = s.id AND v.constraint_id = c.id
    WHERE s.status = 'judged' AND s.judge_result->>'verdict' = 'AC' ${filter}
    ORDER BY s.seq, c.position`;
}

function toReviewItem(row: QueueRow): ReviewItem {
  return {
    id: row.id,
    labId: row.lab_id,
    studentId: row.student_id,
    submissionId: row.submission_id,
    constraintId: row.constraint_id,
    constraintText: row.constraint_text,
    deduction: row.deduction,
    verdict: row.verdict,
    evidence: row.evidence,
    unsureCause: row.unsure_cause,
    reason: row.reason,
    source: row.source,
    createdAt: isoRequired(row.created_at),
    taDecision: row.ta_decision,
    taEvidence: row.ta_evidence,
    reviewedBy: row.reviewed_by,
    reviewedAt: iso(row.reviewed_at),
  };
}

async function labOfItem(
  db: Queryable,
  itemId: string,
): Promise<string | undefined> {
  const { rows } = await db.query<{ lab_id: string }>(
    `SELECT s.lab_id FROM verdicts v JOIN submissions s ON s.id = v.submission_id
     WHERE v.id = $1`,
    [itemId],
  );
  return rows[0]?.lab_id;
}

async function findQueueItem(
  db: Queryable,
  itemId: string,
  lock = false,
): Promise<QueueRow | undefined> {
  const labId = await labOfItem(db, itemId);
  if (labId === undefined) return undefined;
  const { rows } = await db.query<QueueRow>(
    queueSql('AND v.id = $2') + (lock ? ' FOR UPDATE OF v' : ''),
    [labId, itemId],
  );
  return rows[0];
}

// Review changes and publishLab all lock the lab row first, so a review can
// never commit after Publish has read the decisions (or the other way round).
async function lockLab(db: Queryable, labId: string): Promise<boolean> {
  const { rowCount } = await db.query(
    'SELECT 1 FROM labs WHERE id = $1 FOR UPDATE',
    [labId],
  );
  return rowCount === 1;
}

async function isPublished(db: Queryable, labId: string): Promise<boolean> {
  const { rowCount } = await db.query(
    'SELECT 1 FROM publications WHERE lab_id = $1',
    [labId],
  );
  return rowCount === 1;
}

async function requireReviewer(db: Queryable, taId: string): Promise<void> {
  requireId(taId, 'taId');
  const { rowCount } = await db.query('SELECT 1 FROM users WHERE id = $1', [
    taId,
  ]);
  if (!rowCount) throw new TypeError('Unknown reviewer');
}

// Establish a baseline for PA03 reviews before the upgraded store accepts work.
// A lab lock also serializes concurrent starts and decisions during rollout.
export async function backfillReviewFingerprints(
  pool: PostgresContext['pool'],
): Promise<void> {
  const labs = await pool.query<{ lab_id: string }>(
    `SELECT DISTINCT s.lab_id FROM verdicts v JOIN submissions s ON s.id = v.submission_id
     WHERE v.ta_decision IS NOT NULL AND v.review_input_fingerprint IS NULL`,
  );
  for (const { lab_id: labId } of labs.rows) {
    await transaction(pool, async (client) => {
      if (!(await lockLab(client, labId))) return;
      const { rows } = await client.query<QueueRow>(
        queueSql(
          'AND v.ta_decision IS NOT NULL AND v.review_input_fingerprint IS NULL',
        ),
        [labId],
      );
      for (const row of rows)
        await client.query(
          'UPDATE verdicts SET review_input_fingerprint = $2 WHERE id = $1',
          [row.id, decisionFingerprint(toReviewItem(row), row.submission_code)],
        );
    });
  }
}

async function applyDecision(
  db: Queryable,
  ctx: PostgresContext,
  item: QueueRow,
  decision: TaDecision,
  taId: string,
  evidence: Evidence[],
): Promise<void> {
  const fingerprint = decisionFingerprint(
    toReviewItem(item),
    item.submission_code,
  );
  if (
    item.review_input_fingerprint === fingerprint &&
    item.ta_decision === decision &&
    item.reviewed_by === taId &&
    sameEvidence(item.ta_evidence, evidence)
  )
    return; // identical repeat: nothing changes, nothing is logged
  const changedAt = ctx.now();
  const stored = JSON.stringify(copyEvidence(evidence));
  await db.query(
    `INSERT INTO review_decisions (item_id, changed_by, changed_at, previous, next, evidence, original_verdict)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      item.id,
      taId,
      changedAt,
      item.ta_decision,
      decision,
      stored,
      item.verdict,
    ],
  );
  await db.query(
    `UPDATE verdicts SET ta_decision = $2, ta_evidence = $3, reviewed_by = $4,
       reviewed_at = $5, review_input_fingerprint = $6 WHERE id = $1`,
    [item.id, decision, stored, taId, changedAt, fingerprint],
  );
}

// Caller holds the lab row lock. All inputs and persisted selection share it
// with submission intake, requeue and worker completion.
async function snapshot(ctx: PostgresContext, db: Queryable, labId: string) {
  const lab = (
    await db.query<{ deadline: Date }>(
      'SELECT deadline FROM labs WHERE id = $1',
      [labId],
    )
  ).rows[0];
  if (!lab) return undefined;
  const counted = (
    await db.query<{
      id: string;
      student_id: string;
      status: 'queued' | 'judging' | 'failed' | 'judged';
      code: string;
      judge_result: { verdict?: string } | null;
    }>(COUNTED_SUBMISSIONS_SQL, [labId])
  ).rows;
  const constraints = (
    await db.query(
      'SELECT id, text, deduction FROM lab_constraints WHERE lab_id = $1 ORDER BY position',
      [labId],
    )
  ).rows;
  const rows = (await db.query<QueueRow>(queueSql(), [labId])).rows;
  const published = await isPublished(db, labId);
  for (const row of rows) {
    if (published) break;
    if (
      row.ta_decision !== null &&
      row.review_input_fingerprint !== null &&
      row.review_input_fingerprint !==
        decisionFingerprint(toReviewItem(row), row.submission_code)
    ) {
      await db.query(
        `UPDATE verdicts SET ta_decision = NULL, ta_evidence = '[]', reviewed_by = NULL,
        reviewed_at = NULL, review_input_fingerprint = NULL WHERE id = $1`,
        [row.id],
      );
      row.ta_decision = null;
      row.ta_evidence = [];
      row.reviewed_by = null;
      row.reviewed_at = null;
      row.review_input_fingerprint = null;
    }
  }
  const all = rows.map(toReviewItem);
  const unfinished: ReviewBlocker[] = [];
  for (const s of counted) {
    const entry = { submissionId: s.id, studentId: s.student_id };
    if (s.status !== 'judged') unfinished.push({ ...entry, kind: s.status });
    else if (s.judge_result?.verdict === 'AC')
      for (const c of constraints)
        if (
          !rows.some(
            (v) => v.submission_id === s.id && v.constraint_id === c.id,
          )
        )
          unfinished.push({
            ...entry,
            kind: 'missing-verdict',
            constraintId: c.id,
          });
  }
  const beforeDeadline = ctx.nowMs() < lab.deadline.getTime();
  const samplingReady = !beforeDeadline && unfinished.length === 0;
  const fingerprint = reviewFingerprint([
    constraints,
    counted.map(({ id, code, status, judge_result }) => ({
      id,
      code,
      status,
      judge_result,
    })),
    rows.map(
      ({
        id,
        submission_id,
        constraint_id,
        verdict,
        evidence,
        unsure_cause,
        reason,
        source,
      }) => ({
        id,
        submission_id,
        constraint_id,
        verdict,
        evidence,
        unsure_cause,
        reason,
        source,
      }),
    ),
  ]);
  const saved = (
    await db.query<{ fingerprint: string; pass_ids: string[] }>(
      'SELECT fingerprint, pass_ids FROM review_samples WHERE lab_id = $1',
      [labId],
    )
  ).rows[0];
  let sample: ReviewSample | undefined = saved
    ? { fingerprint: saved.fingerprint, passIds: saved.pass_ids }
    : undefined;
  if (!published) {
    if (!samplingReady) {
      await db.query('DELETE FROM review_samples WHERE lab_id = $1', [labId]);
      sample = undefined;
    } else if (sample?.fingerprint !== fingerprint) {
      sample = {
        fingerprint,
        passIds: samplePassIds(all, ctx.random ?? Math.random),
      };
      await db.query(
        `INSERT INTO review_samples (lab_id, fingerprint, pass_ids) VALUES ($1, $2, $3)
        ON CONFLICT (lab_id) DO UPDATE SET fingerprint = EXCLUDED.fingerprint, pass_ids = EXCLUDED.pass_ids`,
        [labId, fingerprint, JSON.stringify(sample.passIds)],
      );
    }
  }
  const items = requiredItems(all, sample);
  const pass = items.filter((v) => v.taDecision === 'pass').length;
  const violation = items.filter((v) => v.taDecision === 'violation').length;
  const state: ReviewState = {
    samplingReady,
    queueItemCount: items.length,
    passDecisionCount: pass,
    violationDecisionCount: violation,
    pendingCount: items.length - pass - violation + unfinished.length,
  };
  return {
    state,
    items,
    beforeDeadline,
    blockers: [...unfinished, ...pendingReviewBlockers(items)],
  };
}

function toPublication(row: Record<string, unknown>): Publication {
  return {
    labId: row.lab_id as string,
    publishedAt: isoRequired(row.published_at as Date),
    publishedBy: row.published_by as string,
    summary: {
      queueItemCount: row.queue_item_count as number,
      passDecisionCount: row.pass_decision_count as number,
      violationDecisionCount: row.violation_decision_count as number,
    },
  };
}

export function createReviewStore(
  ctx: PostgresContext,
): ReviewStore & PublicationStore {
  const { pool } = ctx;
  return {
    async getReviewSnapshot(labId) {
      await ctx.ready;
      return transaction(pool, async (client) => {
        if (!(await lockLab(client, labId))) return undefined;
        return snapshot(ctx, client, labId);
      });
    },
    async listReviewItems(labId) {
      await ctx.ready;
      const { rows } = await pool.query<QueueRow>(queueSql(), [labId]);
      return rows.map(toReviewItem);
    },
    async listReviewQueue(labId) {
      return (await this.getReviewSnapshot(labId))?.items ?? [];
    },
    async getReviewItem(itemId) {
      await ctx.ready;
      const row = await findQueueItem(pool, itemId);
      return row ? toReviewItem(row) : undefined;
    },
    async getReviewState(labId) {
      return (await this.getReviewSnapshot(labId))?.state;
    },

    async decide({ itemId, decision, taId, evidence }) {
      await ctx.ready;
      return transaction(pool, async (client) => {
        await requireReviewer(client, taId);
        if (decision !== 'pass' && decision !== 'violation')
          throw new TypeError('decision must be pass or violation');
        if (evidence !== undefined) validateEvidenceList(evidence, 'evidence');
        const labId = await labOfItem(client, itemId);
        if (labId === undefined || !(await lockLab(client, labId)))
          return undefined;
        const item = await findQueueItem(client, itemId, true);
        if (!item || (await isPublished(client, item.lab_id))) return undefined;
        await applyDecision(client, ctx, item, decision, taId, evidence ?? []);
        const updated = await findQueueItem(client, itemId);
        await notifyRealtime(
          client,
          { type: 'review', labId },
          ctx.realtimeChannel,
        );
        return updated ? toReviewItem(updated) : undefined;
      });
    },

    async confirmPasses({ labId, taId }) {
      await ctx.ready;
      return transaction(pool, async (client) => {
        await requireReviewer(client, taId);
        if (!(await lockLab(client, labId))) return 0;
        if (await isPublished(client, labId)) return 0;
        const mandatory = new Set(
          (await snapshot(ctx, client, labId))?.items.map((v) => v.id),
        );
        const { rows } = await client.query<QueueRow>(
          queueSql("AND v.verdict = 'pass' AND v.ta_decision IS NULL") +
            ' FOR UPDATE OF v',
          [labId],
        );
        const selected = rows.filter((v) => mandatory.has(v.id));
        for (const item of selected)
          await applyDecision(client, ctx, item, 'pass', taId, []);
        if (selected.length > 0)
          await notifyRealtime(
            client,
            { type: 'review', labId },
            ctx.realtimeChannel,
          );
        return selected.length;
      });
    },

    async listDecisionLog(itemId) {
      await ctx.ready;
      const { rows } = await pool.query(
        'SELECT * FROM review_decisions WHERE item_id = $1 ORDER BY seq',
        [itemId],
      );
      return rows.map((row): ReviewDecisionLog => ({
        originalVerdict: row.original_verdict,
        itemId: row.item_id,
        changedBy: row.changed_by,
        changedAt: isoRequired(row.changed_at),
        previous: row.previous,
        next: row.next,
        evidence: row.evidence,
      }));
    },

    async isTaAssignedToClass(taId, classId) {
      await ctx.ready;
      const { rowCount } = await pool.query(
        `SELECT 1 FROM class_memberships
         WHERE user_id = $1 AND class_id = $2 AND role = 'TA'`,
        [taId, classId],
      );
      return rowCount === 1;
    },

    async getPublication(labId) {
      await ctx.ready;
      const { rows } = await pool.query(
        'SELECT * FROM publications WHERE lab_id = $1',
        [labId],
      );
      return rows[0] ? toPublication(rows[0]) : undefined;
    },

    async publishLab({ labId, publishedBy }) {
      await ctx.ready;
      return transaction(pool, async (client) => {
        // Locking the lab row serialises publish with other publish calls
        // and with review changes (decide, confirmPasses).
        const lab = await client.query<{ deadline: Date }>(
          'SELECT deadline FROM labs WHERE id = $1 FOR UPDATE',
          [labId],
        );
        const deadline = lab.rows[0]?.deadline;
        if (!deadline) return { kind: 'lab_not_found' };
        const existing = await client.query(
          'SELECT * FROM publications WHERE lab_id = $1',
          [labId],
        );
        if (existing.rows[0])
          return {
            kind: 'already_published',
            publication: toPublication(existing.rows[0]),
          };
        await requireReviewer(client, publishedBy);
        const now = ctx.now(); // the clock is read once per new publication
        if (Date.parse(now) < deadline.getTime())
          return { kind: 'before_deadline', deadline: isoRequired(deadline) };
        const state = (await snapshot(ctx, client, labId))?.state;
        if (!state) return { kind: 'lab_not_found' };
        if (state.pendingCount > 0)
          return { kind: 'pending_reviews', pendingCount: state.pendingCount };
        const { rows } = await client.query(
          `INSERT INTO publications (lab_id, published_at, published_by,
             queue_item_count, pass_decision_count, violation_decision_count)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
          [
            labId,
            now,
            publishedBy,
            state.queueItemCount,
            state.passDecisionCount,
            state.violationDecisionCount,
          ],
        );
        // T04 owns this publication event. T03 only emits mark changes.
        await notifyRealtime(
          client,
          { type: 'published', labId },
          ctx.realtimeChannel,
        );
        return { kind: 'published', publication: toPublication(rows[0]) };
      });
    },
  };
}
