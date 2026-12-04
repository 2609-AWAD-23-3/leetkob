import type { ReactNode } from 'react';
import { Badge, StatusBadge, VerdictBadge } from './badges';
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
}: {
  id: string;
  submittedAt: string;
  status: 'queued' | 'judging' | 'judged' | 'failed';
  verdict?: Verdict;
  tests?: readonly TestVerdict[];
  counted?: 'tentative' | 'final';
  countedLabel?: string;
  fresh?: boolean;
  action?: ReactNode;
}) {
  return (
    <li
      className={cn(
        'flex flex-col gap-2 border-b px-5 py-3 last:border-b-0 hover:bg-accent/40',
        fresh && 'new-row',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-1">
        <IdChip id={id} />
        <Timestamp iso={submittedAt} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={status} />
        {verdict && (
          <VerdictBadge verdict={verdict} {...(tests && { tests })} />
        )}
        {counted && (
          <Badge
            kind="counted"
            value={counted}
            {...(countedLabel && { label: countedLabel })}
          />
        )}
        {action}
      </div>
    </li>
  );
}
