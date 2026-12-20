import { useMemo } from 'react';
import type { LabMarks, ReviewState, TaLab } from '@/api';
import { useResource } from '@/api/use-resource';

export const enc = encodeURIComponent;
export const detailNavigation = { taDetail: true };

/**
 * Splits `pendingCount` (review-queue.md): it counts undecided queue items and
 * also counted submissions the pipeline has not finished.
 */
export function reviewCounts(state: ReviewState) {
  const toReview = Math.max(
    0,
    state.queueItemCount -
      state.passDecisionCount -
      state.violationDecisionCount,
  );
  return { toReview, unjudged: Math.max(0, state.pendingCount - toReview) };
}

export function labPath(labId: string, tab?: string) {
  return `/labs/${enc(labId)}${tab ? `/${tab}` : ''}`;
}

export function useTaLab(labId: string, skip = false, liveRefresh = false) {
  return useResource<{ lab: TaLab }>(
    labPath(labId),
    true,
    skip ? null : undefined,
    { keepDataOnRefreshError: liveRefresh, queueRefresh: liveRefresh },
  );
}

// Review items, appeals and TA submission lists carry only studentId (T13
// design gap 3): names come from the lab's mark sheet, which lists every
// student member of the class before and after Publish.
export function useLabMarks(labId: string, skip = false, liveRefresh = false) {
  const marks = useResource<LabMarks>(
    `${labPath(labId)}/marks`,
    true,
    skip ? null : undefined,
    { keepDataOnRefreshError: liveRefresh, queueRefresh: liveRefresh },
  );
  const rows =
    marks.resource.state === 'ready' ? marks.resource.data.marks : [];
  const names = useMemo(
    () => new Map(rows.map((row) => [row.studentId, row.displayName])),
    [rows],
  );
  const bySubmission = useMemo(
    () =>
      new Map(
        rows.flatMap((row) =>
          row.submissionId ? [[row.submissionId, row] as const] : [],
        ),
      ),
    [rows],
  );
  return {
    ...marks,
    sheet: marks.resource.state === 'ready' ? marks.resource.data : undefined,
    name: (studentId: string) => names.get(studentId) ?? studentId.slice(0, 8),
    bySubmission,
  };
}
