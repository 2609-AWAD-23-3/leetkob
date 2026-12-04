import { localProblem, openEventStream } from './index';
import type { SubmissionEvent } from './contracts';

export const reconnectSeconds = [1, 2, 5, 10] as const;

export async function readSubmissionEvents(
  labPath: string,
  signal: AbortSignal,
  accept: (event: SubmissionEvent) => void,
) {
  const stream = await openEventStream(
    `${labPath}/submissions/mine/events`,
    signal,
  );
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let name = '';
  let lines: string[] = [];
  let dataLength = 0;
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener('abort', cancel, { once: true });

  function consume(line: string) {
    if (line === '') {
      if (
        lines.length &&
        (name === 'snapshot' ||
          name === 'submission' ||
          name === 'published' ||
          name === 'mark')
      ) {
        const data: unknown = JSON.parse(lines.join('\n'));
        if (typeof data !== 'object' || data === null || !('labId' in data))
          throw new TypeError('Invalid submission event');
        accept({ type: name, data } as SubmissionEvent);
      }
      name = '';
      lines = [];
      dataLength = 0;
      return;
    }
    const colon = line.indexOf(':');
    const field = colon < 0 ? line : line.slice(0, colon);
    const value = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '');
    if (field === 'event') name = value;
    if (field === 'data') {
      dataLength += value.length + 1;
      if (dataLength > 64 * 1024)
        throw new TypeError('Submission event is too large');
      lines.push(value);
    }
  }

  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let offset = 0;
      for (;;) {
        const next = buffer.slice(offset).search(/[\r\n]/);
        if (next < 0) break;
        const end = offset + next;
        if (buffer[end] === '\r' && end === buffer.length - 1) break;
        consume(buffer.slice(offset, end));
        offset = end + (buffer.slice(end, end + 2) === '\r\n' ? 2 : 1);
      }
      buffer = buffer.slice(offset);
      if (buffer.length > 64 * 1024)
        throw new TypeError('Submission event is too large');
    }
  } catch (error) {
    if (signal.aborted) throw error;
    throw localProblem('network', 'Mất kết nối trực tiếp', 0);
  } finally {
    signal.removeEventListener('abort', cancel);
    await reader.cancel().catch(() => {});
  }
}
