import type { CountedSubmission, Lab, SubmissionSummary } from '@/api';

// The warning only looks at loaded rows. If the earlier AC attempt is on a
// page the student has not opened, the tentative label alone still applies.
export function previousAccepted(
  { opensAt, deadline }: Pick<Lab, 'opensAt' | 'deadline'>,
  rows: readonly SubmissionSummary[] | undefined,
  counted: CountedSubmission | null | undefined,
): SubmissionSummary | undefined {
  if (!rows || !counted || counted.final) return undefined;
  const index = rows.findIndex(({ id }) => id === counted.submissionId);
  const verdict = rows[index]?.verdict;
  if (!verdict || verdict === 'AC') return undefined;
  return rows.slice(index + 1).find(({ submittedAt, verdict }) => {
    const time = Date.parse(submittedAt);
    return (
      verdict === 'AC' &&
      time >= Date.parse(opensAt) &&
      time < Date.parse(deadline)
    );
  });
}
