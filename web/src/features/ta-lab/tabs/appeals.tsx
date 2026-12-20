import { ChevronRight } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Appeal, TaLab } from '@/api';
import { useResource } from '@/api/use-resource';
import { AppealBadge } from '@/components/badges';
import { Cluster, EmptyState, Panel } from '@/components/layout';
import { Timestamp } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { Button } from '@/ui/button';
import { detailNavigation, labPath, useLabMarks } from '../data';

export function AppealsTab({
  lab,
  marks,
  published,
  pending,
  refreshKey,
}: {
  lab: TaLab;
  marks: ReturnType<typeof useLabMarks>;
  published: boolean;
  pending: ReturnType<typeof useResource<{ appeals: Appeal[] }>>['resource'];
  refreshKey: number;
}) {
  const [search, setSearch] = useSearchParams();
  const filter = search.get('filter') === 'all' ? 'all' : 'pending';
  const all = useResource<{ appeals: Appeal[] }>(
    `${labPath(lab.id)}/appeals`,
    true,
    filter === 'all' ? undefined : null,
    { refreshKey, keepDataOnRefreshError: true, queueRefresh: true },
  );
  const resource = filter === 'pending' ? pending : all.resource;
  const constraint = (id: string) =>
    lab.constraints.find((item) => item.id === id)?.text ?? '';
  const student = (appeal: Appeal) => {
    const row = marks.bySubmission.get(appeal.submissionId);
    return row?.displayName ?? appeal.submissionId.slice(0, 8);
  };
  const columns: readonly Column<Appeal>[] = [
    {
      id: 'student',
      label: 'Sinh viên',
      cell: (appeal) => <span className="font-medium">{student(appeal)}</span>,
    },
    {
      id: 'constraint',
      label: 'Khoản trừ',
      cell: ({ constraintId }) => (
        <span className="flex gap-2">
          <code className="text-xs text-muted-foreground">{constraintId}</code>
          <span className="line-clamp-2 wrap-anywhere">
            {constraint(constraintId)}
          </span>
        </span>
      ),
    },
    {
      id: 'createdAt',
      label: 'Gửi lúc',
      cell: ({ createdAt }) => <Timestamp iso={createdAt} />,
    },
    {
      id: 'status',
      label: 'Trạng thái',
      cell: ({ status }) => <AppealBadge state={status} />,
    },
    {
      id: 'open',
      label: 'Mở khiếu nại',
      action: true,
      cell: (appeal) => (
        <Button
          asChild
          variant="ghost"
          size="icon"
          aria-label={`Mở khiếu nại ${appeal.constraintId} của ${student(appeal)}`}
        >
          <Link
            to={`/appeals/${encodeURIComponent(appeal.id)}`}
            state={detailNavigation}
          >
            <ChevronRight className="icon" aria-hidden />
          </Link>
        </Button>
      ),
    },
  ];
  return (
    <Panel title="Khiếu nại" flush>
      <Cluster
        className="border-b px-5 py-3"
        role="group"
        aria-label="Lọc khiếu nại"
      >
        {(
          [
            ['pending', 'Chờ quyết định'],
            ['all', 'Tất cả'],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            variant={filter === id ? 'outline' : 'ghost'}
            size="sm"
            aria-pressed={filter === id}
            onClick={() =>
              setSearch(
                (current) => {
                  const next = new URLSearchParams(current);
                  if (id === 'all') next.set('filter', id);
                  else next.delete('filter');
                  return next;
                },
                { replace: true },
              )
            }
          >
            {label}
          </Button>
        ))}
      </Cluster>
      <Table
        flush
        columns={columns}
        rows={resource.state === 'ready' ? resource.data.appeals : []}
        rowId={({ id }) => id}
        caption="Khiếu nại của lab"
        loading={resource.state === 'loading'}
        problem={
          resource.state === 'error'
            ? resource.problem
            : filter === 'all'
              ? all.refreshError
              : undefined
        }
        empty={
          <EmptyState title="Chưa có khiếu nại">
            {published
              ? undefined
              : 'Sinh viên khiếu nại được sau khi Publish.'}
          </EmptyState>
        }
      />
    </Panel>
  );
}
