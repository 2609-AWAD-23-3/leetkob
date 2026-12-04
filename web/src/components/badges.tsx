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
import { cn } from '@/lib/utils';

const styles = cva(
  'tone inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 text-xs leading-none font-medium [&_svg]:size-3.5',
  {
    variants: {
      tone: {
        queued: '[--tone:var(--status-queued)]',
        judging: '[--tone:var(--status-judging)]',
        judged: '[--tone:var(--status-judged)]',
        failed: '[--tone:var(--status-failed)]',
        AC: '[--tone:var(--status-ac)]',
        WA: '[--tone:var(--status-wa)]',
        TLE: '[--tone:var(--status-tle)]',
        MLE: '[--tone:var(--status-mle)]',
        RE: '[--tone:var(--status-re)]',
        CE: '[--tone:var(--status-ce)]',
        pass: '[--tone:var(--constraint-pass)]',
        violation: '[--tone:var(--constraint-violation)]',
        unsure: 'border-dashed [--tone:var(--constraint-unsure)]',
        pending: 'border-dashed [--tone:var(--appeal-pending)]',
        accepted: '[--tone:var(--appeal-accepted)]',
        rejected: '[--tone:var(--appeal-rejected)]',
        neutral: '[--tone:var(--status-neutral)]',
        outline: '[--tone:var(--status-neutral)]',
        tentative: 'border-dashed [--tone:var(--primary-text)]',
        final: '[--tone:var(--primary-text)]',
      },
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

const labels: Readonly<
  Partial<Record<BadgeValue<keyof typeof badgeValues>, string>>
> = {
  pending: 'Chờ quyết định',
  accepted: 'Đã chấp nhận',
  rejected: 'Đã từ chối',
  tentative: 'Đang được tính',
  final: 'Được tính',
};

export function Badge(
  props: BadgeProps & { className?: string; label?: string },
) {
  const { kind, value, className, label } = props;
  if (kind === 'neutral' || kind === 'outline')
    return (
      <span className={cn(styles({ tone: kind }), className)}>{value}</span>
    );
  const status = value as BadgeValue<keyof typeof badgeValues>;
  return (
    <span className={cn(styles({ tone: status }), className)}>
      {marks[status]}
      {label ?? labels[status] ?? status}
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
  tests?: readonly TestVerdict[];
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
                styles({ tone: result }),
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

export function PhaseBadge({ phase }: { phase: Phase }) {
  return (
    <span className={styles({ tone: phase === 'open' ? 'AC' : 'neutral' })}>
      {phases[phase]}
    </span>
  );
}
