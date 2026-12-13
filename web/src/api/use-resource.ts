import { useCallback, useEffect, useState } from 'react';
import { asProblem, request } from './index';
import type { Problem } from './index';

type Resource<T> =
  | { state: 'loading' }
  | { state: 'error'; problem: Problem }
  | { state: 'ready'; data: T };

export function useResource<T>(
  path: string,
  auth = true,
  token?: string | null,
  { refreshKey = 0, keepDataOnRefreshError = false } = {},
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

  useEffect(() => {
    if (token === null) return;
    const controller = new AbortController();
    void request<T>(path, { auth, signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted)
          setResult({
            path,
            attempt,
            refreshKey,
            token,
            value: { state: 'ready', data },
          });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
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
    );
    return () => controller.abort();
  }, [path, attempt, token, auth, refreshKey, keepDataOnRefreshError]);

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
