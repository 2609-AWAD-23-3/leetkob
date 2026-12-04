import type { Lab, MyMark } from '@/api';
import { EmptyState, Panel } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { LiveStatus, Loading } from '@/components/status';
import { SubmissionRow } from '@/components/submission-row';
import { Button } from '@/ui/button';
import { countedSubmission } from './counted';
import { SubmissionDetail } from './submission-detail';
import type { useHistory } from './use-history';

export function SubmissionHistory({
  lab,
  marks,
  history,
}: {
  lab: Lab;
  marks: MyMark | undefined;
  history: ReturnType<typeof useHistory>;
}) {
  const { live, rows, resource } = history;
  const counted = rows && countedSubmission(lab, rows, marks);
  const status =
    live === 'connected' ? (
      <LiveStatus state="connected" />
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
      footer="Bài nộp cuối cùng trước hạn được tính."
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
                {...(row.id === counted?.id && {
                  counted: counted.kind,
                  ...(counted.kind === 'tentative' && {
                    countedLabel: 'Dự kiến được tính',
                  }),
                })}
                action={<SubmissionDetail id={row.id} status={row.status} />}
              />
            ))}
          </ul>
        ) : (
          <EmptyState title="Chưa có bài nộp" compact />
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
