import {
  appealDeadline,
  computeMark,
  isValidScore,
  requireReason,
  roundScore,
  summarizeDeductions,
  type Appeal,
  type AppealStatus,
  type Mark,
  type MarkActor,
  type MarkStore,
} from '../mark-store.js';
import { countedSubmissions } from './submissions.js';
import {
  clone,
  key,
  type Context,
  type StoredAppeal,
  type StoredSubmission,
} from './state.js';

// In-memory MarkStore. Every method runs without awaiting, so each write is
// atomic, like the locked transactions of the Postgres Store.
export function createMarkStore(ctx: Context): MarkStore {
  const actor = (userId: string): MarkActor => ({
    id: userId,
    displayName: ctx.state.users.get(userId)?.displayName ?? '',
  });
  const toAppeal = (stored: StoredAppeal): Appeal => {
    const { seq: _seq, decidedBy, ...rest } = stored;
    return { ...clone(rest), decidedBy: decidedBy ? actor(decidedBy) : null };
  };
  const isCounted = (submission: StoredSubmission): boolean =>
    countedSubmissions(ctx.state, submission.labId, submission.studentId)[0]
      ?.id === submission.id;

  const markOf = (labId: string, submission?: StoredSubmission): Mark => {
    const lab = ctx.state.labs.get(labId)!;
    const verdicts = new Map();
    if (submission)
      for (const constraint of lab.constraints) {
        const id = ctx.state.verdictIdsByPair.get(
          key(submission.id, constraint.id),
        );
        const stored = id ? ctx.state.verdicts.get(id) : undefined;
        if (stored) verdicts.set(constraint.id, stored);
      }
    return computeMark({
      submissionId: submission?.id ?? null,
      judgeVerdict:
        submission?.status === 'judged'
          ? (submission.judgeResult?.verdict ?? null)
          : null,
      constraints: lab.constraints,
      verdicts,
      appeals: [...ctx.state.appeals.values()]
        .filter((a) => a.submissionId === submission?.id)
        .map(toAppeal),
      events: ctx.state.markEvents
        .filter((e) => e.submissionId === submission?.id)
        .map(({ id: _id, submissionId: _s, labId: _l, by, ...event }) => ({
          ...event,
          by: actor(by),
        })),
    });
  };

  const notifyMark = (submission: StoredSubmission) =>
    ctx.notify?.({
      type: 'mark',
      labId: submission.labId,
      studentId: submission.studentId,
      submissionId: submission.id,
    });

  const requireUser = (userId: string) => {
    if (!ctx.state.users.has(userId)) throw new TypeError('Unknown user');
  };

  return {
    async getStudentMark(labId, studentId) {
      if (!ctx.state.labs.has(labId)) return undefined;
      return markOf(labId, countedSubmissions(ctx.state, labId, studentId)[0]);
    },

    async getSubmissionMark(submissionId) {
      const submission = ctx.state.submissions.get(submissionId);
      return submission ? markOf(submission.labId, submission) : undefined;
    },

    async getSubmissionPlace(submissionId) {
      const submission = ctx.state.submissions.get(submissionId);
      if (!submission) return undefined;
      return {
        submissionId,
        labId: submission.labId,
        classId: ctx.state.labs.get(submission.labId)!.classId,
        studentId: submission.studentId,
        published: ctx.state.publications.has(submission.labId),
        counted: isCounted(submission),
      };
    },

    async listLabMarks(labId) {
      const lab = ctx.state.labs.get(labId);
      if (!lab) return undefined;
      const published = ctx.state.publications.has(labId);
      return [...ctx.state.memberships.values()]
        .filter((m) => m.classId === lab.classId && m.role === 'student')
        .map((m) => ctx.state.users.get(m.userId)!)
        .sort((a, b) =>
          a.displayName === b.displayName
            ? a.id < b.id
              ? -1
              : 1
            : a.displayName < b.displayName
              ? -1
              : 1,
        )
        .map((user) => {
          const submission = countedSubmissions(ctx.state, labId, user.id)[0];
          const mark = markOf(labId, submission);
          return {
            studentId: user.id,
            displayName: user.displayName,
            username: user.username,
            studentNumber: user.studentNumber ?? null,
            submissionId: mark.submissionId,
            score: published ? mark.score : null,
            ...summarizeDeductions(mark.deductions),
          };
        });
    },

    async createAppeal({ submissionId, constraintId, explanation }) {
      requireReason(explanation, 'explanation');
      const now = ctx.now(); // when the request arrives (contract section 4)
      const submission = ctx.state.submissions.get(submissionId);
      if (!submission) return { kind: 'not-found' };
      const publication = ctx.state.publications.get(submission.labId);
      if (!publication) return { kind: 'not-published' };
      if (!isCounted(submission)) return { kind: 'not-counted' };
      const deadline = appealDeadline(publication.publishedAt);
      if (Date.parse(now) >= Date.parse(deadline))
        return { kind: 'window-closed', appealDeadline: deadline };
      const deduction = markOf(submission.labId, submission).deductions.find(
        (d) => d.constraintId === constraintId,
      );
      if (!deduction) return { kind: 'deduction-not-found' };
      if (deduction.appeal)
        return { kind: 'already-exists', appealId: deduction.appeal.id };
      const stored: StoredAppeal = {
        id: ctx.newId(),
        submissionId,
        labId: submission.labId,
        constraintId,
        explanation,
        status: 'pending',
        createdAt: now,
        decidedBy: null,
        decidedAt: null,
        decisionReason: null,
        seq: ctx.state.nextSeq++,
      };
      if (ctx.state.appeals.has(stored.id))
        throw new Error('Duplicate generated appeal ID');
      ctx.state.appeals.set(stored.id, stored);
      ctx.notify?.({ type: 'appeal', labId: stored.labId });
      return { kind: 'created', appeal: toAppeal(stored) };
    },

    async getAppeal(appealId) {
      const stored = ctx.state.appeals.get(appealId);
      if (!stored) return undefined;
      const submission = ctx.state.submissions.get(stored.submissionId)!;
      return {
        appeal: toAppeal(stored),
        classId: ctx.state.labs.get(stored.labId)!.classId,
        studentId: submission.studentId,
      };
    },

    async listLabAppeals(labId, status?: AppealStatus) {
      return [...ctx.state.appeals.values()]
        .filter(
          (a) =>
            a.labId === labId && (status === undefined || a.status === status),
        )
        .sort((a, b) =>
          a.createdAt === b.createdAt
            ? a.seq - b.seq
            : a.createdAt < b.createdAt
              ? -1
              : 1,
        )
        .map(toAppeal);
    },

    async listTaAppeals(taId, status) {
      return [...ctx.state.appeals.values()]
        .filter(
          (appeal) =>
            appeal.status === status &&
            ctx.state.memberships.get(
              key(taId, ctx.state.labs.get(appeal.labId)!.classId),
            )?.role === 'TA',
        )
        .sort((a, b) => {
          const left = `${a.createdAt}/${a.id}`;
          const right = `${b.createdAt}/${b.id}`;
          return left < right ? -1 : left > right ? 1 : 0;
        })
        .map((appeal) => {
          const lab = ctx.state.labs.get(appeal.labId)!;
          const student = ctx.state.users.get(
            ctx.state.submissions.get(appeal.submissionId)!.studentId,
          )!;
          return {
            ...toAppeal(appeal),
            labTitle: lab.title,
            classId: lab.classId,
            className: ctx.state.classes.get(lab.classId)!.name,
            student: { id: student.id, displayName: student.displayName },
          };
        });
    },

    async decideAppeal({ appealId, taId, decision, reason }) {
      requireReason(reason, 'reason');
      if (decision !== 'accepted' && decision !== 'rejected')
        throw new TypeError('decision must be accepted or rejected');
      requireUser(taId);
      const stored = ctx.state.appeals.get(appealId);
      if (!stored) return { kind: 'not-found' };
      if (stored.status !== 'pending')
        return { kind: 'already-decided', status: stored.status };
      const submission = ctx.state.submissions.get(stored.submissionId)!;
      const before = markOf(stored.labId, submission);
      const now = ctx.now();
      stored.status = decision;
      stored.decidedBy = taId;
      stored.decidedAt = now;
      stored.decisionReason = reason;
      if (decision === 'accepted')
        ctx.state.markEvents.push({
          id: ctx.newId(),
          submissionId: submission.id,
          labId: submission.labId,
          kind: 'appeal-accepted',
          scoreBefore: before.score,
          scoreAfter: markOf(stored.labId, submission).computedScore,
          reason,
          by: taId,
          at: now,
          appealId,
        });
      notifyMark(submission);
      return {
        kind: 'decided',
        appeal: toAppeal(stored),
        mark: markOf(stored.labId, submission),
      };
    },

    async adjustMark({ submissionId, taId, score, reason }) {
      requireReason(reason, 'reason');
      if (!isValidScore(score))
        throw new TypeError('score must be 0-10 with at most two decimals');
      requireUser(taId);
      const submission = ctx.state.submissions.get(submissionId);
      if (!submission) return { kind: 'not-found' };
      if (!ctx.state.publications.has(submission.labId))
        return { kind: 'not-published' };
      if (!isCounted(submission)) return { kind: 'not-counted' };
      const before = markOf(submission.labId, submission);
      ctx.state.markEvents.push({
        id: ctx.newId(),
        submissionId,
        labId: submission.labId,
        kind: 'adjustment',
        scoreBefore: before.score,
        scoreAfter: roundScore(score),
        reason,
        by: taId,
        at: ctx.now(),
        appealId: null,
      });
      notifyMark(submission);
      return { kind: 'adjusted', mark: markOf(submission.labId, submission) };
    },
  };
}
