import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { saveToken } from '@/api';
import { useLabEvents } from '@/features/ta-lab/use-lab-events';

it('TA SSE: làm mới khi reconnect, dừng khi 404, dọn bộ đếm khi rời lab', async () => {
  vi.useFakeTimers();
  saveToken('fixture-session');
  const encoder = new TextEncoder();
  let connections = 0;
  let reconnectStream!: ReadableStreamDefaultController<Uint8Array>;
  const fetch = vi.fn(async () => {
    connections += 1;
    if (connections > 2) return new Response(null, { status: 404 });
    const initial = connections === 1;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode('event: snapshot\ndata: {"labId":"lab-1"}\n\n'),
        );
        if (initial) controller.close();
        else reconnectStream = controller;
      },
    });
    return new Response(stream, {
      headers: { 'content-type': 'text/event-stream' },
    });
  });
  vi.stubGlobal('fetch', fetch);
  const invalidate = vi.fn();
  try {
    const { result, unmount } = renderHook(() =>
      useLabEvents('lab-1', true, invalidate),
    );
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(result.current.live).toEqual({ delay: 1 });
    await act(() => vi.advanceTimersByTimeAsync(999));
    expect(connections).toBe(1);
    expect(invalidate).toHaveBeenNthCalledWith(1, new Set(['snapshot']));
    await act(() => vi.advanceTimersByTimeAsync(301));
    expect(result.current.live).toBe('connected');
    expect(invalidate).toHaveBeenNthCalledWith(2, new Set(['snapshot']));
    reconnectStream.close();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(result.current.live).toBe('offline');
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(connections).toBe(3);
    unmount();
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      '/labs/lab-1/events',
      expect.objectContaining({
        headers: new Headers({
          Accept: 'text/event-stream',
          Authorization: 'Bearer fixture-session',
        }),
      }),
    );
  } finally {
    vi.useRealTimers();
  }
});

it('TA SSE: hủy stream và lô cập nhật đang chờ khi rời trang', async () => {
  vi.useFakeTimers();
  saveToken('fixture-session');
  const cancel = vi.fn();
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(
                new TextEncoder().encode(
                  'event: review\ndata: {"labId":"lab-1"}\n\n',
                ),
              );
            },
            cancel,
          }),
          { headers: { 'content-type': 'text/event-stream' } },
        ),
    ),
  );
  const refresh = vi.fn();
  try {
    const { unmount } = renderHook(() => useLabEvents('lab-1', true, refresh));
    await act(() => vi.advanceTimersByTimeAsync(0));
    unmount();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(cancel).toHaveBeenCalledOnce();
    expect(refresh).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
