import { readEventStream } from './event-stream';
import type { SubmissionEvent } from './contracts';

export { reconnectSeconds } from './event-stream';

export async function readSubmissionEvents(
  labPath: string,
  signal: AbortSignal,
  accept: (event: SubmissionEvent) => void,
) {
  await readEventStream(
    `${labPath}/submissions/mine/events`,
    signal,
    (name) =>
      name === 'snapshot' ||
      name === 'submission' ||
      name === 'published' ||
      name === 'mark',
    (type, data) => {
      if (typeof data !== 'object' || data === null || !('labId' in data))
        throw new TypeError('Invalid submission event');
      accept({ type, data } as SubmissionEvent);
    },
  );
}
