import { BookOpen, KeyRound } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type { LabSummary, Role } from '@/api';
import { classLabel, useCatalog } from '@/api/catalog';
import type { ClassEntry } from '@/api/catalog';
import { PhaseBadge } from '@/components/badges';
import {
  Cluster,
  EmptyState,
  PageHeader,
  Panel,
  Stack,
} from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { ClassNamesAlert } from './class-names-alert';
import { DeadlineHint, Loading } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { groupLabs } from '@/lib/lab-phase';
import { useMinuteClock } from '@/lib/minute-clock';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';

const columns: readonly Column<LabSummary>[] = [
  {
    id: 'title',
    label: 'Lab',
    cell: ({ id, title }) => (
      <Link
        className="font-semibold wrap-anywhere hover:underline"
        to={`/labs/${encodeURIComponent(id)}`}
      >
        {title}
      </Link>
    ),
  },
  {
    id: 'phase',
    label: 'Trạng thái',
    widthClassName: 'w-44',
    cell: ({ phase, deadline }) => (
      <PhaseBadge phase={phase} deadline={deadline} />
    ),
  },
  {
    id: 'deadline',
    label: 'Hạn nộp',
    widthClassName: 'w-64',
    cell: ({ deadline, phase }) => (
      <DeadlineHint deadline={deadline} phase={phase} />
    ),
  },
];
const closedPreviewLimit = 3;

function ClassPanel({
  entry,
  preview = false,
  role,
}: {
  entry: ClassEntry;
  preview?: boolean;
  role: Role;
}) {
  const { retryLabs } = useCatalog();
  const now = useMinuteClock();
  const title = classLabel(entry);
  const { list } = entry;
  const classPath = '/classes/' + encodeURIComponent(entry.id);
  const name = (
    <Link className="hover:underline" to={classPath}>
      {title}
    </Link>
  );
  if (list.state === 'loading') return <Loading label="Đang tải lab của lớp" />;

  const { open, closed, draft } = groupLabs(
    list.state === 'ready' ? list.labs : [],
    now,
  );
  const groups = [
    { label: 'Đang mở', rows: open },
    ...(role === 'TA' ? [{ label: 'Sắp mở', rows: draft }] : []),
    {
      label: 'Đã đóng',
      rows: preview ? closed.slice(0, closedPreviewLimit) : closed,
    },
  ];
  if (list.state === 'ready' && groups.every(({ rows }) => rows.length === 0)) {
    const empty = (
      <EmptyState title="Chưa có lab nào">
        {role === 'TA'
          ? 'Mở lớp để tạo lab.'
          : 'Lab hiện ở đây khi lớp mở nhận bài.'}
      </EmptyState>
    );
    return preview ? (
      <section>
        <h2 className="text-panel-title font-semibold">{name}</h2>
        {empty}
      </section>
    ) : (
      empty
    );
  }
  const content =
    list.state === 'error' ? (
      <Stack className={preview ? 'items-start p-5' : 'items-start'}>
        <ProblemAlert problem={list.problem} />
        <Button
          variant="outline"
          size="sm"
          loading={list.retrying ?? false}
          onClick={() => retryLabs(entry.id)}
        >
          {list.retrying ? 'Đang tải…' : 'Thử lại'}
        </Button>
      </Stack>
    ) : (
      <Table
        flush={preview}
        columns={columns}
        groups={groups}
        rowId={(lab) => lab.id}
        caption={'Lab của ' + title}
        tableClassName="min-w-[40rem]"
      />
    );
  if (!preview) return content;

  return (
    <Panel
      title={
        <Cluster>
          <BookOpen className="icon text-muted-foreground" aria-hidden />
          {name}
        </Cluster>
      }
      footer={
        closed.length > closedPreviewLimit && (
          <Link
            to={classPath}
            className="font-medium text-primary-text hover:underline"
          >
            Xem tất cả ({closed.length})
          </Link>
        )
      }
      flush
    >
      {content}
    </Panel>
  );
}

export function HomePage({ role }: { role: Role }) {
  const { classes, namesLoading, namesError } = useCatalog();
  const waitingForNames =
    (role === 'admin' || classes.length > 0) && namesLoading;
  const waitingForLabs =
    role !== 'admin' && classes.some(({ list }) => list.state === 'loading');
  usePageTitle('Lớp học');
  return (
    <>
      <PageHeader
        title="Lớp học"
        action={
          role === 'student' && (
            <Button asChild icon={<KeyRound className="icon" aria-hidden />}>
              <Link to="/join">Vào lớp</Link>
            </Button>
          )
        }
      />
      {waitingForNames || waitingForLabs ? (
        <Loading label="Đang tải lớp học" />
      ) : role !== 'admin' && classes.length > 0 ? (
        <Stack gap={6}>
          {classes.map((entry) => (
            <ClassPanel key={entry.id} entry={entry} preview role={role} />
          ))}
        </Stack>
      ) : role === 'admin' && namesError ? null : (
        <EmptyState
          title={
            classes.length > 0 ? 'Chọn lớp ở thanh bên' : 'Chưa có lớp nào'
          }
        >
          {role === 'student' && 'Lớp học hiện ở đây sau khi bạn vào lớp.'}
        </EmptyState>
      )}
    </>
  );
}

export function ClassPage({ role }: { role: Role }) {
  const { classId } = useParams();
  const { classes, namesLoading, namesError, retryNames, retryingNames } =
    useCatalog();
  const entry = classes.find(({ id }) => id === classId);
  const title = entry && classLabel(entry);
  usePageTitle(title ?? 'Lớp học');
  if ((role === 'admin' || entry) && namesLoading)
    return (
      <>
        <PageHeader title={title ?? 'Lớp học'} />
        <Loading label="Đang tải lớp" />
      </>
    );
  if (role === 'admin' && namesError)
    return (
      <>
        <PageHeader title="Lớp học" />
        <ClassNamesAlert
          problem={namesError}
          retry={retryNames}
          retrying={retryingNames}
        />
      </>
    );
  if (!entry || !title)
    return (
      <>
        <PageHeader title="Không tìm thấy" />
        <ProblemAlert slug="not-found" />
        <div>
          <Button asChild variant="outline">
            <Link to="/">Về trang đầu</Link>
          </Button>
        </div>
      </>
    );

  return (
    <>
      <PageHeader title={title} />
      {role === 'student' ? (
        <ClassPanel entry={entry} role={role} />
      ) : (
        <EmptyState title="Chưa có nội dung lớp học" />
      )}
    </>
  );
}
