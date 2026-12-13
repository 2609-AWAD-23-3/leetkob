import { useEffect, useEffectEvent, useState } from 'react';
import { asProblem } from '@/api';
import { readEventStream, reconnectSeconds } from '@/api/event-stream';
import { labPath } from './data';

const refreshDelayMs = 300;

function isLabEvent(name: string) {
  return (
    name === 'snapshot' ||
    name === 'submission' ||
    name === 'review' ||
    name === 'appeal' ||
    name === 'published' ||
    name === 'mark'
  );
}

export type LabEvent =
  'snapshot' | 'submission' | 'review' | 'appeal' | 'published' | 'mark';
type Live = 'starting' | 'connected' | 'offline' | { delay: number };

export function useLabEvents(
  labId: string,
  enabled: boolean,
  refresh: (events: ReadonlySet<LabEvent>) => void,
) {
  const [live, setLive] = useState<Live>('starting');
  const [attempt, setAttempt] = useState(0);
  const applyBatch = useEffectEvent(refresh);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    let pending = new Set<LabEvent>();

    function queue(event: LabEvent) {
      pending.add(event);
      if (refreshTimer !== undefined) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = undefined;
        const batch = pending;
        pending = new Set();
        applyBatch(batch);
      }, refreshDelayMs);
    }

    async function connect() {
      try {
        await readEventStream(
          `${labPath(labId)}/events`,
          signal,
          isLabEvent,
          (name, data) => {
            if (signal.aborted) return;
            if (
              typeof data !== 'object' ||
              data === null ||
              !('labId' in data) ||
              typeof data.labId !== 'string'
            )
              throw new TypeError('Invalid TA lab event');
            if (data.labId !== labId) return;
            if (
              (name === 'submission' || name === 'mark') &&
              (!('submissionId' in data) ||
                typeof data.submissionId !== 'string')
            )
              throw new TypeError('Missing submission ID');
            if (name === 'snapshot') {
              failures = 0;
              setLive('connected');
            }
            queue(name);
          },
        );
      } catch (error) {
        if (signal.aborted) return;
        if ([401, 403, 404].includes(asProblem(error).status)) {
          if (refreshTimer !== undefined) clearTimeout(refreshTimer);
          setLive('offline');
          return;
        }
      }
      if (signal.aborted) return;
      const delay =
        reconnectSeconds[Math.min(failures++, reconnectSeconds.length - 1)]!;
      setLive({ delay });
      reconnectTimer = setTimeout(() => void connect(), delay * 1000);
    }

    void connect();
    return () => {
      controller.abort();
      if (reconnectTimer !== undefined) clearTimeout(reconnectTimer);
      if (refreshTimer !== undefined) clearTimeout(refreshTimer);
    };
  }, [labId, enabled, attempt]);

  return {
    live,
    retry: () => {
      setLive('starting');
      setAttempt((value) => value + 1);
    },
  };
}
