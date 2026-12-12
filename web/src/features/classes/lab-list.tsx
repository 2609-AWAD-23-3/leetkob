import { ArrowRight } from 'lucide-react';
import { useId } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LabSummary } from '@/api';
import { LabProgress, labProgress } from '@/components/lab-progress';
import { Timestamp } from '@/components/status';
import { formatDeadlineHint } from '@/lib/format';
import { labDisplayPhase } from '@/lib/lab-phase';
import { cn } from '@/lib/utils';
import { Tooltip } from '@/ui/tooltip';

export const labPath = (id: string) => `/labs/${encodeURIComponent(id)}`;

/** Một lab: tên đậm bên trái, nhãn pha và hạn nộp tương đối bên phải. */
function LabRow({
  lab,
  className,
  now,
}: {
  lab: LabSummary;
  className?: string | undefined;
  now: number;
}) {
  const phase = labDisplayPhase(lab.phase, lab.deadline, now);
  const hint = phase === 'draft' ? null : formatDeadlineHint(lab.deadline, now);
  const progress = labProgress(lab, phase === 'closed');
  const link = (
    <Link
      to={labPath(lab.id)}
      className="lab-row-link text-base font-semibold wrap-anywhere"
    >
      {lab.title}
    </Link>
  );
  return (
    <li className="lab-row" data-phase-row={phase}>
      <div className="min-w-0">
        {progress ? (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {link}
            <div className="pointer-events-none relative z-10 flex">
              <LabProgress progress={progress} />
            </div>
          </div>
        ) : (
          link
        )}
        {className && (
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {className}
          </p>
        )}
      </div>
      <div data-slot="deadline" className="flex flex-col sm:items-end">
        <span
          className={cn(
            'text-sm font-semibold whitespace-nowrap',
            phase === 'closing' && 'text-phase-closing-foreground',
            phase === 'closed' && 'font-medium text-muted-foreground',
          )}
        >
          {phase === 'draft' ? 'Mở lúc' : hint}
        </span>
        {phase !== 'closed' && (
          <span className="text-xs text-muted-foreground">
            <Timestamp
              iso={phase === 'draft' ? lab.opensAt : lab.deadline}
              precision="minute"
            />
          </span>
        )}
      </div>
    </li>
  );
}

export type GroupKind = 'open' | 'draft' | 'closed';
const groupText: Record<GroupKind, { title: string; note: string }> = {
  open: {
    title: 'Đang mở',
    note: 'Nộp trước hạn. Bài nộp cuối cùng trước hạn được tính.',
  },
  draft: { title: 'Sắp mở', note: 'Sinh viên chưa thấy các lab này.' },
  closed: { title: 'Đã đóng', note: 'Điểm hiện trong lab sau khi TA công bố.' },
};

/** Một nhóm lab là một khối riêng: tiêu đề, số lượng, một dòng giải thích. */
export function LabGroup({
  kind,
  labs,
  total = labs.length,
  now,
  classOf,
  footer,
  note: noteOverride,
  lead,
  empty,
}: {
  kind: GroupKind;
  labs: readonly LabSummary[];
  total?: number;
  now: number;
  classOf?: ((lab: LabSummary) => string) | undefined;
  footer?: ReactNode;
  note?: string | undefined;
  /** Khối nổi bật đứng đầu nhóm, ví dụ lab có hạn gần nhất. */
  lead?: ReactNode;
  empty?: ReactNode;
}) {
  const id = useId();
  const { title } = groupText[kind];
  const note = noteOverride ?? groupText[kind].note;
  if (labs.length === 0 && !empty && !lead) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h2
            id={id}
            className="flex items-center gap-2.5 text-section-title font-semibold tracking-tight"
          >
            {title}
            <span className="count-pill" aria-label={`${total} lab`}>
              {total}
            </span>
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>
        </div>
        {footer}
      </header>
      {lead}
      {labs.length === 0 ? (
        !lead && empty
      ) : (
        <ul aria-labelledby={id} className="surface lab-list">
          {labs.map((lab) => (
            <LabRow
              key={lab.id}
              lab={lab}
              now={now}
              className={classOf?.(lab)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

export function SeeAll({ to, count }: { to: string; count: number }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1 text-sm font-medium text-primary-text hover:underline"
    >
      Xem tất cả ({count})
      <ArrowRight aria-hidden className="size-3.5" />
    </Link>
  );
}

/** Một tín hiệu hạn mạnh: lab đang mở có hạn gần nhất, đứng đầu nhóm Đang mở. */
export function NearestDeadline({
  lab,
  closing,
  now,
  classOf,
}: {
  lab: LabSummary;
  closing: number;
  now: number;
  classOf?: ((lab: LabSummary) => string) | undefined;
}) {
  const titleId = useId();
  const urgent = labDisplayPhase(lab.phase, lab.deadline, now) === 'closing';
  const others = closing - (urgent ? 1 : 0);
  const detail = [
    classOf?.(lab),
    others > 0 ? `thêm ${others} lab đóng trong 24 giờ` : undefined,
  ].filter(Boolean);
  const progress = labProgress(lab, false);
  const link = (
    <Link
      to={labPath(lab.id)}
      aria-labelledby={titleId}
      className={cn(
        'tile tile-hero group flex-row flex-wrap items-end justify-between gap-x-8 gap-y-3 hover:border-border-hover hover:bg-surface-hover',
        urgent && 'tile-urgent',
      )}
    >
      <div className="min-w-0">
        <p className="eyebrow">Hạn gần nhất</p>
        <p
          id={titleId}
          className="mt-1.5 text-xl leading-snug font-semibold wrap-anywhere group-hover:underline"
        >
          {lab.title}
        </p>
        {detail.length > 0 && (
          <p className="mt-0.5 text-sm text-muted-foreground">
            {detail.join(' · ')}
          </p>
        )}
        {progress && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {lab.mine?.submitted && progress.label !== 'Đã nộp' && 'Đã nộp'}
            <LabProgress progress={progress} insideLink />
          </div>
        )}
      </div>
      <div className="flex flex-col sm:items-end">
        <span
          className={cn(
            'text-stat leading-tight font-semibold tracking-tight whitespace-nowrap',
            urgent && 'text-phase-closing-foreground',
          )}
        >
          {formatDeadlineHint(lab.deadline, now)}
        </span>
        <span className="text-sm text-muted-foreground">
          <Timestamp iso={lab.deadline} precision="minute" />
        </span>
      </div>
    </Link>
  );
  return (
    <section aria-label="Hạn gần nhất">
      {progress ? <Tooltip text={progress.detail}>{link}</Tooltip> : link}
    </section>
  );
}
