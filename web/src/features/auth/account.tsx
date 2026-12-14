import { useState } from 'react';
import { asProblem, localProblem, readToken, request, saveToken } from '@/api';
import type { OwnProfile } from '@/api';
import { useSession } from '@/app/session';
import { FormDialog } from '@/components/form-dialog';
import { PageHeader, Panel, Stack } from '@/components/layout';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { Field, Input } from '@/ui/field';

export function AccountPage() {
  const { resource, retry } = useSession();
  usePageTitle('Tài khoản của tôi');
  if (resource.state !== 'ready') return null;
  const { user } = resource.data;
  return (
    <Stack>
      <PageHeader title="Tài khoản của tôi" />
      <Panel
        title="Thông tin cá nhân"
        side={<EditProfile user={user} saved={retry} />}
      >
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted-foreground">Tên hiển thị</dt>
            <dd className="wrap-anywhere">{user.displayName}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Tên đăng nhập</dt>
            <dd className="wrap-anywhere">{user.username}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Email liên hệ</dt>
            <dd className="wrap-anywhere">{user.email ?? 'Chưa có'}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Vai trò</dt>
            <dd>{user.role === 'TA' ? 'TA' : 'Sinh viên'}</dd>
          </div>
        </dl>
      </Panel>
      <Panel title="Bảo mật">
        <ChangePassword />
      </Panel>
    </Stack>
  );
}

function EditProfile({ user, saved }: { user: OwnProfile; saved: () => void }) {
  const [name, setName] = useState(user.displayName);
  const [email, setEmail] = useState(user.email ?? '');
  return (
    <FormDialog
      title="Sửa thông tin cá nhân"
      trigger={
        <Button variant="outline" size="sm">
          Sửa thông tin
        </Button>
      }
      submitLabel="Lưu thông tin"
      getProblem={asProblem}
      success="Đã lưu thông tin cá nhân"
      onOpenChange={(open) => {
        if (open) {
          setName(user.displayName);
          setEmail(user.email ?? '');
        }
      }}
      onSubmit={async () => {
        const displayName = name.trim();
        if (!displayName || [...displayName].length > 100)
          throw localProblem(
            'validation',
            'Nhập tên hiển thị từ 1 đến 100 ký tự.',
            400,
          );
        const contact = email.trim() || null;
        const changes = {
          ...(displayName !== user.displayName && { displayName }),
          ...(contact !== (user.email ?? null) && { email: contact }),
        };
        if (!Object.keys(changes).length)
          throw localProblem('validation', 'Chưa có thông tin thay đổi.', 400);
        await request('/auth/me', { method: 'PATCH', json: changes });
        saved();
      }}
    >
      <Field id="own-profile-name" label="Tên hiển thị">
        {(attrs) => (
          <Input
            {...attrs}
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
        )}
      </Field>
      <Field id="own-profile-email" label="Email liên hệ" optional>
        {(attrs) => (
          <Input
            {...attrs}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
          />
        )}
      </Field>
    </FormDialog>
  );
}

function ChangePassword() {
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirmation, setConfirmation] = useState('');
  return (
    <FormDialog
      title="Đổi mật khẩu"
      description="Sau khi đổi, bạn sẽ đăng xuất khỏi tất cả thiết bị."
      submitLabel="Lưu mật khẩu"
      trigger={<Button variant="outline">Đổi mật khẩu</Button>}
      getProblem={(error) => {
        const problem = asProblem(error);
        return problem.status === 403
          ? localProblem('validation', 'Mật khẩu hiện tại không đúng.', 400)
          : problem;
      }}
      onOpenChange={(open) => {
        if (!open) {
          setCurrent('');
          setNew('');
          setConfirmation('');
        }
      }}
      onSubmit={async () => {
        const length = [...newPassword].length;
        if (
          !currentPassword ||
          length < 15 ||
          length > 128 ||
          currentPassword === newPassword
        )
          throw localProblem(
            'validation',
            'Nhập mật khẩu hiện tại và mật khẩu mới khác, từ 15 đến 128 ký tự.',
            400,
          );
        if (newPassword !== confirmation)
          throw localProblem('validation', 'Mật khẩu xác nhận chưa khớp.', 400);
        const token = readToken();
        await request<void>('/auth/change-password', {
          method: 'POST',
          json: { currentPassword, newPassword },
        });
        if (token === readToken()) saveToken(null, 'password-changed');
      }}
    >
      <Field id="own-password-current" label="Mật khẩu hiện tại">
        {(attrs) => (
          <Input
            {...attrs}
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrent(event.currentTarget.value)}
          />
        )}
      </Field>
      <Field id="own-password-new" label="Mật khẩu mới">
        {(attrs) => (
          <Input
            {...attrs}
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNew(event.currentTarget.value)}
          />
        )}
      </Field>
      <Field id="own-password-confirm" label="Nhập lại mật khẩu mới">
        {(attrs) => (
          <Input
            {...attrs}
            type="password"
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.currentTarget.value)}
          />
        )}
      </Field>
    </FormDialog>
  );
}
