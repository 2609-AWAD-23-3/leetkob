import type { ReactNode } from 'react';
import { Badge, SubmissionResultBadge } from './badges';
import type { TestVerdict, Verdict } from './badges';
import { IdChip, Timestamp } from './status';
import { cn } from '@/lib/utils';

export function SubmissionRow({
  id,
  submittedAt,
  status,
  verdict,
  tests,
  counted,
  countedLabel,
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
  countedLabel?: string | undefined;
  fresh?: boolean | undefined;
  action?: ReactNode;
  note?: ReactNode;
}) {
  return (
    <li
      className={cn(
        'table-row flex flex-col gap-2 border-b px-5 py-3 last:border-b-0',
        fresh && 'new-row',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-1">
        <IdChip id={id} />
        <Timestamp iso={submittedAt} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SubmissionResultBadge
          status={status}
          verdict={verdict}
          tests={tests}
        />
        {counted && (
          <Badge kind="counted" value={counted} label={countedLabel} />
        )}
        {action}
      </div>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </li>
  );
}
