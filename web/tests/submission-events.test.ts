import { expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { readToken, saveToken } from '@/api';
import type { MyMark, SubmissionSummary } from '@/api';
import { readSubmissionEvents } from '@/api/submission-events';
import { countedSubmission } from '@/features/lab/counted';
import { useHistory } from '@/features/lab/use-history';

const summary: SubmissionSummary = {
  id: '1',
  labId: 'dem-tu',
  studentId: 'me',
  submittedAt: '2026-12-04T09:30:00.000Z',
  status: 'judged',
  verdict: 'WA',
};

it('đọc snapshot và update khi UTF-8 và CRLF bị cắt qua nhiều chunk', async () => {
  const snapshot = {
    labId: summary.labId,
    submissions: [{ ...summary, id: 'mã' }],
  };
  const source = `event: snapshot\r\ndata: ${JSON.stringify(snapshot)}\r\n\r\n: ping\n\nevent: unknown\ndata: ignore\n\nevent: submission\ndata: ${JSON.stringify(summary)}\n\n`;
  const bytes = new TextEncoder().encode(source);
  const reader = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const value of bytes) controller.enqueue(Uint8Array.of(value));
      controller.close();
    },
  });
  saveToken('session-fixture');
  const fetch = vi.fn(() =>
    Promise.resolve(
      new Response(reader, {
        headers: { 'content-type': 'text/event-stream; charset=utf-8' },
      }),
    ),
  );
  vi.stubGlobal('fetch', fetch);
  const accept = vi.fn();
  await readSubmissionEvents(
    '/labs/dem-tu',
    new AbortController().signal,
    accept,
  );
  expect(accept.mock.calls).toEqual([
    [{ type: 'snapshot', data: snapshot }],
    [{ type: 'submission', data: summary }],
  ]);
  expect(fetch).toHaveBeenCalledWith(
    '/labs/dem-tu/submissions/mine/events',
    expect.objectContaining({
      headers: new Headers({
        Accept: 'text/event-stream',
        Authorization: 'Bearer session-fixture',
      }),
    }),
  );
});

it('trả slug 401 của server và bỏ phiên khi stream bị từ chối', async () => {
  saveToken('session-fixture');
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json(
        {
          type: 'https://leetkob.example/problems/unauthenticated',
          title: 'Expired',
        },
        {
          status: 401,
          headers: { 'content-type': 'application/problem+json' },
        },
      ),
    ),
  );
  const accept = vi.fn();
  await expect(
    readSubmissionEvents('/labs/dem-tu', new AbortController().signal, accept),
  ).rejects.toMatchObject({ status: 401, slug: 'unauthenticated' });
  expect(accept).not.toHaveBeenCalled();
  expect(readToken()).toBeNull();
});

it('thử kết nối lại theo 1/2/5/10 giây rồi dừng khi gặp 401', async () => {
  vi.useFakeTimers();
  saveToken('session-fixture');
  let streamCalls = 0;
  const status = [503, 503, 503, 503, 401];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) => {
      if (path.endsWith('/mine/events'))
        return new Response(null, { status: status[streamCalls++] ?? 500 });
      return Response.json({ submissions: [], nextCursor: null });
    }),
  );
  try {
    const { result, unmount } = renderHook(() =>
      useHistory('dem-tu', () => {}, true),
    );
    for (const [index, delay] of [1, 2, 5, 10].entries()) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.live).toEqual({ delay });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(delay * 1000 - 1);
      });
      expect(streamCalls).toBe(index + 1);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
    }
    expect(result.current.live).toBe('offline');
    expect(result.current.streamProblem?.slug).toBe('unauthenticated');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });
    expect(streamCalls).toBe(5);
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

it('chọn bài trong khoảng nộp theo thứ tự server và dùng mark sau Publish', () => {
  const lab = {
    opensAt: '2026-12-04T09:00:00.000Z',
    deadline: '2026-12-04T10:00:00.000Z',
  };
  const rows = [
    { ...summary, id: 'late', submittedAt: lab.deadline },
    { ...summary, id: 'server-tie-winner' },
    { ...summary, id: 'server-tie-older', verdict: 'AC' as const },
  ];
  expect(countedSubmission(lab, rows, undefined)).toEqual({
    id: 'server-tie-winner',
    kind: 'tentative',
  });
  expect(
    countedSubmission(
      lab,
      [{ ...summary, submittedAt: lab.opensAt }],
      undefined,
    )?.id,
  ).toBe('1');
  expect(
    countedSubmission(
      lab,
      [{ ...summary, submittedAt: '2026-12-04T08:59:59.000Z' }],
      undefined,
    ),
  ).toBeUndefined();
  const marks: MyMark = {
    labId: 'dem-tu',
    published: true,
    publishedAt: lab.deadline,
    appealDeadline: '2026-12-11T10:00:00.000Z',
    mark: {
      submissionId: 'confirmed-by-server',
      judgeVerdict: 'WA',
      baseScore: 0,
      computedScore: 0,
      score: 0,
      deductions: [],
      history: [],
    },
  };
  expect(countedSubmission(lab, rows, marks)).toEqual({
    id: 'confirmed-by-server',
    kind: 'final',
  });
});
