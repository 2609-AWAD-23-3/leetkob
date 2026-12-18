import type { ReactNode } from 'react';
import type { Lab } from '@/api';
import { EmptyState, Panel } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { LiveStatus, Loading } from '@/components/status';
import { SubmissionRow } from '@/components/submission-row';
import { formatClockTime } from '@/lib/format';
import { labDisplayPhase } from '@/lib/lab-phase';
import { useMinuteClock } from '@/lib/minute-clock';
import { Button } from '@/ui/button';
import { SubmissionDetail } from './submission-detail';
import type { useHistory } from './use-history';
import { previousAccepted } from './previous-accepted';

export function SubmissionHistory({
  lab,
  history,
  emptyAction,
}: {
  lab: Lab;
  history: ReturnType<typeof useHistory>;
  emptyAction?: ReactNode;
}) {
  const { live, rows, resource, counted } = history;
  const phase = labDisplayPhase(lab.phase, lab.deadline, useMinuteClock());
  const previous = previousAccepted(lab, rows, counted);
  const status =
    live === 'connected' ? (
      (phase === 'open' || phase === 'closing') && (
        <LiveStatus state="connected" />
      )
    ) : live === 'offline' ? (
      <LiveStatus state="offline" onRetry={history.restart} />
    ) : typeof live === 'object' ? (
      <LiveStatus state="reconnecting" seconds={live.delay} />
    ) : null;
  const problem =
    history.streamProblem ??
    (resource.state === 'error' && rows === undefined
      ? resource.problem
      : undefined);
  return (
    <Panel
      title="Bài nộp của tôi"
      side={status}
      footer={
        rows && rows.length > 0 && 'Bài nộp cuối cùng trước hạn được tính.'
      }
      flush
    >
      {problem && (
        <div className="p-3">
          <ProblemAlert
            problem={problem}
            detail={
              rows === undefined &&
              resource.state === 'error' && (
                <Button
                  size="sm"
                  variant="outline"
                  loading={history.retrying}
                  onClick={history.retry}
                >
                  Thử lại
                </Button>
              )
            }
          />
        </div>
      )}
      {rows ? (
        rows.length ? (
          <ul>
            {rows.map((row) => (
              <SubmissionRow
                key={row.id}
                id={row.id}
                submittedAt={row.submittedAt}
                status={row.status}
                {...(row.verdict && { verdict: row.verdict })}
                {...(row.id === counted?.submissionId && {
                  counted: counted.final ? 'final' : 'tentative',
                  note: previous && (
                    <>
                      Bài này sẽ được tính thay bài AC lúc{' '}
                      <time dateTime={previous.submittedAt}>
                        {formatClockTime(previous.submittedAt)}
                      </time>{' '}
                      GMT+7.
                    </>
                  ),
                })}
                action={<SubmissionDetail id={row.id} status={row.status} />}
              />
            ))}
          </ul>
        ) : (
          <EmptyState
            title="Chưa có bài nộp"
            compact
            action={(phase === 'open' || phase === 'closing') && emptyAction}
          >
            {(phase === 'open' || phase === 'closing') &&
              'Bài nộp hiện ở đây và được chấm ngay.'}
          </EmptyState>
        )
      ) : (
        resource.state === 'loading' && (
          <div className="p-3">
            <Loading label="Đang tải bài nộp" />
          </div>
        )
      )}
      {history.hasMore && (
        <div className="flex flex-col items-start gap-2 border-t p-3">
          {history.moreProblem && (
            <ProblemAlert problem={history.moreProblem} />
          )}
          <Button
            variant="outline"
            size="sm"
            loading={history.moreLoading}
            onClick={() => void history.loadMore()}
          >
            Xem thêm bài nộp
          </Button>
        </div>
      )}
    </Panel>
  );
}
