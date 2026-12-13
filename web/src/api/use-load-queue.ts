import { useCallback, useRef } from 'react';

type Load = (signal: AbortSignal) => Promise<void>;
type Run = { controller: AbortController; pending?: Load | undefined };

export function useLoadQueue() {
  const active = useRef<Run | undefined>(undefined);

  const enqueue = useCallback(async (load: Load) => {
    if (active.current) {
      active.current.pending = load;
      return;
    }

    const run: Run = { controller: new AbortController() };
    active.current = run;
    const { signal } = run.controller;
    try {
      let next: Load | undefined = load;
      while (next && !signal.aborted) {
        await next(signal);
        next = run.pending;
        run.pending = undefined;
      }
    } finally {
      if (active.current === run) active.current = undefined;
    }
  }, []);

  const cancel = useCallback(() => {
    active.current?.controller.abort();
    active.current = undefined;
  }, []);

  return { enqueue, cancel };
}
