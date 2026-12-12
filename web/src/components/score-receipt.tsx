import type { ReactNode } from 'react';
import { formatDeadlineHint, formatNumber } from '@/lib/format';
import { useMinuteClock } from '@/lib/minute-clock';
import { Badge } from './badges';
import { Timestamp } from './status';

export type Deduction = {
  id: string;
  description: string;
  amount: number;
  reason?: string | undefined;
  lines?: readonly number[] | undefined;
  evidence?: readonly { line: number; text: string }[] | undefined;
  action?: ReactNode;
  removed?: boolean | undefined;
};

/** Điểm lớn, chữ sans với số cùng độ rộng, "/ 10" nhạt hơn. */
export function ScoreFigure({ score }: { score: number }) {
  return (
    <p className="font-semibold tracking-tight [font-variant-numeric:tabular-nums]">
      <span className="text-score leading-none">{formatNumber(score)}</span>
      <span className="text-xl text-muted-foreground"> / 10</span>
    </p>
  );
}

export function ScoreReceipt({
  deductions,
  appealDeadline,
  baseScore = 10,
  score,
  summaryFirst = false,
}: {
  deductions: readonly Deduction[];
  appealDeadline?: string | undefined;
  baseScore?: number | undefined;
  score?: number | undefined;
  summaryFirst?: boolean;
}) {
  const now = useMinuteClock();
  const appealHint =
    summaryFirst && appealDeadline
      ? formatDeadlineHint(appealDeadline, now)
      : null;
  const total =
    score ??
    Math.max(
      0,
      baseScore -
        deductions.reduce(
          (sum, item) => sum + (item.removed ? 0 : item.amount),
          0,
        ),
    );
  const summary = (
    <div
      data-slot="score-summary"
      className="flex flex-wrap items-end justify-between gap-4 bg-muted px-5 py-5"
    >
      <div>
        <p className="text-base font-semibold">Tổng điểm</p>
        {appealDeadline && (
          <p className="mt-1 text-sm text-muted-foreground">
            Khiếu nại tới <Timestamp iso={appealDeadline} precision="minute" />
            {appealHint && <span className="block">{appealHint}</span>}
          </p>
        )}
      </div>
      <ScoreFigure score={total} />
    </div>
  );
  return (
    <div>
      {summaryFirst && summary}
      <div className="flex items-baseline justify-between px-5 py-3.5">
        <span className="text-sm font-medium">Điểm gốc · bài được tính</span>
        <span className="score-number text-lg">{formatNumber(baseScore)}</span>
      </div>
      <ul className="border-t border-dashed">
        {deductions.map(
          ({
            id,
            description,
            amount,
            reason,
            lines,
            evidence,
            action,
            removed,
          }) => (
            <li
              key={id}
              className="flex flex-col gap-1.5 border-b border-dashed px-5 py-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <code className="constraint-code">{id}</code>
                  <p className="pt-0.5 text-sm font-semibold wrap-anywhere">
                    {description}
                  </p>
                </div>
                {removed ? (
                  // Chip “đã gỡ” đứng trước để số vẫn thẳng cột với các khoản khác.
                  <span className="flex shrink-0 items-center gap-2 whitespace-nowrap text-muted-foreground">
                    <Badge kind="neutral" value="đã gỡ" />
                    <s className="score-number text-lg whitespace-nowrap decoration-[1.5px]">
                      −{formatNumber(amount)}
                    </s>
                  </span>
                ) : (
                  <span className="score-number text-lg whitespace-nowrap text-deduction">
                    −{formatNumber(amount)}
                  </span>
                )}
              </div>
              {reason && (
                <p className="text-sm text-muted-foreground wrap-anywhere whitespace-pre-wrap">
                  {reason}
                </p>
              )}
              {evidence && evidence.length > 0 && (
                <ul className="space-y-1">
                  {evidence.map(({ line, text }, index) => (
                    <li
                      key={`${line}-${index}`}
                      className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 rounded-md bg-muted px-3 py-1.5 text-xs text-muted-foreground"
                    >
                      <span className="whitespace-nowrap">Dòng {line}</span>
                      <code className="min-w-0 text-foreground wrap-anywhere whitespace-pre-wrap">
                        {text}
                      </code>
                    </li>
                  ))}
                </ul>
              )}
              {((lines && lines.length > 0) || action) && (
                <div className="flex flex-wrap items-start gap-2">
                  {lines?.length ? (
                    <span className="w-full text-xs text-muted-foreground wrap-anywhere">
                      dòng {lines.join(', ')}
                    </span>
                  ) : null}
                  {action}
                </div>
              )}
            </li>
          ),
        )}
      </ul>
      {!summaryFirst && summary}
    </div>
  );
}
