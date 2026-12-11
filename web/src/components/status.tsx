import { Check, Copy, LoaderCircle } from 'lucide-react';
import { Tooltip as RadixTooltip } from 'radix-ui';
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import type { Phase } from '@/api';
import { Button } from '@/ui/button';
import { formatDeadlineHint, formatTimestamp } from '@/lib/format';
import { useMinuteClock } from '@/lib/minute-clock';
import { cn } from '@/lib/utils';
import { submissionStatusLabels } from './badges';
export { EmptyState } from './layout';

export function Loading({ label }: { label: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 180);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="relative min-h-10">
      <div role="group" aria-label={label} aria-busy="true" />
      {visible && (
        <p
          role="status"
          className="absolute inset-x-0 top-0 flex min-h-10 items-center gap-2 text-sm text-muted-foreground"
        >
          <LoaderCircle className="icon button-spinner" aria-hidden />
          {label}…
        </p>
      )}
    </div>
  );
}

export function LiveStatus(
  props:
    | { state: 'connected' }
    | { state: 'reconnecting'; seconds: number }
    | { state: 'offline'; onRetry: () => void },
) {
  if (props.state === 'offline') {
    return (
      <span className="inline-flex items-center gap-2 text-sm">
        <span role="status" className="text-destructive-text">
          Mất kết nối
        </span>
        <span aria-hidden>·</span>
        <Button variant="ghost" size="sm" onClick={props.onRetry}>
          Thử lại
        </Button>
      </span>
    );
  }
  return props.state === 'connected' ? (
    <span
      role="status"
      className="inline-flex items-center gap-2 text-sm font-medium text-success-text"
    >
      <span aria-hidden className="live-dot" />
      Trực tiếp
    </span>
  ) : (
    <span
      role="status"
      className="inline-flex items-center gap-2 text-sm font-medium text-warning-text"
    >
      <span aria-hidden className="live-ring" />
      Đang kết nối lại ({props.seconds} s)
    </span>
  );
}

/** “hôm nay”, “hôm qua” là chữ, không phải số: để font chữ thường, chỉ giữ số ở font mono. */
function relativeWord(formatted: string) {
  const match = /^(\D+?) (\d.*)$/.exec(formatted);
  if (!match) return formatted;
  return (
    <>
      <span className="font-sans">{match[1]}</span> {match[2]}
    </>
  );
}

export function Timestamp({
  iso,
  precision,
  recentFrom,
}: {
  iso: string;
  precision?: 'minute' | 'second';
  recentFrom?: number;
}) {
  const formatted = formatTimestamp(iso, precision, recentFrom);
  if (!formatted) return <span aria-label="Không rõ thời gian">—</span>;
  const absolute =
    recentFrom === undefined ? undefined : formatTimestamp(iso, precision);
  return (
    <time
      dateTime={iso}
      title={
        absolute && absolute !== formatted ? absolute + ' GMT+7' : undefined
      }
      className="whitespace-nowrap tabular-nums"
    >
      {relativeWord(formatted)}{' '}
      <span className="text-xs text-muted-foreground">GMT+7</span>
    </time>
  );
}

export function DeadlineHint({
  deadline,
  phase,
}: {
  deadline: string;
  phase: Phase;
}) {
  const now = useMinuteClock();
  const hint = phase === 'draft' ? null : formatDeadlineHint(deadline, now);
  return (
    <span
      data-slot="deadline-hint"
      className="inline-flex flex-col items-start gap-0.5 py-1 align-middle"
    >
      <Timestamp iso={deadline} precision="minute" />
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </span>
  );
}

export function Tooltip({
  children,
  text,
  side,
}: {
  children: ReactElement;
  text: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
}) {
  return (
    <RadixTooltip.Provider>
      <RadixTooltip.Root>
        <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            sideOffset={6}
            side={side}
            className="z-60 max-w-[320px] rounded-md bg-foreground px-2.5 py-1.5 text-sm wrap-anywhere text-background shadow-sm"
          >
            {text}
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  );
}

export function IdChip({
  id,
  label = 'submission ID',
  compact,
}: {
  id: string;
  label?: string | undefined;
  compact?: boolean;
}) {
  const [status, setStatus] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(id);
      setStatus('Đã sao chép');
    } catch {
      setStatus('Không sao chép được');
    }
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5',
        compact ? 'text-xs' : 'text-sm',
      )}
    >
      <span aria-hidden className="font-mono tabular-nums">
        {id.slice(0, 8)}
      </span>
      <span className="sr-only">{id}</span>
      <Tooltip text={id}>
        <Button
          variant="ghost"
          size="icon"
          className={compact ? 'size-7' : 'size-8'}
          aria-label={`Sao chép ${label} ${id}`}
          onClick={() => void copy()}
        >
          {status === 'Đã sao chép' ? (
            <Check className="icon" aria-hidden />
          ) : (
            <Copy className="icon" aria-hidden />
          )}
        </Button>
      </Tooltip>
      <span
        role="status"
        className={
          status === 'Không sao chép được' ? 'text-destructive-text' : 'sr-only'
        }
      >
        {status}
      </span>
    </span>
  );
}

const steps = ['queued', 'judging', 'judged'] as const;
export function Steps({ current }: { current: (typeof steps)[number] }) {
  const active = steps.indexOf(current);
  return (
    <ol
      className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
      aria-label="Tiến trình chấm"
    >
      {steps.map((step, index) => (
        <li
          key={step}
          aria-current={current === step ? 'step' : undefined}
          className={cn(
            'inline-flex items-center gap-1.5',
            current === step && 'font-semibold',
            current === step &&
              (step === 'judging'
                ? 'text-judging-foreground'
                : 'text-foreground'),
          )}
        >
          {index > 0 && (
            <span
              className="mr-0.5 inline-block h-px w-4 bg-border-strong"
              aria-hidden
            />
          )}
          {index < active && <Check aria-hidden className="size-3.5" />}
          {submissionStatusLabels[step]}
        </li>
      ))}
    </ol>
  );
}
