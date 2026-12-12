import { cva } from 'class-variance-authority';
import {
  Check,
  CircleAlert,
  CircleDot,
  CircleHelp,
  Clock,
  Flag,
  Hourglass,
  Lock,
  PencilLine,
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
  'badge inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-transparent px-2 text-xs leading-none font-semibold [&_svg]:size-3.5',
  {
    variants: {
      tone: {
        neutral: 'bg-phase-closed text-phase-closed-foreground',
        primary: 'bg-primary-soft text-primary-text',
        success: 'bg-success-soft text-success-text',
        danger: 'bg-danger-soft text-danger-text',
        warning: 'bg-warning-soft text-warning-text',
        info: 'bg-info-soft text-info-text',
        open: 'bg-phase-open text-phase-open-foreground',
        closing: 'bg-phase-closing text-phase-closing-foreground',
        closed: 'bg-phase-closed text-phase-closed-foreground',
        draft: 'bg-phase-draft text-phase-draft-foreground',
      },
      dashed: { true: 'border-dashed' },
    },
    compoundVariants: [
      { dashed: true, tone: 'neutral', class: 'border-border-strong' },
      { dashed: true, tone: 'success', class: 'border-success-border' },
      { dashed: true, tone: 'danger', class: 'border-danger-border' },
      { dashed: true, tone: 'warning', class: 'border-warning-border' },
      { dashed: true, tone: 'info', class: 'border-info-border' },
    ],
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
          dashed: status === 'unsure',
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
    <span className="badge inline-flex h-6 items-center rounded-md border border-transparent bg-danger-soft px-2 text-xs font-semibold text-deduction tabular-nums">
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

const phases = {
  draft: { label: 'Sắp mở', icon: PencilLine },
  open: { label: 'Đang mở', icon: CircleDot },
  closing: { label: 'Sắp hết hạn', icon: Hourglass },
  closed: { label: 'Đã đóng', icon: Lock },
} as const;

export function PhaseBadge({
  phase,
  deadline,
  className,
}: {
  phase: Phase;
  deadline: string;
  className?: string;
}) {
  const displayPhase = labDisplayPhase(phase, deadline, useMinuteClock());
  const { label, icon: Icon } = phases[displayPhase];
  return (
    <span
      data-phase={displayPhase}
      className={cn(styles({ tone: displayPhase }), className)}
    >
      <Icon aria-hidden />
      {label}
    </span>
  );
}
