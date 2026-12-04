import { useEffect, useState } from 'react';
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
) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    path: string;
    attempt: number;
    token: typeof token;
    value: Resource<T>;
  }>();

  useEffect(() => {
    if (token === null) return;
    const controller = new AbortController();
    void request<T>(path, { auth, signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted)
          setResult({ path, attempt, token, value: { state: 'ready', data } });
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setResult({
            path,
            attempt,
            token,
            value: { state: 'error', problem: asProblem(error) },
          });
      },
    );
    return () => controller.abort();
  }, [path, attempt, token, auth]);

  const current =
    result?.path === path && result.token === token ? result : undefined;
  const resource: Resource<T> = current?.value ?? { state: 'loading' };
  return {
    resource,
    retrying: current !== undefined && current.attempt !== attempt,
    retry: () => setAttempt((value) => value + 1),
  };
}
