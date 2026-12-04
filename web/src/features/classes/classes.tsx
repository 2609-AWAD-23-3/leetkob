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
  UnavailableAction,
} from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { ClassNamesAlert } from './class-names-alert';
import { Loading, Timestamp } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';

const columns: readonly Column<LabSummary>[] = [
  {
    id: 'title',
    label: 'Lab',
    cell: ({ id, title }) => (
      <Link
        className="font-semibold hover:underline"
        to={`/labs/${encodeURIComponent(id)}`}
      >
        {title}
      </Link>
    ),
  },
  {
    id: 'phase',
    label: 'Trạng thái',
    cell: ({ phase }) => <PhaseBadge phase={phase} />,
  },
  {
    id: 'deadline',
    label: 'Hạn nộp',
    cell: ({ deadline }) => <Timestamp iso={deadline} />,
  },
];

function ClassPanel({
  entry,
  classLink,
}: {
  entry: ClassEntry;
  classLink?: boolean;
}) {
  const { retryLabs } = useCatalog();
  const title = classLabel(entry);
  const { list } = entry;
  const name = classLink ? (
    <Link
      className="hover:underline"
      to={'/classes/' + encodeURIComponent(entry.id)}
    >
      {title}
    </Link>
  ) : (
    title
  );
  if (list.state === 'loading') return <Loading label="Đang tải lab của lớp" />;
  if (list.state === 'ready' && list.labs.length === 0) {
    const empty = (
      <EmptyState title="Chưa có lab nào">
        Lab hiện ở đây khi lớp mở nhận bài.
      </EmptyState>
    );
    return classLink ? (
      <section>
        <h2 className="text-panel-title font-semibold">{name}</h2>
        {empty}
      </section>
    ) : (
      empty
    );
  }
  return (
    <Panel
      title={
        <Cluster>
          <BookOpen className="icon text-muted-foreground" aria-hidden />
          {name}
        </Cluster>
      }
      flush
    >
      {list.state === 'error' ? (
        <Stack className="items-start p-5">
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
          flush
          columns={columns}
          rows={list.labs}
          rowId={(lab) => lab.id}
          caption={'Lab của ' + title}
        />
      )}
    </Panel>
  );
}

export function HomePage({ role }: { role: Role }) {
  const { classes, namesLoading, namesError } = useCatalog();
  const waitingForNames =
    (role === 'admin' || classes.length > 0) && namesLoading;
  const waitingForLabs =
    role === 'student' && classes.some(({ list }) => list.state === 'loading');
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
      ) : role === 'student' && classes.length > 0 ? (
        <Stack gap={6}>
          {classes.map((entry) => (
            <ClassPanel key={entry.id} entry={entry} classLink />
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
        <ClassPanel entry={entry} />
      ) : (
        <EmptyState title="Chưa có nội dung lớp học" />
      )}
    </>
  );
}

export function PlaceholderPage({
  title,
  empty,
  action,
}: {
  title: string;
  empty: string;
  action: string;
}) {
  usePageTitle(title);
  return (
    <>
      <PageHeader
        title={title}
        action={<UnavailableAction>{action}</UnavailableAction>}
      />
      <EmptyState title={empty} />
    </>
  );
}
