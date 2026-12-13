import { useCallback, useEffect, useState } from 'react';
import { asProblem, request } from './index';
import type { Problem } from './index';
import { useLoadQueue } from './use-load-queue';

type Resource<T> =
  | { state: 'loading' }
  | { state: 'error'; problem: Problem }
  | { state: 'ready'; data: T };

export function useResource<T>(
  path: string,
  auth = true,
  token?: string | null,
  { refreshKey = 0, keepDataOnRefreshError = false, queueRefresh = false } = {},
) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    path: string;
    attempt: number;
    refreshKey: number;
    token: typeof token;
    value: Resource<T>;
    refreshError?: Problem;
  }>();
  const { enqueue, cancel } = useLoadQueue();

  // Refreshes can wait behind one active request. A change of resource or
  // session still cancels both the active request and the queued refresh.
  useEffect(
    () => cancel,
    [cancel, path, token, auth, keepDataOnRefreshError, queueRefresh],
  );

  useEffect(() => {
    if (token === null) return;
    void enqueue((signal) =>
      request<T>(path, { auth, signal }).then(
        (data) => {
          if (!signal.aborted)
            setResult({
              path,
              attempt,
              refreshKey,
              token,
              value: { state: 'ready', data },
            });
        },
        (error: unknown) => {
          if (signal.aborted) return;
          const problem = asProblem(error);
          setResult((previous) => {
            const retryable =
              problem.status === 0 ||
              problem.status >= 500 ||
              problem.status === 429;
            const value =
              keepDataOnRefreshError &&
              retryable &&
              previous?.path === path &&
              previous.token === token &&
              previous.value.state === 'ready'
                ? previous.value
                : { state: 'error' as const, problem };
            return {
              path,
              attempt,
              refreshKey,
              token,
              value,
              ...(value.state === 'ready' && { refreshError: problem }),
            };
          });
        },
      ),
    );
    return queueRefresh ? undefined : cancel;
  }, [
    path,
    attempt,
    token,
    auth,
    refreshKey,
    keepDataOnRefreshError,
    queueRefresh,
    enqueue,
    cancel,
  ]);

  const current =
    result?.path === path && result.token === token ? result : undefined;
  const resource: Resource<T> = current?.value ?? { state: 'loading' };
  return {
    resource,
    retrying:
      current !== undefined &&
      (current.attempt !== attempt || current.refreshKey !== refreshKey),
    refreshError: current?.refreshError,
    retry: useCallback(() => setAttempt((value) => value + 1), []),
  };
}
