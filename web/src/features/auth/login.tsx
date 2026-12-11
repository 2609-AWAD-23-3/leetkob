import { Lock, User } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useLocation, Navigate } from 'react-router-dom';
import { asProblem, request, saveToken } from '@/api';
import type { Login } from '@/api';
import { useToast } from '@/components/toast';
import { usePageTitle } from '@/lib/page-title';
import { useFieldErrors } from '@/ui/field';
import { AuthField, AuthLayout } from './auth-layout';

function returnPath(value: unknown): string {
  return typeof value === 'string' &&
    /^\/(?![/\\])/.test(value) &&
    !/^\/login(?:[/?#]|$)/.test(value)
    ? value
    : '/';
}

type LoginField = 'username' | 'password';

export function LoginPage({
  signedIn,
  version,
}: {
  signedIn: boolean;
  version: ReactNode;
}) {
  const location = useLocation();
  const from = returnPath((location.state as { from?: unknown } | null)?.from);
  const [pending, setPending] = useState(false);
  const { form, errors, setErrors, clearError } = useFieldErrors<LoginField>();
  const toast = useToast();
  usePageTitle('Đăng nhập');

  if (signedIn) return <Navigate to={from} replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const username = String(data.get('username') ?? '').trim();
    const password = String(data.get('password') ?? '');
    const invalid: Partial<Record<LoginField, string>> = {};
    if (!username) invalid.username = 'Nhập tên đăng nhập.';
    if (!password) invalid.password = 'Nhập mật khẩu.';
    setErrors(invalid);
    if (Object.keys(invalid).length) return;

    setPending(true);
    try {
      const result = await request<Login>('/auth/login', {
        method: 'POST',
        auth: false,
        json: { username, password },
      });
      saveToken(result.accessToken);
    } catch (error) {
      toast(asProblem(error), 'login');
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      title="Đăng nhập"
      alternate={{ to: '/register', label: 'Đăng ký sinh viên' }}
      version={version}
      form={form}
      onSubmit={(event) => void submit(event)}
      pending={pending}
      pendingLabel="Đang đăng nhập…"
    >
      <AuthField
        id="username"
        label="Tên đăng nhập"
        icon={User}
        name="username"
        autoComplete="username"
        autoCapitalize="off"
        error={errors.username}
        onChange={() => clearError('username')}
      />
      <AuthField
        id="password"
        label="Mật khẩu"
        icon={Lock}
        name="password"
        type="password"
        autoComplete="current-password"
        error={errors.password}
        onChange={() => clearError('password')}
      />
    </AuthLayout>
  );
}
