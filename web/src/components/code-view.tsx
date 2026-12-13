import { Fragment, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function CodeView({
  source,
  header,
  start = 1,
  evidence = [],
  selected = [],
  selectable,
  onToggleLine,
  notes,
  skipBefore,
  scrollToEvidence,
}: {
  source: string;
  header?: ReactNode;
  start?: number | undefined;
  evidence?: readonly number[] | undefined;
  selected?: readonly number[] | undefined;
  selectable?: boolean | undefined;
  onToggleLine?: ((line: number) => void) | undefined;
  notes?: Readonly<Record<number, ReactNode>> | undefined;
  skipBefore?: string | undefined;
  scrollToEvidence?: boolean | undefined;
}) {
  const cited = new Set(evidence);
  const picked = new Set(selected);
  const viewport = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!scrollToEvidence) return;
    viewport.current
      ?.querySelector('[data-evidence="true"]')
      ?.scrollIntoView({ block: 'center', inline: 'nearest' });
  }, [evidence, scrollToEvidence, source, start]);

  const code = (
    <div
      ref={viewport}
      role="region"
      aria-label="Mã nguồn"
      tabIndex={0}
      className={cn(
        'code-text font-mono text-code leading-(--leading-code)',
        header
          ? 'min-h-0 overflow-auto overscroll-contain [scrollbar-gutter:stable] focus-visible:outline-hidden'
          : 'input-surface min-w-0 max-w-full overflow-x-auto overscroll-x-contain rounded-lg',
      )}
    >
      <div className="w-max min-w-full">
        {skipBefore && (
          <p className="bg-muted py-0.5 pl-14 font-sans text-xs text-muted-foreground">
            {skipBefore}
          </p>
        )}
        {source.split(/\r?\n/).map((text, index) => {
          const line = start + index;
          const isEvidence = cited.has(line);
          const isSelected = picked.has(line);
          const gutter = cn(
            'pr-3 text-right text-muted-foreground tabular-nums select-none',
            isEvidence ? 'bg-card' : 'bg-muted',
            (isEvidence || isSelected) && 'font-bold text-foreground',
            isSelected && 'text-(--primary-text)',
          );
          return (
            <Fragment key={line}>
              <div
                data-evidence={isEvidence || undefined}
                data-selected={isSelected || undefined}
                className="grid min-h-[22px] grid-cols-[4px_52px_minmax(0,1fr)]"
              >
                <span
                  aria-hidden
                  className={cn(
                    isEvidence
                      ? 'bg-evidence-marker'
                      : isSelected && 'bg-selected-border',
                  )}
                />
                {selectable ? (
                  <button
                    type="button"
                    className={cn(gutter, 'cursor-pointer hover:underline')}
                    aria-label={`Chọn dòng ${line} làm bằng chứng`}
                    aria-pressed={isSelected}
                    onClick={() => onToggleLine?.(line)}
                  >
                    {line}
                  </button>
                ) : (
                  <span className={gutter}>{line}</span>
                )}
                <code
                  className={cn(
                    'px-4 whitespace-pre',
                    isSelected
                      ? 'bg-line-selected shadow-[inset_0_-1px_var(--selected-border)]'
                      : isEvidence && 'bg-evidence',
                  )}
                >
                  {text}
                </code>
              </div>
              {notes?.[line] != null && (
                <div className="border-y border-t-evidence-marker border-b-border px-4 py-2 pl-18 font-sans leading-normal whitespace-pre-wrap">
                  {notes[line]}
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );

  if (!header) return code;
  return (
    <div className="input-surface flex min-h-0 min-w-0 max-w-full flex-col overflow-hidden rounded-lg">
      <div className="shrink-0 border-b border-border-strong bg-surface-raised px-3 py-2">
        {header}
      </div>
      {code}
    </div>
  );
}
