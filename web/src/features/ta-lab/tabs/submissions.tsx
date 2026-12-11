import { useEffect, useState } from 'react';
import { asProblem, request } from '@/api';
import type { Problem, SubmissionSummary } from '@/api';
import { Badge, SubmissionResultBadge } from '@/components/badges';
import { EmptyState, Panel } from '@/components/layout';
import { IdChip, Timestamp } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { labPath, useLabMarks } from '../data';

type Page = { submissions: SubmissionSummary[]; nextCursor: string | null };

// Every attempt of the lab (FAQ-10), newest first, 50 per page. The counted
// attempt of each student comes from the mark sheet.
export function SubmissionsTab({
  labId,
  marks,
}: {
  labId: string;
  marks: ReturnType<typeof useLabMarks>;
}) {
  const [rows, setRows] = useState<SubmissionSummary[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<Problem>();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setProblem(undefined);
    const query = new URLSearchParams({ limit: '50' });
    if (cursor) query.set('cursor', cursor);
    void request<Page>(`${labPath(labId)}/submissions?${query}`, {
      signal: controller.signal,
    }).then(
      (page) => {
        if (controller.signal.aborted) return;
        setRows((current) =>
          cursor ? [...current, ...page.submissions] : page.submissions,
        );
        setNext(page.nextCursor);
        setLoading(false);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setProblem(asProblem(error));
        setLoading(false);
      },
    );
    return () => controller.abort();
  }, [labId, cursor]);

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
    <Panel title="Mọi bài nộp" flush>
      <Table
        flush
        columns={columns}
        rows={rows}
        rowId={({ id }) => id}
        caption="Mọi bài nộp của lab"
        loading={loading}
        problem={problem}
        empty={<EmptyState title="Chưa có bài nộp" />}
        onLoadMore={next ? () => setCursor(next) : undefined}
      />
    </Panel>
  );
}
