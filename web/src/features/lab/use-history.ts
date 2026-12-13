import { useEffect, useEffectEvent, useState } from 'react';
import { asProblem, request } from '@/api';
import type {
  CountedSubmission,
  Problem,
  SubmissionPage,
  SubmissionSummary,
} from '@/api';
import {
  readSubmissionEvents,
  reconnectSeconds,
} from '@/api/submission-events';
import { useResource } from '@/api/use-resource';

type Live = 'starting' | 'connected' | 'offline' | { delay: number };
type Additional = {
  rows: SubmissionSummary[];
  cursor: string | null;
  snapshot: number;
};

export function useHistory(
  labId: string,
  {
    enabled,
    onMarksChanged,
    onLabSummaryChanged,
  }: {
    enabled: boolean;
    onMarksChanged: () => void;
    onLabSummaryChanged: () => void;
  },
) {
  const labPath = `/labs/${encodeURIComponent(labId)}`;
  const path = `${labPath}/submissions/mine`;
  const page = useResource<SubmissionPage>(
    path,
    true,
    enabled ? undefined : null,
  );
  const [attempt, setAttempt] = useState(0);
  const [live, setLive] = useState<Live>('starting');
  const [streamProblem, setStreamProblem] = useState<Problem>();
  const [head, setHead] = useState<SubmissionSummary[]>();
  const [streamCounted, setStreamCounted] =
    useState<CountedSubmission | null>();
  const [changes, setChanges] = useState<
    ReadonlyMap<string, SubmissionSummary>
  >(new Map());
  const [snapshot, nextSnapshot] = useState(0);
  const [additional, setAdditional] = useState<Additional>();
  const [moreLoading, setMoreLoading] = useState(false);
  const [moreProblem, setMoreProblem] = useState<Problem>();
  const refreshMarks = useEffectEvent(onMarksChanged);
  const refreshLabSummary = useEffectEvent(onLabSummaryChanged);
  const refreshCursor = useEffectEvent(page.retry);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    let recovering = attempt > 0;
    let current: SubmissionSummary[] | undefined;
    let fetching = false;
    let dirty = false;
    let revision = 0;
    const updates = new Map<string, SubmissionSummary>();

    function updateRows(rows: SubmissionSummary[]) {
      current = rows.map((row) => updates.get(row.id) ?? row);
      setHead(current);
    }

    async function synchronizeNewRows() {
      if (fetching || !dirty || controller.signal.aborted) return;
      fetching = true;
      dirty = false;
      const at = revision;
      const existingUpdates = new Map(updates);
      try {
        const { submissions } = await request<SubmissionPage>(path, {
          signal: controller.signal,
        });
        if (!controller.signal.aborted && at === revision) {
          for (const { id } of submissions)
            if (updates.get(id) === existingUpdates.get(id)) updates.delete(id);
          setChanges(new Map(updates));
          updateRows(submissions);
          refreshCursor();
        }
      } catch (error) {
        if (!controller.signal.aborted) setStreamProblem(asProblem(error));
      } finally {
        fetching = false;
        void synchronizeNewRows();
      }
    }

    function reconnect() {
      recovering = true;
      const delay = reconnectSeconds[Math.min(failures++, 3)] ?? 10;
      setLive({ delay });
      timeout = setTimeout(() => void connect(), delay * 1000);
    }

    async function connect() {
      try {
        await readSubmissionEvents(labPath, controller.signal, (event) => {
          if (controller.signal.aborted || event.data.labId !== labId) return;
          if (event.type !== 'snapshot') refreshLabSummary();
          switch (event.type) {
            case 'snapshot':
              if (!Array.isArray(event.data.submissions))
                throw new TypeError('Invalid snapshot');
              // A later snapshot can recover missed events even on the same stream.
              if (recovering) refreshLabSummary();
              recovering = true;
              revision += 1;
              dirty = false;
              updates.clear();
              setChanges(new Map());
              updateRows(event.data.submissions);
              setStreamCounted(event.data.counted);
              nextSnapshot((number) => number + 1);
              setMoreProblem(undefined);
              setStreamProblem(undefined);
              setLive('connected');
              failures = 0;
              refreshMarks();
              refreshCursor();
              break;
            case 'submission': {
              const { counted, ...row } = event.data;
              setStreamCounted(counted);
              const known = current?.some(({ id }) => id === row.id);
              updates.set(row.id, row);
              setChanges(new Map(updates));
              const oldest = current?.at(-1);
              if (
                !known &&
                (!oldest ||
                  Date.parse(row.submittedAt) >= Date.parse(oldest.submittedAt))
              ) {
                dirty = true;
                void synchronizeNewRows();
              }
              break;
            }
            case 'published':
              setStreamCounted(event.data.counted);
              refreshMarks();
              break;
            case 'mark':
              refreshMarks();
          }
        });
        if (!controller.signal.aborted) reconnect();
      } catch (error) {
        if (controller.signal.aborted) return;
        const problem = asProblem(error);
        if ([401, 403, 404].includes(problem.status)) {
          setLive('offline');
          setStreamProblem(problem);
          return;
        }
        setStreamProblem(problem);
        reconnect();
      }
    }
    void connect();
    return () => {
      controller.abort();
      if (timeout) clearTimeout(timeout);
    };
  }, [labId, labPath, path, attempt, enabled]);

  const extra = additional?.snapshot === snapshot ? additional : undefined;
  const firstPage =
    page.resource.state === 'ready' ? page.resource.data : undefined;
  const cursor =
    extra?.cursor === undefined ? firstPage?.nextCursor : extra.cursor;
  const base = head ?? firstPage?.submissions;
  const ids = new Set(base?.map(({ id }) => id));
  const rows =
    base &&
    [...base, ...(extra?.rows.filter(({ id }) => !ids.has(id)) ?? [])].map(
      (row) => changes.get(row.id) ?? row,
    );

  async function loadMore() {
    if (moreLoading || !cursor) return;
    setMoreLoading(true);
    setMoreProblem(undefined);
    try {
      const next = await request<SubmissionPage>(
        `${path}?cursor=${encodeURIComponent(cursor)}`,
      );
      setAdditional({
        rows: [...(extra?.rows ?? []), ...next.submissions],
        cursor: next.nextCursor,
        snapshot,
      });
    } catch (error) {
      setMoreProblem(asProblem(error));
    } finally {
      setMoreLoading(false);
    }
  }

  return {
    rows,
    counted: streamCounted === undefined ? firstPage?.counted : streamCounted,
    resource: page.resource,
    retry: page.retry,
    retrying: page.retrying,
    live,
    streamProblem,
    restart: () => setAttempt((value) => value + 1),
    loadMore,
    hasMore: Boolean(cursor),
    moreLoading,
    moreProblem,
  };
}
