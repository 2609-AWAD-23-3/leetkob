import { KeyRound, UserPlus } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { asProblem, localProblem, request } from '@/api';
import type { AdminUser, AdminUserProfile, User } from '@/api';
import { useResource } from '@/api/use-resource';
import { FormDialog } from '@/components/form-dialog';
import { EmptyState, PageHeader } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { Loading } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { slugify } from '@/lib/format';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { Field, Input, Select } from '@/ui/field';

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
  const id = useId();
  return (
    <Field id={id} label="Mật khẩu" hint="15–128 ký tự.">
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
      description={`Tài khoản ${user.username} sẽ bị đăng xuất khỏi mọi phiên hiện tại.`}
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

const columns: readonly Column<AdminUser>[] = [
  {
    id: 'displayName',
    label: 'Tên',
    cell: ({ id, displayName }) => (
      <Link
        className="font-medium hover:underline"
        to={`/users/${encodeURIComponent(id)}`}
      >
        {displayName}
      </Link>
    ),
  },
  {
    id: 'username',
    label: 'Tên đăng nhập',
    cell: ({ username }) => <code className="text-sm">{username}</code>,
  },
  {
    id: 'role',
    label: 'Vai trò',
    cell: ({ role }) => (role === 'TA' ? 'TA' : 'Sinh viên'),
  },
  {
    id: 'studentNumber',
    label: 'MSSV',
    cell: ({ studentNumber }) =>
      studentNumber ? <code>{studentNumber}</code> : '—',
  },
  {
    id: 'password',
    label: 'Thao tác',
    cell: (user) => <ResetPasswordDialog user={user} />,
  },
];

export function UserManagementPage() {
  usePageTitle('Quản lý người dùng');
  const { resource, retry } = useResource<{ users: AdminUser[] }>(
    '/admin/users',
  );
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const query = search.trim().toLowerCase();
  const nameQuery = slugify(query);
  const users = resource.state === 'ready' ? resource.data.users : [];
  const rows = users.filter((user) => {
    if (user.role === 'admin' || (role !== 'all' && role !== user.role))
      return false;
    return (
      !query ||
      user.username.toLowerCase().includes(query) ||
      user.studentNumber?.toLowerCase().includes(query) ||
      (nameQuery !== '' && slugify(user.displayName).includes(nameQuery))
    );
  });
  return (
    <>
      <PageHeader
        title="Quản lý người dùng"
        action={<CreateTaDialog created={retry} />}
      />
      <div className="grid gap-3 sm:grid-cols-[minmax(0,24rem)_12rem]">
        <Field id="user-search" label="Tìm người dùng">
          {(attrs) => (
            <Input
              {...attrs}
              type="search"
              placeholder="Tên, tên đăng nhập hoặc MSSV"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
          )}
        </Field>
        <Field id="user-role" label="Vai trò">
          {(attrs) => (
            <Select
              {...attrs}
              value={role}
              onChange={(event) => setRole(event.currentTarget.value)}
            >
              <option value="all">Tất cả vai trò</option>
              <option value="TA">TA</option>
              <option value="student">Sinh viên</option>
            </Select>
          )}
        </Field>
      </div>
      <Table
        columns={columns}
        rows={rows}
        rowId={({ id }) => id}
        caption="Người dùng"
        loading={resource.state === 'loading'}
        problem={resource.state === 'error' ? resource.problem : undefined}
        empty={
          <EmptyState
            title={
              query || role !== 'all'
                ? 'Không tìm thấy người dùng phù hợp'
                : 'Chưa có tài khoản TA hoặc sinh viên'
            }
          />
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

function EditContactDialog({
  path,
  user,
  saved,
}: {
  path: string;
  user: AdminUserProfile;
  saved: () => void;
}) {
  const current = {
    email: user.email ?? '',
    studentNumber: user.studentNumber ?? '',
  };
  const [form, setForm] = useState(current);
  return (
    <FormDialog
      title="Sửa thông tin liên hệ"
      submitLabel="Lưu"
      success="Đã lưu thông tin tài khoản"
      getProblem={asProblem}
      onOpenChange={(open) => {
        if (open) setForm(current);
      }}
      onSubmit={async () => {
        const email = form.email.trim();
        const studentNumber = form.studentNumber.trim();
        const json = {
          ...(email !== current.email && { email: email || null }),
          ...(user.role === 'student' &&
            studentNumber !== current.studentNumber && {
              studentNumber: studentNumber || null,
            }),
        };
        if (!Object.keys(json).length) return;
        await request(path, { method: 'PATCH', json });
        saved();
      }}
      trigger={<Button>Sửa thông tin</Button>}
    >
      <Field id="profile-email" label="Email liên hệ" optional>
        {(attrs) => (
          <Input
            {...attrs}
            type="email"
            maxLength={254}
            value={form.email}
            onChange={(event) => {
              const email = event.currentTarget.value;
              setForm((previous) => ({ ...previous, email }));
            }}
          />
        )}
      </Field>
      {user.role === 'student' && (
        <Field id="profile-student-number" label="MSSV" optional>
          {(attrs) => (
            <Input
              {...attrs}
              maxLength={32}
              value={form.studentNumber}
              onChange={(event) => {
                const studentNumber = event.currentTarget.value;
                setForm((previous) => ({ ...previous, studentNumber }));
              }}
            />
          )}
        </Field>
      )}
    </FormDialog>
  );
}

export function UserProfilePage() {
  const { userId = '' } = useParams();
  const path = `/admin/users/${encodeURIComponent(userId)}`;
  const { resource, retry } = useResource<{
    user: AdminUserProfile;
    classes: { id: string; name: string }[];
  }>(path);
  const profile = resource.state === 'ready' ? resource.data : undefined;
  usePageTitle(profile?.user.displayName ?? 'Thông tin tài khoản');
  return (
    <>
      <PageHeader
        title={profile?.user.displayName ?? 'Thông tin tài khoản'}
        action={
          <Button asChild variant="outline">
            <Link to="/users">Quay lại</Link>
          </Button>
        }
      />
      {resource.state === 'loading' && <Loading label="Đang tải tài khoản" />}
      {resource.state === 'error' && (
        <>
          <ProblemAlert problem={resource.problem} />
          <div>
            <Button variant="outline" onClick={retry}>
              Thử lại
            </Button>
          </div>
        </>
      )}
      {profile && (
        <>
          <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
            <h2 className="text-lg font-semibold">Thông tin tài khoản</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-muted-foreground">Tên đăng nhập</dt>
                <dd>{profile.user.username}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Vai trò</dt>
                <dd>
                  {profile.user.role === 'TA'
                    ? 'TA'
                    : profile.user.role === 'student'
                      ? 'Sinh viên'
                      : 'Admin'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Email liên hệ</dt>
                <dd className="break-all">{profile.user.email ?? 'Chưa có'}</dd>
              </div>
              {profile.user.role === 'student' && (
                <div>
                  <dt className="text-sm text-muted-foreground">MSSV</dt>
                  <dd>{profile.user.studentNumber ?? 'Chưa có'}</dd>
                </div>
              )}
            </dl>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <EditContactDialog
                key={userId}
                path={path}
                user={profile.user}
                saved={retry}
              />
              {profile.user.role !== 'admin' && (
                <ResetPasswordDialog user={profile.user} />
              )}
            </div>
          </section>
          <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
            <h2 className="text-lg font-semibold">
              {profile.user.role === 'TA'
                ? 'Lớp phụ trách'
                : 'Lớp đang tham gia'}
            </h2>
            {profile.classes.length ? (
              <ul className="mt-3 space-y-2">
                {profile.classes.map(({ id, name }) => (
                  <li key={id}>
                    <Link
                      className="underline"
                      to={`/classes/${encodeURIComponent(id)}`}
                    >
                      {name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-muted-foreground">Chưa có lớp.</p>
            )}
          </section>
        </>
      )}
    </>
  );
}
