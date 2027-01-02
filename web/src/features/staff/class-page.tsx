import { Pencil, Plus, RefreshCw, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { asProblem, localProblem, request } from '@/api';
import type { ClassInfo, LabSummary, Role, User } from '@/api';
import { useCatalog } from '@/api/catalog';
import { useRefreshOnFocus } from '@/api/use-refresh';
import { useResource } from '@/api/use-resource';
import { PhaseBadge } from '@/components/badges';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormDialog } from '@/components/form-dialog';
import {
  Cluster,
  EmptyState,
  Meta,
  PageColumns,
  PageHeader,
  Panel,
} from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { DeadlineHint, IdChip, Loading, Timestamp } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { Field, Input, Select } from '@/ui/field';
import { className } from './admin-home';

const enc = encodeURIComponent;

export function StaffClassPage({ role }: { role: Role }) {
  const { classId = '' } = useParams();
  return <ClassView key={classId} classId={classId} role={role} />;
}

function ClassView({ classId, role }: { classId: string; role: Role }) {
  const path = `/classes/${enc(classId)}`;
  const { resource, retry, retrying } = useResource<{ class: ClassInfo }>(path);
  const tas = useResource<{ users: User[] }>(
    `/admin/classes/${enc(classId)}/tas`,
    true,
    role === 'admin' && resource.state === 'ready' ? undefined : null,
  );
  function refreshAssignments() {
    retry();
    tas.retry();
  }
  useRefreshOnFocus(retry);
  const info = resource.state === 'ready' ? resource.data.class : undefined;
  usePageTitle(info?.name ?? 'Lớp học');

  if (resource.state !== 'ready' || !info)
    return (
      <>
        <PageHeader title="Lớp học" />
        {resource.state === 'error' ? (
          <>
            <ProblemAlert problem={resource.problem} />
            <div>
              {resource.problem.status >= 500 ||
              resource.problem.status === 0 ? (
                <Button variant="outline" onClick={retry} loading={retrying}>
                  Thử lại
                </Button>
              ) : (
                <Button asChild variant="outline">
                  <Link to="/">Về trang đầu</Link>
                </Button>
              )}
            </div>
          </>
        ) : (
          <Loading label="Đang tải lớp" />
        )}
      </>
    );

  return (
    <>
      <PageHeader
        title={info.name}
        reserveMeta
        meta={
          <>
            <InviteCode info={info} changed={retry} />
            <Meta label="Sinh viên">{info.studentCount ?? 0}</Meta>
            {role === 'admin' && <Meta label="TA">{info.taCount ?? 0}</Meta>}
          </>
        }
        action={
          role === 'TA' ? (
            <Button asChild icon={<Plus className="icon" aria-hidden />}>
              <Link to={`/classes/${enc(classId)}/labs/new`}>Tạo lab</Link>
            </Button>
          ) : (
            <AssignTa info={info} changed={refreshAssignments} />
          )
        }
      />
      {role === 'TA' ? (
        <PageColumns
          asideLabel="Sinh viên của lớp"
          aside={<Students classId={classId} changed={retry} />}
        >
          <Labs classId={classId} />
        </PageColumns>
      ) : (
        <PageColumns
          asideLabel="Sinh viên của lớp"
          aside={<Students classId={classId} changed={retry} />}
        >
          <Tas
            info={info}
            resource={tas.resource}
            changed={refreshAssignments}
          />
          <Rename info={info} changed={retry} />
        </PageColumns>
      )}
    </>
  );
}

function InviteCode({
  info,
  changed,
}: {
  info: ClassInfo;
  changed: () => void;
}) {
  if (!info.inviteCode) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span>Mã mời</span>
      <span className="font-semibold text-foreground">
        <IdChip id={info.inviteCode} label="mã mời" />
      </span>
      <ConfirmDialog
        title={`Đổi mã mời của ${info.name}?`}
        confirmLabel="Đổi mã"
        loadingLabel="Đang đổi…"
        success="Đã đổi mã mời"
        getProblem={asProblem}
        onConfirm={async () => {
          await request(`/admin/classes/${enc(info.id)}/invite-code`, {
            method: 'POST',
          });
          changed();
        }}
        trigger={
          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw className="icon" aria-hidden />}
          >
            Đổi mã mời
          </Button>
        }
      >
        <p className="text-sm">
          Mã <code className="font-mono">{info.inviteCode}</code> hết hiệu lực
          ngay. Sinh viên đã vào lớp không bị ảnh hưởng.
        </p>
      </ConfirmDialog>
    </span>
  );
}

const labColumns: readonly Column<LabSummary>[] = [
  {
    id: 'title',
    label: 'Lab',
    cell: ({ id, title }) => (
      <Link
        className="inline-block min-w-20 font-semibold wrap-anywhere hover:underline"
        to={`/labs/${enc(id)}`}
      >
        {title}
      </Link>
    ),
  },
  {
    id: 'deadline',
    label: 'Hạn nộp',
    cell: ({ opensAt, deadline, phase }) => (
      <span className="flex flex-col items-start">
        <DeadlineHint deadline={deadline} phase={phase} />
        <span className="pb-1 text-xs text-muted-foreground">
          Mở <Timestamp iso={opensAt} precision="minute" />
        </span>
      </span>
    ),
  },
  {
    id: 'phase',
    label: 'Trạng thái',
    cell: ({ phase, deadline }) => (
      <PhaseBadge phase={phase} deadline={deadline} />
    ),
  },
];

function Labs({ classId }: { classId: string }) {
  const { classes } = useCatalog();
  const list = classes.find(({ id }) => id === classId)?.list;
  return (
    <Panel title="Lab" flush>
      {!list || list.state === 'loading' ? (
        <div className="p-5">
          <Loading label="Đang tải lab" />
        </div>
      ) : list.state === 'error' ? (
        <div className="p-5">
          <ProblemAlert problem={list.problem} />
        </div>
      ) : (
        <Table
          flush
          columns={labColumns}
          rows={list.labs}
          rowId={({ id }) => id}
          caption="Lab của lớp"
          empty={<EmptyState title="Chưa có lab nào" />}
        />
      )}
    </Panel>
  );
}

function UserCell({ user }: { user: User }) {
  return (
    <span className="flex flex-col">
      <span className="font-medium">{user.displayName}</span>
      <code className="text-xs text-muted-foreground">{user.username}</code>
    </span>
  );
}

function Students({
  classId,
  changed,
}: {
  classId: string;
  changed: () => void;
}) {
  const { resource, retry } = useResource<{ users: User[] }>(
    `/classes/${enc(classId)}/students`,
  );
  useRefreshOnFocus(retry);
  const users = resource.state === 'ready' ? resource.data.users : [];
  const columns: readonly Column<User>[] = [
    {
      id: 'name',
      label: 'Sinh viên',
      cell: (user) => <UserCell user={user} />,
    },
    {
      id: 'remove',
      label: 'Gỡ khỏi lớp',
      action: true,
      cell: (user) => (
        <ConfirmDialog
          title={`Gỡ ${user.displayName} khỏi lớp?`}
          confirmLabel="Gỡ khỏi lớp"
          loadingLabel="Đang gỡ…"
          destructive
          success="Đã gỡ sinh viên"
          getProblem={asProblem}
          onConfirm={async () => {
            await request(`/classes/${enc(classId)}/students/${enc(user.id)}`, {
              method: 'DELETE',
            });
            retry();
            changed();
          }}
          trigger={
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Gỡ ${user.displayName} khỏi lớp`}
            >
              Gỡ
            </Button>
          }
        >
          <p className="text-sm">
            Chỉ gỡ được sinh viên vào nhầm lớp và chưa nộp bài.
          </p>
        </ConfirmDialog>
      ),
    },
  ];
  return (
    <Panel
      title="Sinh viên"
      side={
        <span className="text-xs text-muted-foreground tabular-nums">
          {users.length}
        </span>
      }
      flush
    >
      <Table
        flush
        compact
        columns={columns}
        rows={users}
        rowId={({ id }) => id}
        caption="Sinh viên của lớp"
        loading={resource.state === 'loading'}
        problem={resource.state === 'error' ? resource.problem : undefined}
        empty={
          <EmptyState title="Chưa có sinh viên" compact>
            Sinh viên vào lớp bằng mã mời.
          </EmptyState>
        }
      />
    </Panel>
  );
}

function Tas({
  info,
  resource,
  changed,
}: {
  info: ClassInfo;
  resource: ReturnType<typeof useResource<{ users: User[] }>>['resource'];
  changed: () => void;
}) {
  const columns: readonly Column<User>[] = [
    { id: 'name', label: 'TA', cell: (user) => <UserCell user={user} /> },
    {
      id: 'remove',
      label: 'Gỡ khỏi lớp',
      action: true,
      cell: (user) => (
        <ConfirmDialog
          title={`Gỡ ${user.displayName} khỏi ${info.name}?`}
          confirmLabel="Gỡ khỏi lớp"
          loadingLabel="Đang gỡ…"
          destructive
          success="Đã gỡ TA"
          getProblem={asProblem}
          onConfirm={async () => {
            await request(
              `/admin/classes/${enc(info.id)}/tas/${enc(user.id)}`,
              { method: 'DELETE' },
            );
            changed();
          }}
          trigger={
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Gỡ ${user.displayName} khỏi lớp`}
            >
              Gỡ khỏi lớp
            </Button>
          }
        >
          <p className="text-sm">
            TA không còn thấy lab, bài nộp và review của lớp này.
          </p>
        </ConfirmDialog>
      ),
    },
  ];
  return (
    <Panel title="TA của lớp" flush>
      <Table
        flush
        columns={columns}
        rows={resource.state === 'ready' ? resource.data.users : []}
        rowId={({ id }) => id}
        caption="TA của lớp"
        loading={resource.state === 'loading'}
        problem={resource.state === 'error' ? resource.problem : undefined}
        empty={<EmptyState title="Chưa gán TA" compact />}
      />
    </Panel>
  );
}

function AssignTa({ info, changed }: { info: ClassInfo; changed: () => void }) {
  const [userId, setUserId] = useState('');
  const tas = useResource<{ users: User[] }>('/admin/users?role=TA');
  const options = tas.resource.state === 'ready' ? tas.resource.data.users : [];
  return (
    <FormDialog
      title={`Gán TA cho ${info.name}`}
      label="Gán TA"
      submitLabel="Gán TA"
      success="Đã gán TA"
      getProblem={asProblem}
      onOpenChange={(open) => {
        if (open) tas.retry();
        else setUserId('');
      }}
      onSubmit={async () => {
        if (!userId)
          throw localProblem('validation', 'Chọn một tài khoản TA.', 400);
        await request(`/admin/classes/${enc(info.id)}/tas`, {
          method: 'POST',
          json: { userId },
        });
        changed();
      }}
      trigger={
        <Button icon={<UserPlus className="icon" aria-hidden />}>Gán TA</Button>
      }
    >
      {tas.resource.state === 'error' && (
        <ProblemAlert problem={tas.resource.problem} />
      )}
      <Field
        id="assign-ta"
        label="Tài khoản TA"
        hint={
          tas.resource.state === 'ready' && options.length === 0 ? (
            <>
              Chưa có tài khoản TA. Tạo ở{' '}
              <Link className="underline" to="/users">
                Quản lý người dùng
              </Link>
              .
            </>
          ) : undefined
        }
      >
        {(attrs) => (
          <Select
            {...attrs}
            value={userId}
            onChange={(event) => setUserId(event.currentTarget.value)}
          >
            <option value="">Chọn TA</option>
            {options.map((user) => (
              <option key={user.id} value={user.id}>
                {user.displayName} ({user.username})
              </option>
            ))}
          </Select>
        )}
      </Field>
    </FormDialog>
  );
}

function Rename({ info, changed }: { info: ClassInfo; changed: () => void }) {
  const [name, setName] = useState(info.name);
  const { retryNames } = useCatalog();
  return (
    <Panel title="Thông tin lớp">
      <Cluster className="justify-between">
        <span className="text-sm">
          Tạo lúc <Timestamp iso={info.createdAt} />
        </span>
        <FormDialog
          title="Đổi tên lớp"
          submitLabel="Lưu tên"
          success="Đã đổi tên lớp"
          getProblem={asProblem}
          onOpenChange={(open) => {
            if (open) setName(info.name);
          }}
          onSubmit={async () => {
            await request(`/admin/classes/${enc(info.id)}`, {
              method: 'PATCH',
              json: { name: className(name) },
            });
            retryNames();
            changed();
          }}
          trigger={
            <Button
              variant="outline"
              size="sm"
              icon={<Pencil className="icon" aria-hidden />}
            >
              Đổi tên
            </Button>
          }
        >
          <Field id="rename-class" label="Tên lớp">
            {(attrs) => (
              <Input
                {...attrs}
                autoComplete="off"
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.currentTarget.value)}
              />
            )}
          </Field>
        </FormDialog>
      </Cluster>
    </Panel>
  );
}
