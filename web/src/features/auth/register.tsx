import { Lock, ShieldCheck, User, UserRound } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { asProblem, request } from '@/api';
import type { User as Account } from '@/api';
import { useToast } from '@/components/toast';
import { usePageTitle } from '@/lib/page-title';
import { useFieldErrors } from '@/ui/field';
import { AuthField, AuthLayout } from './auth-layout';

const fields = [
  {
    name: 'displayName',
    label: 'Tên hiển thị',
    autoComplete: 'name',
    icon: UserRound,
    type: 'text',
  },
  {
    name: 'username',
    label: 'Tên đăng nhập',
    autoComplete: 'username',
    icon: User,
    type: 'text',
  },
  {
    name: 'password',
    label: 'Mật khẩu',
    autoComplete: 'new-password',
    icon: Lock,
    type: 'password',
    hint: '15–128 ký tự.',
  },
  {
    name: 'confirmation',
    label: 'Nhập lại mật khẩu',
    autoComplete: 'new-password',
    icon: ShieldCheck,
    type: 'password',
  },
] as const;

type RegisterField = (typeof fields)[number]['name'];

export function RegisterPage({
  signedIn,
  version,
}: {
  signedIn: boolean;
  version: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const { form, errors, setErrors, clearError } =
    useFieldErrors<RegisterField>();
  const navigate = useNavigate();
  const toast = useToast();
  usePageTitle('Đăng ký');

  if (signedIn) return <Navigate to="/" replace />;

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(event.currentTarget);
    const displayName = String(values.get('displayName') ?? '').trim();
    const username = String(values.get('username') ?? '').trim();
    const password = String(values.get('password') ?? '');
    const confirmation = String(values.get('confirmation') ?? '');
    const invalid: Partial<Record<RegisterField, string>> = {};
    if (!displayName) invalid.displayName = 'Nhập tên hiển thị.';
    if (!username) invalid.username = 'Nhập tên đăng nhập.';
    const passwordLength = [...password].length;
    if (!password) invalid.password = 'Nhập mật khẩu.';
    else if (passwordLength < 15 || passwordLength > 128)
      invalid.password = 'Mật khẩu dùng 15–128 ký tự.';
    if (!confirmation) invalid.confirmation = 'Nhập lại mật khẩu.';
    else if (password !== confirmation)
      invalid.confirmation = 'Mật khẩu nhập lại không khớp.';
    setErrors(invalid);
    if (Object.keys(invalid).length) return;

    setPending(true);
    try {
      await request<{ user: Account }>('/auth/register', {
        method: 'POST',
        auth: false,
        json: { displayName, username, password },
      });
      toast('Đã tạo tài khoản sinh viên');
      void navigate('/login', { replace: true });
    } catch (error) {
      toast(asProblem(error), 'username');
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      title="Đăng ký"
      description="Tạo tài khoản sinh viên"
      alternate={{ to: '/login', label: 'Đã có tài khoản? Đăng nhập' }}
      version={version}
      form={form}
      onSubmit={(event) => void register(event)}
      pending={pending}
      pendingLabel="Đang đăng ký…"
    >
      {fields.map(({ name, ...field }) => (
        <AuthField
          {...field}
          key={name}
          id={'register-' + name}
          name={name}
          autoCapitalize={name === 'username' ? 'off' : undefined}
          disabled={pending}
          error={errors[name]}
          onChange={() => {
            clearError(name);
            if (name === 'password') clearError('confirmation');
          }}
        />
      ))}
    </AuthLayout>
  );
}
