import type { Mark, Submission } from '@/api';
import { useResource } from '@/api/use-resource';
import { enc } from './data';

// The code and the mark of one submission, for the appeal and mark pages.
export function useSubmissionMark(submissionId: string | undefined) {
  const skip = submissionId ? undefined : null;
  const path = `/submissions/${enc(submissionId ?? '')}`;
  const submission = useResource<{ submission: Submission }>(path, true, skip);
  const mark = useResource<{ mark: Mark }>(`${path}/mark`, true, skip);
  return {
    code:
      submission.resource.state === 'ready'
        ? submission.resource.data.submission.code
        : undefined,
    mark: mark.resource.state === 'ready' ? mark.resource.data.mark : undefined,
    problem:
      (submission.resource.state === 'error' && submission.resource.problem) ||
      (mark.resource.state === 'error' && mark.resource.problem) ||
      undefined,
    retry: mark.retry,
  };
}

export const reasonValid = (value: string) =>
  /\S/u.test(value) && [...value].length <= 2000;
