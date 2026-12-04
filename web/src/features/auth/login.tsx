import { ArrowRight, Lock, User } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Link, useLocation, Navigate } from 'react-router-dom';
import {
  asProblem,
  localProblem,
  request,
  saveToken,
  sessionExpired,
} from '@/api';
import type { Login, Problem } from '@/api';
import { BrandMark, BrandWord } from '@/components/brand';
import { HeroBackground } from '@/components/backgrounds';
import { Button } from '@/ui/button';
import { Field, focusFirstInvalid, Form, Input } from '@/ui/field';
import { ProblemAlert } from '@/components/problem-alert';
import { useReducedMotion } from '@/lib/motion-preference';
import { usePageTitle } from '@/lib/page-title';

const ShineBorder = lazy(() =>
  import('@/ui/shine-border').then(({ ShineBorder }) => ({
    default: ShineBorder,
  })),
);

function returnPath(value: unknown): string {
  return typeof value === 'string' &&
    /^\/(?![/\\])/.test(value) &&
    !/^\/login(?:[/?#]|$)/.test(value)
    ? value
    : '/';
}

type LoginField = 'username' | 'password';
const fieldCopy = {
  username:
    'Tên đăng nhập dùng 3–32 ký tự a-z, 0-9, dấu chấm, gạch dưới hoặc gạch ngang.',
  password: 'Mật khẩu dùng 15–128 ký tự.',
};

export function LoginPage({
  signedIn,
  version,
}: {
  signedIn: boolean;
  version: ReactNode;
}) {
  const reduced = useReducedMotion();
  const location = useLocation();
  const from = returnPath((location.state as { from?: unknown } | null)?.from);
  const [problem, setProblem] = useState<Problem>();
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<LoginField, string>>
  >({});
  const [pending, setPending] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  usePageTitle('Đăng nhập');

  useEffect(() => {
    const element = panel.current;
    if (!element || reduced) return;
    let active = true;
    let cancel: (() => void) | undefined;
    void import('./login-motion')
      .then(({ animateLogin }) => {
        if (active) cancel = animateLogin(element);
      })
      .catch(() => {
        // The sign-in form remains usable without its entrance animation.
      });
    return () => {
      active = false;
      cancel?.();
    };
  }, [reduced, signedIn]);

  useLayoutEffect(() => {
    if (form.current && Object.keys(fieldErrors).length)
      focusFirstInvalid(form.current);
  }, [fieldErrors]);

  if (signedIn) return <Navigate to={from} replace />;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setProblem(undefined);
    const data = new FormData(event.currentTarget);
    const username = String(data.get('username') ?? '').trim();
    const password = String(data.get('password') ?? '');
    const errors: Partial<Record<LoginField, string>> = {};
    if (!username) errors.username = 'Nhập tên đăng nhập.';
    if (!password) errors.password = 'Nhập mật khẩu.';
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setPending(true);
    try {
      const result = await request<Login>('/auth/login', {
        method: 'POST',
        auth: false,
        json: { username, password },
      });
      saveToken(result.accessToken);
    } catch (error) {
      const failure = asProblem(error);
      setProblem(failure);
      const invalid: Partial<Record<LoginField, string>> = {};
      for (const { pointer, parameter } of failure.errors) {
        const field = parameter ?? pointer?.split('/').at(-1);
        if (field === 'username' || field === 'password')
          invalid[field] = fieldCopy[field];
      }
      setFieldErrors(invalid);
    } finally {
      setPending(false);
    }
  }

  function clear(field: LoginField) {
    if (fieldErrors[field])
      setFieldErrors((previous) => {
        const next = { ...previous };
        delete next[field];
        return next;
      });
  }

  const expired = sessionExpired() && !problem;
  const alert =
    problem ??
    (expired
      ? localProblem('unauthenticated', 'Phiên đăng nhập đã hết', 401)
      : undefined);
  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden px-6 py-8">
      <HeroBackground />
      <div ref={panel} className="relative w-full max-w-[400px]">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <BrandMark className="size-11" />
          <div>
            <h1 className="text-login-title leading-tight font-semibold tracking-tight">
              Đăng nhập
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              vào <BrandWord className="text-sm text-foreground" /> để nộp và
              chấm lab C++
            </p>
          </div>
        </div>
        <Form
          ref={form}
          onSubmit={(event) => void submit(event)}
          noValidate
          aria-label="Đăng nhập"
          className="surface relative flex flex-col gap-4 bg-card/80 p-6 backdrop-blur-xl [&_label]:leading-none [&_label]:font-medium"
        >
          {alert && (
            <ProblemAlert
              problem={alert}
              {...(!expired && { context: 'login' })}
            />
          )}
          <Field
            id="username"
            label="Tên đăng nhập"
            error={fieldErrors.username}
          >
            {(attrs) => (
              <div className="relative">
                <User
                  aria-hidden
                  className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
                />
                <Input
                  {...attrs}
                  name="username"
                  autoComplete="username"
                  autoCapitalize="off"
                  required
                  className="h-10 rounded-lg pl-9 dark:bg-input/30"
                  onChange={() => clear('username')}
                />
              </div>
            )}
          </Field>
          <Field id="password" label="Mật khẩu" error={fieldErrors.password}>
            {(attrs) => (
              <div className="relative">
                <Lock
                  aria-hidden
                  className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
                />
                <Input
                  {...attrs}
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  className="h-10 rounded-lg pl-9 dark:bg-input/30"
                  onChange={() => clear('password')}
                />
              </div>
            )}
          </Field>
          <div className="pt-1">
            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={pending}
            >
              {pending ? 'Đang đăng nhập…' : 'Đăng nhập'}
              {!pending && <ArrowRight aria-hidden className="icon" />}
            </Button>
          </div>
          {!reduced && (
            <Suspense fallback={null}>
              <ShineBorder
                aria-hidden
                shineColor={[
                  'var(--shine-warm)',
                  'var(--brand-gold)',
                  'var(--shine-cool)',
                ]}
                borderWidth={1.5}
                duration={12}
              />
            </Suspense>
          )}
        </Form>
        <div className="mt-3 text-center">
          <Button asChild variant="ghost" size="sm">
            <Link to="/register">Đăng ký sinh viên</Link>
          </Button>
        </div>
        <footer className="mt-5 flex flex-wrap items-center justify-center gap-x-1.5 text-center text-xs text-muted-foreground sm:relative sm:left-1/2 sm:w-max sm:-translate-x-1/2 sm:flex-nowrap sm:whitespace-nowrap">
          <span>Mỗi tài khoản một cửa sổ trình duyệt.</span>
          <span aria-hidden>·</span>
          {version}
        </footer>
      </div>
    </main>
  );
}
