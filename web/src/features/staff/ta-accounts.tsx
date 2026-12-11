import { KeyRound, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { asProblem, localProblem, request } from '@/api';
import type { User } from '@/api';
import { useResource } from '@/api/use-resource';
import { FormDialog } from '@/components/form-dialog';
import { EmptyState, PageHeader } from '@/components/layout';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { Field, Input } from '@/ui/field';

// Same rules as POST /auth/register (docs/contract/auth.md); the server
// checks them again.
function password(value: string) {
  const length = [...value].length;
  if (length < 15 || length > 128)
    throw localProblem('validation', 'Mật khẩu 15–128 ký tự.', 400);
  return value;
}

function CreateTaDialog({ created }: { created: () => void }) {
  const empty = { username: '', displayName: '', password: '' };
  const [form, setForm] = useState(empty);
  const set = (key: keyof typeof empty) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  return (
    <FormDialog
      title="Tạo tài khoản TA"
      submitLabel="Tạo tài khoản TA"
      pendingLabel="Đang tạo…"
      success="Đã tạo tài khoản TA"
      getProblem={asProblem}
      onOpenChange={(open) => {
        if (!open) setForm(empty);
      }}
      onSubmit={async () => {
        if (!form.username.trim() || !form.displayName.trim())
          throw localProblem(
            'validation',
            'Nhập tên đăng nhập và tên hiển thị.',
            400,
          );
        await request('/admin/users', {
          method: 'POST',
          json: {
            username: form.username.trim(),
            displayName: form.displayName.trim(),
            password: password(form.password),
            role: 'TA',
          },
        });
        created();
      }}
      trigger={
        <Button icon={<UserPlus className="icon" aria-hidden />}>
          Tạo tài khoản TA
        </Button>
      }
    >
      <Field id="ta-username" label="Tên đăng nhập">
        {(attrs) => (
          <Input
            {...attrs}
            autoComplete="off"
            value={form.username}
            onChange={(event) => set('username')(event.currentTarget.value)}
          />
        )}
      </Field>
      <Field id="ta-display-name" label="Tên hiển thị">
        {(attrs) => (
          <Input
            {...attrs}
            autoComplete="off"
            value={form.displayName}
            onChange={(event) => set('displayName')(event.currentTarget.value)}
          />
        )}
      </Field>
      <PasswordField value={form.password} onChange={set('password')} />
    </FormDialog>
  );
}

function PasswordField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field id="ta-password" label="Mật khẩu" hint="15–128 ký tự.">
      {(attrs) => (
        <Input
          {...attrs}
          type="password"
          autoComplete="new-password"
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      )}
    </Field>
  );
}

function ResetPasswordDialog({ user }: { user: User }) {
  const [value, setValue] = useState('');
  return (
    <FormDialog
      title={`Đặt lại mật khẩu của ${user.displayName}`}
      label="Đặt lại mật khẩu"
      description="Mọi phiên đăng nhập của tài khoản này kết thúc ngay."
      submitLabel="Đặt mật khẩu"
      success="Đã đặt lại mật khẩu"
      getProblem={asProblem}
      onOpenChange={(open) => {
        if (!open) setValue('');
      }}
      onSubmit={async () => {
        await request(`/admin/users/${encodeURIComponent(user.id)}/password`, {
          method: 'POST',
          json: { password: password(value) },
        });
      }}
      trigger={
        <Button
          variant="ghost"
          size="sm"
          icon={<KeyRound className="icon" aria-hidden />}
          aria-label={`Đặt lại mật khẩu của ${user.displayName}`}
        >
          Đặt lại mật khẩu
        </Button>
      }
    >
      <PasswordField value={value} onChange={setValue} />
    </FormDialog>
  );
}

const columns: readonly Column<User>[] = [
  {
    id: 'displayName',
    label: 'Tên',
    cell: ({ displayName }) => (
      <span className="font-medium">{displayName}</span>
    ),
  },
  {
    id: 'username',
    label: 'Tên đăng nhập',
    cell: ({ username }) => <code className="text-sm">{username}</code>,
  },
  {
    id: 'password',
    label: 'Mật khẩu',
    action: true,
    cell: (user) => <ResetPasswordDialog user={user} />,
  },
];

export function TaAccountsPage() {
  usePageTitle('Tài khoản TA');
  const { resource, retry } = useResource<{ users: User[] }>(
    '/admin/users?role=TA',
  );
  return (
    <>
      <PageHeader
        title="Tài khoản TA"
        action={<CreateTaDialog created={retry} />}
      />
      <Table
        columns={columns}
        rows={resource.state === 'ready' ? resource.data.users : []}
        rowId={({ id }) => id}
        caption="Tài khoản TA"
        loading={resource.state === 'loading'}
        problem={resource.state === 'error' ? resource.problem : undefined}
        empty={<EmptyState title="Chưa có tài khoản TA" />}
      />
    </>
  );
}
