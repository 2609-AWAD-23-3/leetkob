import type { ReactNode } from 'react';
import { Badge, SubmissionResultBadge } from './badges';
import type { TestVerdict, Verdict } from './badges';
import { IdChip, Timestamp } from './status';
import { cn } from '@/lib/utils';
import { useMinuteClock } from '@/lib/minute-clock';

export function SubmissionRow({
  id,
  submittedAt,
  status,
  verdict,
  tests,
  counted,
  fresh,
  action,
  note,
}: {
  id: string;
  submittedAt: string;
  status: 'queued' | 'judging' | 'judged' | 'failed';
  verdict?: Verdict | undefined;
  tests?: readonly TestVerdict[] | undefined;
  counted?: 'tentative' | 'final' | undefined;
  fresh?: boolean | undefined;
  action?: ReactNode;
  note?: ReactNode;
}) {
  const now = useMinuteClock();
  return (
    <li
      className={cn(
        'table-row flex flex-col gap-1 border-b px-5 py-3 last:border-b-0',
        fresh && 'new-row',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <SubmissionResultBadge
              status={status}
              verdict={verdict}
              tests={tests}
            />
            {counted && <Badge kind="counted" value={counted} />}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
            <IdChip id={id} compact />
            <Timestamp iso={submittedAt} recentFrom={now} />
          </div>
        </div>
        <div className="-mr-2 shrink-0">{action}</div>
      </div>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </li>
  );
}
