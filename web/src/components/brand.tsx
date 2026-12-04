import { cn } from '@/lib/utils';

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'brand-mark relative grid size-8 shrink-0 place-items-center rounded-full',
        className,
      )}
    >
      <span className="flex w-4 flex-col gap-[3px]">
        <span className="h-[3px] w-full rounded-full bg-(--brand-ink)" />
        <span className="h-[3px] w-3/4 rounded-full bg-(--brand-ink) opacity-80" />
        <span className="h-[3px] w-1/2 rounded-full bg-(--brand-ink) opacity-60" />
      </span>
    </span>
  );
}

export function BrandWord({ className }: { className?: string }) {
  return (
    <span
      className={cn('text-panel-title font-semibold tracking-tight', className)}
    >
      LeeTKOB
    </span>
  );
}
