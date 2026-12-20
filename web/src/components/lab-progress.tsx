import type { JudgeVerdict, LabSummary, SubmissionStatus } from '@/api';
import { Badge, verdictTips } from '@/components/badges';
import { formatNumber, formatTimestamp } from '@/lib/format';
import { cn } from '@/lib/utils';

const tones = {
  neutral: 'bg-phase-closed text-phase-closed-foreground',
  warning: 'bg-warning-soft text-warning-text',
  info: 'bg-info-soft text-info-text',
  danger: 'bg-danger-soft text-danger-text',
  score: 'bg-primary-soft text-primary-text',
};
const attempt = {
  queued: { label: 'Chờ chấm', tone: 'info' },
  judging: { label: 'Đang chấm', tone: 'info' },
  judged: { label: 'Đã nộp', tone: 'neutral' },
  failed: { label: 'Lỗi chấm', tone: 'danger' },
} as const satisfies Record<
  SubmissionStatus,
  { label: string; tone: keyof typeof tones }
>;

type Progress = {
  label: string;
  tone: keyof typeof tones;
  verdict?: JudgeVerdict;
  detail: string;
  pending?: string;
};

export function labProgress(
  lab: LabSummary,
  showPublication: boolean,
): Progress | undefined {
  const { mine, publishedAt } = lab;
  if (!mine) return undefined;

  if (mine.published && mine.score !== null) {
    const label = `${formatNumber(mine.score)}/10`;
    const time = publishedAt ? formatTimestamp(publishedAt, 'minute') : null;
    return {
      label,
      tone: 'score',
      detail: `Điểm ${label}${time ? ` · Công bố ${time} GMT+7` : ''}`,
      ...(mine.pendingAppeals > 0 && {
        pending: `${mine.pendingAppeals} khiếu nại đang chờ`,
      }),
    };
  }
  if (showPublication)
    return {
      label: 'Chưa công bố',
      tone: 'neutral',
      detail: 'Chưa công bố điểm',
    };
  if (!mine.submitted)
    return { label: 'Chưa nộp', tone: 'warning', detail: 'Chưa nộp' };
  if (mine.lastStatus === 'judged' && mine.lastVerdict)
    return {
      label: mine.lastVerdict,
      tone: 'neutral',
      verdict: mine.lastVerdict,
      detail: `Đã nộp · ${mine.lastVerdict} · ${verdictTips[mine.lastVerdict]}`,
    };
  const state = attempt[mine.lastStatus ?? 'judged'];
  return {
    ...state,
    detail: state.label === 'Đã nộp' ? state.label : `Đã nộp · ${state.label}`,
  };
}

export function LabProgress({
  progress,
  insideLink = false,
}: {
  progress: Progress;
  insideLink?: boolean;
}) {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5">
      {progress.verdict ? (
        <Badge
          kind="verdict"
          value={progress.verdict}
          explain={!insideLink}
          className={cn('h-5 px-1.5', !insideLink && 'pointer-events-auto')}
        />
      ) : (
        <span
          className={cn(
            'badge inline-flex min-h-5 items-center rounded-md px-1.5 text-xs font-semibold whitespace-nowrap',
            tones[progress.tone],
          )}
        >
          {progress.label}
        </span>
      )}
      {progress.pending && (
        <span
          className="ml-1 inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-warning-text"
          {...(insideLink && { role: 'img', 'aria-label': progress.pending })}
        >
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-full bg-warning-text"
          />
          {!insideLink && progress.pending}
        </span>
      )}
    </span>
  );
}
