import {
  DEFAULT_LAB_MODEL_COST_CAP_USD,
  type Lab,
} from '../../shared/domain/index.js';
import {
  changedLabFields,
  constraintsMayChange,
  labContent,
  validateDeadlineExtension,
  validateLabContentEdit,
  type LabContentSnapshot,
  type LabStore,
} from '../lab-store.js';
import {
  copyNewLab,
  requireOpensBeforeDeadline,
  validateNewLab,
} from '../validation.js';
import { clone, key, type Context, type StoredSubmission } from './state.js';
import { countedSubmissions } from './submissions.js';
import { createMarkStore } from './marks.js';
import {
  normalizeLabKey,
  normalizeNewLab,
  labFingerprint,
  summarizeLab,
  compareLabSummaries,
  LAB_CREATION_TTL_MS,
} from '../lab-creation.js';

export function createLabStore(ctx: Context): LabStore {
  const marks = createMarkStore(ctx);
  function contentBlock(labId: string): LabContentSnapshot['blockedBy'] {
    if (ctx.state.publications.has(labId)) return 'published';
    for (const submission of ctx.state.submissions.values())
      if (submission.labId === labId) return 'has-submissions';
    return null;
  }
  const build = (
    input: Parameters<LabStore['createLab']>[0],
    createdAt = ctx.now(),
  ): Lab => {
    validateNewLab(input);
    if (!ctx.state.classes.has(input.classId))
      throw new TypeError('lab.classId is unknown');
    if (!ctx.state.users.has(input.createdBy))
      throw new TypeError('lab.createdBy is unknown');
    const opensAt = input.opensAt ?? createdAt;
    requireOpensBeforeDeadline(opensAt, input.deadline);
    const copied = copyNewLab(input);
    const lab: Lab = {
      id: ctx.newId(),
      ...copied,
      modelCostCapUsd: copied.modelCostCapUsd ?? DEFAULT_LAB_MODEL_COST_CAP_USD,
      opensAt,
      createdAt,
    };
    if (ctx.state.labs.has(lab.id))
      throw new Error('Duplicate generated lab ID');
    return lab;
  };
  return {
    async getLabSummary(labId) {
      const lab = ctx.state.labs.get(labId);
      return lab ? summarizeLab(lab) : undefined;
    },
    async createLabIdempotently(value, key) {
      const input = normalizeNewLab(value);
      const scope = JSON.stringify([
        input.createdBy,
        input.classId,
        normalizeLabKey(key),
      ]);
      const fingerprint = labFingerprint(input);
      const now = ctx.nowMs();
      const existing = ctx.state.labCreationRequests.get(scope);
      if (existing && existing.expiresAt > now) {
        if (existing.fingerprint !== fingerprint) return { kind: 'conflict' };
        const lab = ctx.state.labs.get(existing.labId);
        if (!lab) throw new Error('Missing idempotent lab');
        return { kind: 'replayed', lab: clone(lab) };
      }
      if (
        Date.parse(input.deadline) <= now ||
        Date.parse(input.opensAt ?? new Date(now).toISOString()) >=
          Date.parse(input.deadline)
      )
        return { kind: 'invalid-time' };
      const lab = build(input, new Date(now).toISOString());
      ctx.state.labs.set(lab.id, lab);
      ctx.state.labCreationRequests.set(scope, {
        fingerprint,
        labId: lab.id,
        expiresAt: now + LAB_CREATION_TTL_MS,
      });
      return { kind: 'created', lab: clone(lab) };
    },
    async listLabSummariesForClass(classId, studentId) {
      const { state } = ctx;
      const summaries = [...state.labs.values()]
        .filter((lab) => lab.classId === classId)
        .map(summarizeLab)
        .sort(compareLabSummaries);
      const latest = new Map<string, StoredSubmission>();
      if (studentId !== undefined) {
        for (const submission of state.submissions.values()) {
          if (submission.studentId !== studentId) continue;
          const current = latest.get(submission.labId);
          if (
            !current ||
            submission.submittedAt > current.submittedAt ||
            (submission.submittedAt === current.submittedAt &&
              submission.seq > current.seq)
          )
            latest.set(submission.labId, submission);
        }
      }
      return Promise.all(
        summaries.map(async (lab) => {
          const publishedAt =
            state.publications.get(lab.id)?.publishedAt ?? null;
          if (studentId === undefined) return { ...lab, publishedAt };
          const last = latest.get(lab.id);
          const submission = countedSubmissions(state, lab.id, studentId)[0];
          const published = publishedAt !== null;
          const mark = published
            ? await marks.getStudentMark(lab.id, studentId)
            : undefined;
          return {
            ...lab,
            publishedAt,
            mine: {
              submitted: last !== undefined,
              lastStatus: last?.status ?? null,
              lastVerdict: last?.judgeResult?.verdict ?? null,
              counted: submission
                ? { submissionId: submission.id, final: published }
                : null,
              published,
              score: mark?.score ?? null,
              pendingAppeals:
                mark?.deductions.filter((d) => d.appeal?.status === 'pending')
                  .length ?? 0,
            },
          };
        }),
      );
    },
    async createLab(input) {
      const lab = build(input);
      ctx.state.labs.set(lab.id, lab);
      return clone(lab);
    },

    async getLab(labId) {
      const lab = ctx.state.labs.get(labId);
      return lab ? clone(lab) : undefined;
    },

    async getLabContent(labId) {
      const lab = ctx.state.labs.get(labId);
      if (!lab) return undefined;
      const history = ctx.state.labContentChanges.get(labId) ?? [];
      return clone({
        content: labContent(lab),
        revision: history[0]?.revision ?? 0,
        blockedBy: contentBlock(labId),
        constraintsLimited: ctx.now() >= lab.opensAt,
        history,
      });
    },

    async editLabContent(labId, changedBy, input) {
      const { content } = validateLabContentEdit({
        ...input.content,
        revision: input.revision,
      });
      const { state } = ctx;
      const lab = state.labs.get(labId);
      const actor = state.users.get(changedBy);
      if (
        !lab ||
        actor?.role !== 'TA' ||
        state.memberships.get(key(changedBy, lab.classId))?.role !== 'TA'
      )
        return { kind: 'not-found' };
      const blockedBy = contentBlock(labId);
      if (blockedBy) return { kind: blockedBy };
      const history = state.labContentChanges.get(labId) ?? [];
      const revision = history[0]?.revision ?? 0;
      if (revision !== input.revision) return { kind: 'stale' };
      const fields = changedLabFields(lab, content);
      if (fields.length === 0) return { kind: 'saved', revision };
      const changedAt = ctx.now();
      if (
        fields.includes('constraints') &&
        !constraintsMayChange(lab, content.constraints, changedAt)
      )
        return { kind: 'constraint-locked' };
      const change = {
        revision: revision + 1,
        fields,
        changedAt,
        changedBy: { id: actor.id, displayName: actor.displayName },
      };
      state.labs.set(labId, {
        ...lab,
        ...content,
        contentChangedAt: changedAt,
      });
      state.reviewSamples.delete(labId);
      state.labContentChanges.set(labId, [change, ...history]);
      return { kind: 'saved', revision: change.revision };
    },

    async listLabDeadlineChanges(labId) {
      return clone(ctx.state.labDeadlineChanges.get(labId) ?? []);
    },

    async extendLabDeadline(labId, changedBy, deadline, reason) {
      const input = validateDeadlineExtension(deadline, reason);
      const { state } = ctx;
      const lab = state.labs.get(labId);
      const actor = state.users.get(changedBy);
      if (
        !lab ||
        actor?.role !== 'TA' ||
        state.memberships.get(key(changedBy, lab.classId))?.role !== 'TA'
      )
        return { kind: 'not-found' };
      if (state.publications.has(labId)) return { kind: 'published' };
      const changedAt = ctx.now();
      if (
        Date.parse(deadline) <=
        Math.max(Date.parse(lab.deadline), Date.parse(changedAt))
      )
        return { kind: 'invalid-time' };
      const change = {
        ...input,
        previousDeadline: lab.deadline,
        changedAt,
        changedBy: { id: changedBy, displayName: actor.displayName },
      };
      state.labs.set(labId, { ...lab, deadline });
      state.reviewSamples.delete(labId);
      state.labDeadlineChanges.set(labId, [
        change,
        ...(state.labDeadlineChanges.get(labId) ?? []),
      ]);
      return { kind: 'extended', change: clone(change) };
    },

    async listLabsForUser(userId) {
      const classIds = new Set(
        [...ctx.state.memberships.values()]
          .filter((membership) => membership.userId === userId)
          .map((membership) => membership.classId),
      );
      return [...ctx.state.labs.values()]
        .filter((lab) => classIds.has(lab.classId))
        .map(clone);
    },
  };
}
