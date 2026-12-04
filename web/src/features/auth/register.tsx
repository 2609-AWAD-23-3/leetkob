import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { asProblem, request } from '@/api';
import type { Problem, User } from '@/api';
import { PageHeader, Panel } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { useToast } from '@/components/toast';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { Field, Form, Input } from '@/ui/field';
import { Stack } from '@/ui/layout';

const fields = [
  { name: 'displayName', label: 'Tên hiển thị', autoComplete: 'name' },
  { name: 'username', label: 'Tên đăng nhập', autoComplete: 'username' },
  { name: 'password', label: 'Mật khẩu', autoComplete: 'new-password' },
] as const;

export function RegisterPage({
  signedIn,
  version,
}: {
  signedIn: boolean;
  version: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const navigate = useNavigate();
  const toast = useToast();
  usePageTitle('Đăng ký');

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(event.currentTarget);
    const json = {
      displayName: String(values.get('displayName') ?? '').trim(),
      username: String(values.get('username') ?? '').trim(),
      password: String(values.get('password') ?? ''),
    };
    setPending(true);
    setProblem(undefined);
    try {
      await request<{ user: User }>('/auth/register', {
        method: 'POST',
        auth: false,
        json,
      });
      toast('Đã tạo tài khoản sinh viên');
      void navigate('/login', { replace: true });
    } catch (error) {
      setProblem(asProblem(error));
    } finally {
      setPending(false);
    }
  }

  if (signedIn) return <Navigate to="/" replace />;
  return (
    <main className="page-shell mx-auto max-w-2xl">
      <PageHeader
        title="Đăng ký"
        action={
          <Button type="submit" form="register-form" loading={pending}>
            {pending ? 'Đang đăng ký…' : 'Đăng ký'}
          </Button>
        }
      />
      <Panel title="Tài khoản sinh viên">
        <Form
          id="register-form"
          aria-label="Đăng ký"
          onSubmit={(event) => void register(event)}
        >
          <Stack>
            {problem && <ProblemAlert problem={problem} context="username" />}
            {fields.map(({ name, label, autoComplete }) => (
              <Field
                key={name}
                id={`register-${name}`}
                label={label}
                {...(name === 'password' && { hint: '15–128 ký tự.' })}
              >
                {(attrs) => (
                  <Input
                    {...attrs}
                    name={name}
                    autoComplete={autoComplete}
                    type={name === 'password' ? 'password' : 'text'}
                    disabled={pending}
                    required
                  />
                )}
              </Field>
            ))}
            <div>
              <Button asChild variant="outline">
                <Link to="/login">Về đăng nhập</Link>
              </Button>
            </div>
          </Stack>
        </Form>
      </Panel>
      <footer className="py-4">{version}</footer>
    </main>
  );
}
