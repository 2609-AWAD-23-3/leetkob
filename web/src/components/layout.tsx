import { useId } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/ui/button';
import { cn } from '@/lib/utils';
import { EmptyBackground } from './backgrounds';
export { Cluster, Split, Stack } from '@/ui/layout';
import { Stack } from '@/ui/layout';

export function PageColumns({
  children,
  aside,
  asideLabel,
}: {
  children: ReactNode;
  aside: ReactNode;
  asideLabel?: string;
}) {
  return (
    <div className="page-columns">
      <Stack gap={6}>{children}</Stack>
      <aside aria-label={asideLabel} className="min-w-0">
        <Stack gap={6}>{aside}</Stack>
      </aside>
    </div>
  );
}

export function Panel({
  title,
  children,
  side,
  footer,
  flush,
}: {
  title: ReactNode;
  children: ReactNode;
  side?: ReactNode;
  footer?: ReactNode;
  flush?: boolean;
}) {
  return (
    <section className="surface min-w-0 overflow-hidden">
      <header className="flex h-12 items-center justify-between gap-3 border-b px-5">
        <h2 className="text-panel-title font-semibold tracking-tight">
          {title}
        </h2>
        {side}
      </header>
      <div className={flush ? undefined : 'p-5'}>{children}</div>
      {footer && (
        <footer className="border-t px-5 py-2.5 text-xs text-muted-foreground">
          {footer}
        </footer>
      )}
    </section>
  );
}

export function Heading({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <h1
      className={cn(
        'text-[length:var(--title-size)] leading-tight font-semibold tracking-[var(--title-tracking)] wrap-anywhere',
        className,
      )}
    >
      {children}
    </h1>
  );
}

export function PageHeader({
  title,
  meta,
  action,
  reserveMeta,
}: {
  title: string;
  meta?: ReactNode;
  action?: ReactNode;
  reserveMeta?: boolean;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 sm:gap-6">
      <div className="min-w-0">
        <Heading>{title}</Heading>
        {(meta || reserveMeta) && (
          <div className="mt-2 flex min-h-6 flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {meta}
          </div>
        )}
      </div>
      {action && <div className="flex shrink-0">{action}</div>}
    </header>
  );
}

export function UnavailableAction({
  children,
  reason = 'Tính năng chưa khả dụng.',
  ...props
}: Pick<ComponentProps<typeof Button>, 'className' | 'icon' | 'size'> & {
  reason?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button {...props} aria-disabled aria-describedby={id}>
        {children}
      </Button>
      <span id={id} className="text-xs text-muted-foreground">
        {reason}
      </span>
    </div>
  );
}

export function Meta({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span>{label}</span>
      <span className="font-medium text-foreground">{children}</span>
    </span>
  );
}

export function Reading({ children }: { children: ReactNode }) {
  return <p className="reading">{children}</p>;
}

export function EmptyState({
  title,
  children,
  action,
  compact,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'relative flex flex-col items-center justify-center gap-1 overflow-hidden px-6 text-center',
        compact ? 'min-h-32 py-4' : 'min-h-44 py-8',
      )}
    >
      <EmptyBackground />
      <p className="relative text-sm font-medium">{title}</p>
      {children && (
        <p className="relative max-w-[52ch] text-xs text-muted-foreground">
          {children}
        </p>
      )}
      {action && <div className="relative mt-2">{action}</div>}
    </div>
  );
}
