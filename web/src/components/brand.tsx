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
      {/* <✓>: code submitted and judged. Same glyph as docs/brand and the favicon. */}
      <svg
        viewBox="0 0 16 16"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        className="size-[62%] stroke-(--brand-ink)"
      >
        <path d="M4.6 4.6 1.9 8l2.7 3.4" />
        <path d="M11.4 4.6 14.1 8l-2.7 3.4" />
        <path d="m5.9 8.2 1.6 1.6 2.9-3.4" />
      </svg>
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
