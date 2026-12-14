import type { Lab, ReviewItem, TaDecision } from '../../shared/domain/index.js';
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
} from '../review-sampling.js';
import type { Publication, ReviewState } from '../types.js';
import {
  copyEvidence,
  sameEvidence,
  validateEvidenceList,
} from '../validation.js';
import {
  clone,
  key,
  requireId,
  type Context,
  type State,
  type StoredSubmission,
  type StoredVerdict,
} from './state.js';
import { countedSubmissions } from './submissions.js';

function isReviewable(submission: StoredSubmission): boolean {
  return (
    submission.status === 'judged' && submission.judgeResult?.verdict === 'AC'
  );
}

// Verdicts of the counted, Accepted submissions, in submission then constraint order.
function queueVerdicts(state: State, lab: Lab): StoredVerdict[] {
  const result: StoredVerdict[] = [];
  for (const submission of countedSubmissions(state, lab.id)) {
    if (!isReviewable(submission)) continue;
    for (const constraint of lab.constraints) {
      const id = state.verdictIdsByPair.get(key(submission.id, constraint.id));
      const verdict = id === undefined ? undefined : state.verdicts.get(id);
      if (verdict) result.push(verdict);
    }
  }
  return result;
}

function toReviewItem(
  state: State,
  lab: Lab,
  verdict: StoredVerdict,
): ReviewItem {
  const submission = state.submissions.get(verdict.submissionId);
  const constraint = lab.constraints.find((c) => c.id === verdict.constraintId);
  if (!submission || !constraint)
    throw new TypeError('Verdict refers to missing data');
  return {
    id: verdict.id,
    labId: lab.id,
    studentId: submission.studentId,
    submissionId: verdict.submissionId,
    constraintId: verdict.constraintId,
    constraintText: constraint.text,
    deduction: constraint.deduction,
    verdict: verdict.verdict,
    evidence: clone(verdict.evidence),
    unsureCause: verdict.unsureCause,
    reason: verdict.reason,
    source: verdict.source,
    createdAt: verdict.createdAt,
    taDecision: verdict.taDecision,
    taEvidence: clone(verdict.taEvidence),
    reviewedBy: verdict.reviewedBy,
    reviewedAt: verdict.reviewedAt,
  };
}

// Returns the lab and the stored verdict when the item is in the current queue.
function findQueueItem(
  state: State,
  itemId: string,
): { lab: Lab; verdict: StoredVerdict } | undefined {
  const verdict = state.verdicts.get(itemId);
  const submission = verdict
    ? state.submissions.get(verdict.submissionId)
    : undefined;
  const lab = submission ? state.labs.get(submission.labId) : undefined;
  if (!verdict || !lab) return undefined;
  const inQueue = queueVerdicts(state, lab).some((v) => v.id === verdict.id);
  return inQueue ? { lab, verdict } : undefined;
}

// Same rule as a foreign key to users: the reviewer must exist. Whether the
// user may review this lab (TA of the class) is checked by the API.
function requireReviewer(ctx: Context, taId: string): void {
  requireId(taId, 'taId');
  if (!ctx.state.users.has(taId)) throw new TypeError('Unknown reviewer');
}

function applyDecision(
  ctx: Context,
  verdict: StoredVerdict,
  decision: TaDecision,
  taId: string,
  evidence: StoredVerdict['taEvidence'],
): void {
  const submission = ctx.state.submissions.get(verdict.submissionId)!;
  const lab = ctx.state.labs.get(submission.labId)!;
  const fingerprint = decisionFingerprint(
    toReviewItem(ctx.state, lab, verdict),
    submission.code,
  );
  const changedAt = ctx.now();
  // Evidence is compared by line and text, so key order does not matter.
  const unchanged =
    verdict.reviewInputFingerprint === fingerprint &&
    verdict.taDecision === decision &&
    verdict.reviewedBy === taId &&
    sameEvidence(verdict.taEvidence, evidence);
  // Log every change of decision, evidence or reviewer (FAQ-10); an
  // identical repeat changes nothing and is not logged.
  if (unchanged) return;
  ctx.state.decisionLog.push({
    originalVerdict: verdict.verdict,
    itemId: verdict.id,
    changedBy: taId,
    changedAt,
    previous: verdict.taDecision,
    next: decision,
    evidence: copyEvidence(evidence),
  });
  verdict.reviewInputFingerprint = fingerprint;
  verdict.taDecision = decision;
  verdict.taEvidence = copyEvidence(evidence);
  verdict.reviewedBy = taId;
  verdict.reviewedAt = changedAt;
}

function snapshot(ctx: Context, labId: string) {
  const lab = ctx.state.labs.get(labId);
  if (!lab) return undefined;
  const verdicts = queueVerdicts(ctx.state, lab);
  for (const v of verdicts) {
    if (ctx.state.publications.has(labId)) break;
    const current = decisionFingerprint(
      toReviewItem(ctx.state, lab, v),
      ctx.state.submissions.get(v.submissionId)!.code,
    );
    if (
      v.taDecision !== null &&
      v.reviewInputFingerprint !== undefined &&
      v.reviewInputFingerprint !== current
    ) {
      v.taDecision = null;
      v.taEvidence = [];
      v.reviewedBy = null;
      v.reviewedAt = null;
      delete v.reviewInputFingerprint;
    }
  }
  const all = verdicts.map((v) => toReviewItem(ctx.state, lab, v));
  const unfinished: ReviewBlocker[] = [];
  const counted = countedSubmissions(ctx.state, labId);
  for (const submission of counted) {
    const entry = {
      submissionId: submission.id,
      studentId: submission.studentId,
    };
    if (submission.status !== 'judged') {
      unfinished.push({ ...entry, kind: submission.status });
    } else if (isReviewable(submission)) {
      for (const constraint of lab.constraints) {
        if (!ctx.state.verdictIdsByPair.has(key(submission.id, constraint.id)))
          unfinished.push({
            ...entry,
            kind: 'missing-verdict',
            constraintId: constraint.id,
          });
      }
    }
  }
  const beforeDeadline = ctx.nowMs() < Date.parse(lab.deadline);
  const samplingReady = !beforeDeadline && unfinished.length === 0;
  const fingerprint = reviewFingerprint([
    lab.constraints,
    counted.map(({ id, code, status, judgeResult }) => ({
      id,
      code,
      status,
      judgeResult,
    })),
    verdicts.map(
      ({
        id,
        submissionId,
        constraintId,
        verdict,
        evidence,
        unsureCause,
        reason,
        source,
      }) => ({
        id,
        submissionId,
        constraintId,
        verdict,
        evidence,
        unsureCause,
        reason,
        source,
      }),
    ),
  ]);
  let sample = ctx.state.reviewSamples.get(labId);
  if (!ctx.state.publications.has(labId)) {
    if (!samplingReady) {
      ctx.state.reviewSamples.delete(labId);
      sample = undefined;
    } else if (sample?.fingerprint !== fingerprint) {
      sample = {
        fingerprint,
        passIds: samplePassIds(all, ctx.random ?? Math.random),
      };
      ctx.state.reviewSamples.set(labId, sample);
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

export function createReviewStore(
  ctx: Context,
): ReviewStore & PublicationStore {
  return {
    async getReviewSnapshot(labId) {
      return snapshot(ctx, labId);
    },
    async listReviewItems(labId) {
      const lab = ctx.state.labs.get(labId);
      return lab
        ? queueVerdicts(ctx.state, lab).map((v) =>
            toReviewItem(ctx.state, lab, v),
          )
        : [];
    },
    async listReviewQueue(labId) {
      return snapshot(ctx, labId)?.items ?? [];
    },

    async getReviewItem(itemId) {
      const found = findQueueItem(ctx.state, itemId);
      return found
        ? toReviewItem(ctx.state, found.lab, found.verdict)
        : undefined;
    },

    async getReviewState(labId) {
      return snapshot(ctx, labId)?.state;
    },

    async decide({ itemId, decision, taId, evidence }) {
      requireReviewer(ctx, taId);
      if (decision !== 'pass' && decision !== 'violation')
        throw new TypeError('decision must be pass or violation');
      if (evidence !== undefined) validateEvidenceList(evidence, 'evidence');
      const found = findQueueItem(ctx.state, itemId);
      // A published lab is final: decisions can no longer change (FAQ-12).
      if (!found || ctx.state.publications.has(found.lab.id)) return undefined;
      applyDecision(ctx, found.verdict, decision, taId, evidence ?? []);
      ctx.notify?.({ type: 'review', labId: found.lab.id });
      return toReviewItem(ctx.state, found.lab, found.verdict);
    },

    async confirmPasses({ labId, taId }) {
      requireReviewer(ctx, taId);
      const lab = ctx.state.labs.get(labId);
      if (!lab || ctx.state.publications.has(labId)) return 0;
      let count = 0;
      const mandatory = new Set(snapshot(ctx, labId)?.items.map((v) => v.id));
      for (const verdict of queueVerdicts(ctx.state, lab)) {
        if (!mandatory.has(verdict.id)) continue;
        if (verdict.verdict !== 'pass' || verdict.taDecision !== null) continue;
        applyDecision(ctx, verdict, 'pass', taId, []);
        count += 1;
      }
      if (count > 0) ctx.notify?.({ type: 'review', labId });
      return count;
    },

    async listDecisionLog(itemId) {
      return ctx.state.decisionLog
        .filter((entry) => entry.itemId === itemId)
        .map(clone);
    },

    async isTaAssignedToClass(taId, classId) {
      const membership = ctx.state.memberships.get(key(taId, classId));
      return membership?.role === 'TA';
    },

    async getPublication(labId) {
      const publication = ctx.state.publications.get(labId);
      return publication ? clone(publication) : undefined;
    },

    async publishLab({ labId, publishedBy }) {
      const lab = ctx.state.labs.get(labId);
      if (!lab) return { kind: 'lab_not_found' };
      const existing = ctx.state.publications.get(labId);
      if (existing)
        return { kind: 'already_published', publication: clone(existing) };
      requireReviewer(ctx, publishedBy);
      const now = ctx.now(); // the clock is read once per new publication
      if (Date.parse(now) < Date.parse(lab.deadline))
        return { kind: 'before_deadline', deadline: lab.deadline };
      const state = snapshot(ctx, labId)?.state;
      if (!state) return { kind: 'lab_not_found' };
      if (state.pendingCount > 0)
        return { kind: 'pending_reviews', pendingCount: state.pendingCount };
      const publication: Publication = {
        labId,
        publishedAt: now,
        publishedBy,
        summary: {
          queueItemCount: state.queueItemCount,
          passDecisionCount: state.passDecisionCount,
          violationDecisionCount: state.violationDecisionCount,
        },
      };
      ctx.state.publications.set(labId, publication);
      ctx.notify?.({ type: 'published', labId });
      return { kind: 'published', publication: clone(publication) };
    },
  };
}
