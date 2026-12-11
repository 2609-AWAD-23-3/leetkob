import { cva } from 'class-variance-authority';
import {
  Check,
  CircleAlert,
  CircleHelp,
  Clock,
  Flag,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { Phase } from '@/api';
import { formatNumber } from '@/lib/format';
import { labDisplayPhase } from '@/lib/lab-phase';
import { useMinuteClock } from '@/lib/minute-clock';
import { cn } from '@/lib/utils';

const styles = cva(
  'inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 text-xs leading-none font-medium [&_svg]:size-3.5',
  {
    variants: {
      tone: {
        neutral: 'border-border-strong bg-muted text-neutral-badge-foreground',
        primary: 'border-primary-border bg-primary-soft text-primary-text',
        success: 'border-success-border bg-success-soft text-success-text',
        danger: 'border-danger-border bg-danger-soft text-danger-text',
        warning: 'border-warning-border bg-warning-soft text-warning-text',
        info: 'border-info-border bg-info-soft text-info-text',
      },
      dashed: { true: 'border-dashed' },
    },
  },
);

export const badgeValues = {
  job: ['queued', 'judging', 'judged', 'failed'],
  verdict: ['AC', 'WA', 'TLE', 'MLE', 'RE', 'CE'],
  review: ['pass', 'violation', 'unsure'],
  appeal: ['pending', 'accepted', 'rejected'],
  counted: ['tentative', 'final'],
} as const;

type BadgeValue<K extends keyof typeof badgeValues> =
  (typeof badgeValues)[K][number];
type BadgeProps =
  | {
      [K in keyof typeof badgeValues]: { kind: K; value: BadgeValue<K> };
    }[keyof typeof badgeValues]
  | { kind: 'neutral' | 'outline'; value: string };

type BadgeStatus = BadgeValue<keyof typeof badgeValues>;
const tones = {
  queued: 'neutral',
  judging: 'info',
  judged: 'neutral',
  failed: 'danger',
  AC: 'success',
  WA: 'danger',
  TLE: 'warning',
  MLE: 'warning',
  RE: 'danger',
  CE: 'neutral',
  pass: 'success',
  violation: 'danger',
  unsure: 'warning',
  pending: 'warning',
  accepted: 'success',
  rejected: 'danger',
  tentative: 'neutral',
  final: 'neutral',
} as const satisfies Record<BadgeStatus, string>;

const marks: Readonly<
  Partial<Record<BadgeValue<keyof typeof badgeValues>, ReactNode>>
> = {
  queued: <Clock aria-hidden />,
  judging: <span className="live-dot" aria-hidden />,
  judged: <Check aria-hidden />,
  failed: <CircleAlert aria-hidden />,
  pass: <ShieldCheck aria-hidden />,
  violation: <Flag aria-hidden />,
  unsure: <CircleHelp aria-hidden />,
  pending: <Clock aria-hidden />,
  accepted: <Check aria-hidden />,
  rejected: <X aria-hidden />,
};

export const submissionStatusLabels: Readonly<
  Record<BadgeValue<'job'>, string>
> = {
  queued: 'queued · chờ chấm',
  judging: 'judging · đang chấm',
  judged: 'judged · đã chấm',
  failed: 'failed · lỗi chấm',
};

const labels: Readonly<
  Partial<Record<BadgeValue<keyof typeof badgeValues>, string>>
> = {
  ...submissionStatusLabels,
  pending: 'Chờ quyết định',
  accepted: 'Đã chấp nhận',
  rejected: 'Đã từ chối',
  tentative: 'Đang được tính',
  final: 'Được tính',
};

export function Badge(
  props: BadgeProps & {
    className?: string | undefined;
    label?: string | undefined;
  },
) {
  const { kind, value, className, label } = props;
  if (kind === 'neutral' || kind === 'outline')
    return (
      <span className={cn(styles({ tone: 'neutral' }), className)}>
        {value}
      </span>
    );
  const status = value as BadgeValue<keyof typeof badgeValues>;
  return (
    <span
      className={cn(
        styles({
          tone: tones[status],
          dashed:
            status === 'tentative' ||
            status === 'unsure' ||
            status === 'pending',
        }),
        className,
      )}
    >
      {marks[status]}
      {label ?? labels[status] ?? status}
    </span>
  );
}

export function DeductionBadge({ amount }: { amount: number }) {
  return (
    <span className="inline-flex h-6 items-center rounded-md border border-border-strong bg-muted px-2 text-xs font-semibold text-deduction tabular-nums">
      −{formatNumber(amount)}
    </span>
  );
}

export function StatusBadge({ status }: { status: BadgeValue<'job'> }) {
  return <Badge kind="job" value={status} />;
}

export type Verdict = BadgeValue<'verdict'>;
export type TestVerdict = { id: string; verdict: Verdict };

export function VerdictBadge({
  verdict,
  tests,
}: {
  verdict: Verdict;
  tests?: readonly TestVerdict[] | undefined;
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge kind="verdict" value={verdict} />
      {tests && tests.length > 0 && (
        <span
          role="group"
          aria-label="Kết quả từng test"
          className="inline-flex flex-wrap items-center gap-1"
        >
          {tests.map(({ id, verdict: result }) => (
            <span
              key={id}
              className={cn(
                styles({ tone: tones[result] }),
                'h-5 gap-1 rounded-sm px-1.5',
              )}
            >
              <span className="font-mono">{id}</span> {result}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

export function SubmissionResultBadge({
  status,
  verdict,
  tests,
}: {
  status: BadgeValue<'job'>;
  verdict?: Verdict | undefined;
  tests?: readonly TestVerdict[] | undefined;
}) {
  return status === 'judged' && verdict ? (
    <VerdictBadge verdict={verdict} tests={tests} />
  ) : (
    <StatusBadge status={status} />
  );
}

export function DecisionBadge({
  decision,
}: {
  decision?: 'pass' | 'violation' | null | undefined;
}) {
  const Icon =
    decision === 'pass' ? Check : decision === 'violation' ? X : CircleHelp;
  return (
    <span
      className={styles({
        tone:
          decision === 'pass'
            ? 'success'
            : decision === 'violation'
              ? 'danger'
              : 'warning',
        dashed: !decision,
      })}
    >
      <Icon aria-hidden />
      {decision ?? 'Chưa quyết định'}
    </span>
  );
}

export function ConstraintBadge({
  decision,
}: {
  decision: BadgeValue<'review'>;
}) {
  return <Badge kind="review" value={decision} />;
}

export function AppealBadge({ state }: { state: BadgeValue<'appeal'> }) {
  return <Badge kind="appeal" value={state} />;
}

const phases: Record<Phase, string> = {
  draft: 'Sắp mở',
  open: 'Đang mở',
  closed: 'Đã đóng',
};

export function PhaseBadge({
  phase,
  deadline,
}: {
  phase: Phase;
  deadline: string;
}) {
  const displayPhase = labDisplayPhase(phase, deadline, useMinuteClock());
  if (displayPhase === 'closed' || displayPhase === 'draft') {
    return <Badge kind="neutral" value={phases[displayPhase]} />;
  }

  const closingSoon = displayPhase === 'closing';
  return (
    <span className={styles({ tone: closingSoon ? 'warning' : 'primary' })}>
      {closingSoon ? 'Sắp hết hạn' : phases.open}
    </span>
  );
}
