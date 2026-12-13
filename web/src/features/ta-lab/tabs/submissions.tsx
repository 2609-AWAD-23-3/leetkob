import { useEffect, useEffectEvent, useState } from 'react';
import { asProblem, request } from '@/api';
import type { Problem, SubmissionSummary } from '@/api';
import { useLoadQueue } from '@/api/use-load-queue';
import { Badge, SubmissionResultBadge } from '@/components/badges';
import { EmptyState, Panel } from '@/components/layout';
import { IdChip, Timestamp } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { Button } from '@/ui/button';
import { labPath, useLabMarks } from '../data';

type Page = { submissions: SubmissionSummary[]; nextCursor: string | null };

// Every attempt of the lab (FAQ-10), newest first, 50 per page. The counted
// attempt of each student comes from the mark sheet.
export function SubmissionsTab({
  labId,
  marks,
  refreshKey,
}: {
  labId: string;
  marks: ReturnType<typeof useLabMarks>;
  refreshKey: number;
}) {
  const [loaded, setLoaded] = useState<{
    rows: SubmissionSummary[];
    next: string | null;
    pages: number;
    refreshKey: number;
  }>();
  const [pageCount, setPageCount] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<Problem>();
  const { enqueue, cancel } = useLoadQueue();

  const load = useEffectEvent(
    async (signal: AbortSignal, pageCount: number, refreshKey: number) => {
      setLoading(true);
      setProblem(undefined);
      // Load-more continues from the current cursor. An invalidation starts back
      // at the head and rebuilds the same window so new rows do not create gaps.
      const previous =
        loaded?.refreshKey === refreshKey && loaded.pages < pageCount
          ? loaded
          : undefined;
      const rows = [...(previous?.rows ?? [])];
      let next = previous?.next ?? null;
      let pages = previous?.pages ?? 0;
      try {
        while (pages < pageCount) {
          const query = new URLSearchParams({ limit: '50' });
          if (next) query.set('cursor', next);
          const page = await request<Page>(
            `${labPath(labId)}/submissions?${query}`,
            { signal },
          );
          if (signal.aborted) return;
          rows.push(...page.submissions);
          pages += 1;
          next = page.nextCursor;
          if (!next) break;
        }
        // Dedupe overlapping pages if intake changes between requests.
        setLoaded({
          rows: [...new Map(rows.map((row) => [row.id, row])).values()],
          next,
          pages,
          refreshKey,
        });
      } catch (error) {
        if (signal.aborted) return;
        const failure = asProblem(error);
        if ([401, 403, 404].includes(failure.status)) setLoaded(undefined);
        setProblem(failure);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
  );

  useEffect(() => cancel, [cancel, labId]);
  useEffect(() => {
    void enqueue((signal) => load(signal, pageCount, refreshKey));
  }, [labId, pageCount, refreshKey, attempt, enqueue]);

  const columns: readonly Column<SubmissionSummary>[] = [
    {
      id: 'student',
      label: 'Sinh viên',
      cell: ({ studentId }) => (
        <span className="font-medium">{marks.name(studentId)}</span>
      ),
    },
    {
      id: 'submittedAt',
      label: 'Nộp lúc',
      cell: ({ submittedAt }) => <Timestamp iso={submittedAt} />,
    },
    {
      id: 'result',
      label: 'Kết quả chấm',
      cell: ({ status, verdict }) => (
        <SubmissionResultBadge status={status} verdict={verdict ?? undefined} />
      ),
    },
    {
      id: 'counted',
      label: 'Bài được tính',
      cell: ({ id }) =>
        marks.bySubmission.has(id) ? (
          <Badge kind="counted" value="final" />
        ) : null,
    },
    {
      id: 'id',
      label: 'Submission ID',
      cell: ({ id }) => <IdChip id={id} />,
    },
  ];
  return (
    <Panel
      title="Mọi bài nộp"
      flush
      side={
        problem && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAttempt((count) => count + 1)}
          >
            Thử lại
          </Button>
        )
      }
    >
      <Table
        flush
        columns={columns}
        rows={loaded?.rows ?? []}
        rowId={({ id }) => id}
        caption="Mọi bài nộp của lab"
        loading={loading}
        problem={problem}
        empty={<EmptyState title="Chưa có bài nộp" />}
        onLoadMore={
          loaded?.next
            ? () => {
                setPageCount(loaded.pages + 1);
                setAttempt((count) => count + 1);
              }
            : undefined
        }
      />
    </Panel>
  );
}
