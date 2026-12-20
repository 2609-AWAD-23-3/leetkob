import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

type BoxProps = ComponentProps<'div'>;
const stackGap = {
  1: 'gap-1',
  2: 'gap-2',
  3: 'gap-3',
  4: 'gap-4',
  6: 'gap-6',
  8: 'gap-8',
} as const;

export function Stack({
  gap = 4,
  className,
  ...props
}: BoxProps & { gap?: keyof typeof stackGap }) {
  return (
    <div
      {...props}
      className={cn('flex min-w-0 flex-col', stackGap[gap], className)}
    />
  );
}

export function Cluster({ className, ...props }: BoxProps) {
  return (
    <div
      {...props}
      className={cn('flex min-w-0 flex-wrap items-center gap-2', className)}
    />
  );
}

export function Split({ className, ...props }: BoxProps) {
  return (
    <div
      {...props}
      className={cn(
        'flex min-w-0 items-center justify-between gap-3',
        className,
      )}
    />
  );
}
