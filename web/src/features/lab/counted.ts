import type { Lab, MyMark, SubmissionSummary } from '@/api';

// FAQ-02: mine is already sorted by arrival time and insertion order. The
// contract has no counted flag before Publish, so only the label is provisional.
export function countedSubmission(
  lab: Pick<Lab, 'opensAt' | 'deadline'>,
  submissions: readonly SubmissionSummary[],
  marks: MyMark | undefined,
): { id: string; kind: 'tentative' | 'final' } | undefined {
  if (marks?.published)
    return marks.mark.submissionId
      ? { id: marks.mark.submissionId, kind: 'final' }
      : undefined;
  const firstInWindow = submissions.find(({ submittedAt }) => {
    const arrival = Date.parse(submittedAt);
    return (
      Date.parse(lab.opensAt) <= arrival && arrival < Date.parse(lab.deadline)
    );
  });
  return firstInWindow && { id: firstInWindow.id, kind: 'tentative' };
}
