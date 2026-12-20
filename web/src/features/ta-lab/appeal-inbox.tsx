import { ChevronRight } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Appeal, AppealStatus } from '@/api';
import { useResource } from '@/api/use-resource';
import { AppealBadge } from '@/components/badges';
import {
  Cluster,
  EmptyState,
  PageHeader,
  Panel,
  Stack,
} from '@/components/layout';
import { Timestamp } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { enc } from './data';

type InboxAppeal = Appeal & {
  classId: string;
  className: string;
  labTitle: string;
  student: { id: string; displayName: string };
};
const filters: readonly { status: AppealStatus; label: string }[] = [
  { status: 'pending', label: 'Chờ quyết định' },
  { status: 'accepted', label: 'Đã chấp nhận' },
  { status: 'rejected', label: 'Đã từ chối' },
];
const columns: readonly Column<InboxAppeal>[] = [
  {
    id: 'student',
    label: 'Sinh viên',
    cell: ({ student }) => (
      <span className="font-medium">{student.displayName}</span>
    ),
  },
  {
    id: 'lab',
    label: 'Lab',
    cell: ({ labTitle, className }) => (
      <div className="py-2 wrap-anywhere">
        <p>{labTitle}</p>
        <p className="text-xs text-muted-foreground">{className}</p>
      </div>
    ),
  },
  {
    id: 'constraint',
    label: 'Khoản trừ',
    cell: ({ constraintId }) => <code>{constraintId}</code>,
  },
  {
    id: 'created',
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
    cell: ({ id, student, constraintId, status }) => (
      <Button
        asChild
        variant="ghost"
        size="icon"
        aria-label={`Mở khiếu nại ${constraintId} của ${student.displayName}`}
      >
        <Link to={`/appeals/${enc(id)}?from=inbox&status=${status}`}>
          <ChevronRight className="icon" aria-hidden />
        </Link>
      </Button>
    ),
  },
];

export function TaAppealInboxPage() {
  usePageTitle('Khiếu nại các lớp');
  const [search, setSearch] = useSearchParams();
  const selected =
    filters.find(({ status }) => status === search.get('status'))?.status ??
    'pending';
  const { resource, retry, retrying } = useResource<{ appeals: InboxAppeal[] }>(
    `/ta/appeals?status=${selected}`,
  );
  return (
    <Stack>
      <PageHeader
        title="Khiếu nại các lớp"
        action={
          <Button variant="outline" onClick={retry} disabled={retrying}>
            Tải lại
          </Button>
        }
      />
      <Panel title="Danh sách khiếu nại" flush>
        <Cluster
          className="border-b px-5 py-3"
          role="group"
          aria-label="Lọc khiếu nại"
        >
          {filters.map(({ status, label }) => (
            <Button
              key={status}
              variant={selected === status ? 'outline' : 'ghost'}
              aria-pressed={selected === status}
              size="sm"
              onClick={() =>
                setSearch(status === 'pending' ? {} : { status }, {
                  replace: true,
                })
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
          caption="Khiếu nại các lớp"
          loading={resource.state === 'loading'}
          problem={resource.state === 'error' ? resource.problem : undefined}
          empty={<EmptyState title="Chưa có khiếu nại ở trạng thái này" />}
        />
      </Panel>
    </Stack>
  );
}
