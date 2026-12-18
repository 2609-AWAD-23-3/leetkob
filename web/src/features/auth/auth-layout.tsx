import { ArrowRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef } from 'react';
import type { ComponentProps, FormEventHandler, ReactNode, Ref } from 'react';
import { Link } from 'react-router-dom';
import { HeroBackground } from '@/components/backgrounds';
import { BrandMark, BrandWord } from '@/components/brand';
import { useReducedMotion } from '@/lib/motion-preference';
import { Button } from '@/ui/button';
import { Field, Form, Input } from '@/ui/field';

const ShineBorder = lazy(() =>
  import('@/ui/shine-border').then(({ ShineBorder }) => ({
    default: ShineBorder,
  })),
);

export function AuthLayout({
  title,
  description,
  alternate,
  version,
  form,
  onSubmit,
  pending,
  pendingLabel,
  children,
}: {
  title: string;
  description?: string;
  alternate: { to: string; label: string };
  version: ReactNode;
  form: Ref<HTMLFormElement>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  pending: boolean;
  pendingLabel: string;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);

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
        // Auth forms stay usable if the motion chunk cannot load.
      });
    return () => {
      active = false;
      cancel?.();
    };
  }, [reduced]);

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden px-6 py-8">
      <HeroBackground />
      <div ref={panel} className="relative w-full max-w-[400px]">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <BrandMark className="size-11" />
          <div>
            <h1 className="text-login-title leading-tight font-semibold tracking-tight">
              {title}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {description ?? (
                <>
                  vào <BrandWord className="text-sm text-foreground" /> để nộp
                  và chấm lab C++
                </>
              )}
            </p>
          </div>
        </div>
        <Form
          ref={form}
          onSubmit={onSubmit}
          noValidate
          aria-label={title}
          className="surface relative flex flex-col gap-4 bg-card/80 p-6 backdrop-blur-xl [&_label]:leading-none [&_label]:font-medium"
        >
          {children}
          <div className="pt-1">
            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={pending}
            >
              {pending ? pendingLabel : title}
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
            <Link to={alternate.to}>{alternate.label}</Link>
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

export function AuthField({
  id,
  label,
  icon: Icon,
  error,
  hint,
  ...input
}: ComponentProps<'input'> & {
  id: string;
  label: string;
  icon: LucideIcon;
  error?: string | undefined;
  hint?: string;
}) {
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      {(attrs) => (
        <div className="relative">
          <Icon
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-muted-foreground"
          />
          <Input
            {...input}
            {...attrs}
            required
            className="h-10 rounded-lg pl-9"
          />
        </div>
      )}
    </Field>
  );
}
