import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { asProblem, localProblem, request } from '@/api';
import type { ClassInfo } from '@/api';
import { useCatalog } from '@/api/catalog';
import { useResource } from '@/api/use-resource';
import { FormDialog } from '@/components/form-dialog';
import { EmptyState, PageHeader } from '@/components/layout';
import { Timestamp } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { Field, Input } from '@/ui/field';

const columns: readonly Column<ClassInfo>[] = [
  {
    id: 'name',
    label: 'Lớp',
    cell: ({ id, name }) => (
      <Link
        className="font-semibold hover:underline"
        to={`/classes/${encodeURIComponent(id)}`}
      >
        {name}
      </Link>
    ),
  },
  {
    id: 'inviteCode',
    label: 'Mã mời',
    cell: ({ inviteCode }) => (
      <code className="font-mono text-sm">{inviteCode}</code>
    ),
  },
  { id: 'tas', label: 'TA', numeric: true, cell: (row) => row.taCount ?? 0 },
  {
    id: 'students',
    label: 'Sinh viên',
    numeric: true,
    cell: (row) => row.studentCount ?? 0,
  },
  {
    id: 'createdAt',
    label: 'Tạo lúc',
    cell: ({ createdAt }) => <Timestamp iso={createdAt} />,
  },
];

export function className(value: string) {
  const name = value.trim();
  if (!name || [...name].length > 100)
    throw localProblem('validation', 'Tên lớp từ 1–100 ký tự.', 400);
  return name;
}

export function CreateClassDialog() {
  const [name, setName] = useState('');
  const { retryNames } = useCatalog();
  const navigate = useNavigate();
  return (
    <FormDialog
      title="Tạo lớp"
      submitLabel="Tạo lớp"
      pendingLabel="Đang tạo…"
      success="Đã tạo lớp"
      getProblem={asProblem}
      onOpenChange={(open) => {
        if (!open) setName('');
      }}
      onSubmit={async () => {
        const created = await request<{ class: ClassInfo }>('/admin/classes', {
          method: 'POST',
          json: { name: className(name) },
        });
        retryNames();
        void navigate(`/classes/${encodeURIComponent(created.class.id)}`);
      }}
      trigger={
        <Button icon={<Plus className="icon" aria-hidden />}>Tạo lớp</Button>
      }
    >
      <Field id="class-name" label="Tên lớp">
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
  );
}

export function AdminHomePage() {
  usePageTitle('Lớp học');
  const { resource, retry } = useResource<{ classes: ClassInfo[] }>(
    '/admin/classes',
  );
  return (
    <>
      <PageHeader title="Lớp học" action={<CreateClassDialog />} />
      <Table
        columns={columns}
        rows={resource.state === 'ready' ? resource.data.classes : []}
        rowId={({ id }) => id}
        caption="Mọi lớp"
        loading={resource.state === 'loading'}
        problem={resource.state === 'error' ? resource.problem : undefined}
        empty={
          resource.state === 'error' ? undefined : (
            <EmptyState title="Chưa có lớp nào" />
          )
        }
      />
      {resource.state === 'error' && (
        <div>
          <Button variant="outline" size="sm" onClick={retry}>
            Thử lại
          </Button>
        </div>
      )}
    </>
  );
}
