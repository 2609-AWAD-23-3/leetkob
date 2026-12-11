import type { ReactNode } from 'react';
import { formatNumber } from '@/lib/format';
import { Timestamp } from './status';

export type Deduction = {
  id: string;
  description: string;
  amount: number;
  reason?: string | undefined;
  lines?: readonly number[] | undefined;
  action?: ReactNode;
  removed?: boolean | undefined;
};

export function ScoreReceipt({
  deductions,
  appealDeadline,
  baseScore = 10,
  score,
}: {
  deductions: readonly Deduction[];
  appealDeadline?: string | undefined;
  baseScore?: number | undefined;
  score?: number | undefined;
}) {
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
  return (
    <div>
      <div className="flex justify-between px-5 py-3 text-sm">
        <span>Điểm gốc · bài được tính</span>
        <span className="font-semibold tabular-nums">
          {formatNumber(baseScore)}
        </span>
      </div>
      <ul className="border-t border-dashed">
        {deductions.map(
          ({ id, description, amount, reason, lines, action, removed }) => (
            <li
              key={id}
              className="flex flex-col gap-1.5 border-b border-dashed px-5 py-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <code className="text-xs text-muted-foreground">{id}</code>
                  <p className="text-sm font-medium wrap-anywhere">
                    {description}
                  </p>
                </div>
                {removed ? (
                  // A struck minus reads as another glyph, so show the new value.
                  <span className="flex shrink-0 flex-col items-end whitespace-nowrap text-muted-foreground">
                    <span className="font-semibold tabular-nums">0</span>
                    <span className="text-xs">
                      gỡ{' '}
                      <span className="tabular-nums">
                        −{formatNumber(amount)}
                      </span>
                    </span>
                  </span>
                ) : (
                  <span className="font-semibold text-deduction tabular-nums">
                    −{formatNumber(amount)}
                  </span>
                )}
              </div>
              {reason && (
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                  {reason}
                </p>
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
      <div className="flex flex-wrap items-end justify-between gap-2 bg-muted/60 px-5 py-4">
        <div>
          <p className="text-sm font-medium">Điểm đã công bố</p>
          {appealDeadline && (
            <p className="text-xs text-muted-foreground">
              Khiếu nại tới{' '}
              <Timestamp iso={appealDeadline} precision="minute" />
            </p>
          )}
        </div>
        <p className="font-semibold tracking-tight">
          <span className="text-score leading-none tabular-nums">
            {formatNumber(total)}
          </span>
          <span className="text-lg text-muted-foreground tabular-nums">
            {' '}
            / 10
          </span>
        </p>
      </div>
    </div>
  );
}
