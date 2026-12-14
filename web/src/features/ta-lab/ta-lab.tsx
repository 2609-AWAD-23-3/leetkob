import { ChevronLeft, MessageSquareWarning, Send } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { asProblem, request } from '@/api';
import type { Appeal, ReviewQueue, TaLab } from '@/api';
import { useRefreshOnFocus } from '@/api/use-refresh';
import { useResource } from '@/api/use-resource';
import { Badge, PhaseBadge } from '@/components/badges';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Meta, PageHeader, Stack } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import {
  DeadlineHint,
  LiveStatus,
  Loading,
  Timestamp,
} from '@/components/status';
import { effectiveLabPhase } from '@/lib/lab-phase';
import { useMinuteClock } from '@/lib/minute-clock';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { PageTabs } from '@/ui/tabs';
import {
  detailNavigation,
  labPath,
  reviewCounts,
  useLabMarks,
  useTaLab,
} from './data';
import { AppealsTab } from './tabs/appeals';
import { MarksTab } from './tabs/marks';
import { QueueTab } from './tabs/queue';
import { StatementTab } from './tabs/statement';
import { SubmissionsTab } from './tabs/submissions';
import { useLabEvents } from './use-lab-events';

export const taLabTabs = [
  'all',
  'submissions',
  'marks',
  'appeals',
  'statement',
] as const;
type Tab = (typeof taLabTabs)[number] | 'queue';
const maxTimeoutMs = 2_147_483_647;
const deadlineRetryDelays = [2_000, 4_000, 8_000, 16_000];

export function TaLabPage() {
  const { labId = '', tab } = useParams();
  const current: Tab = taLabTabs.find((item) => item === tab) ?? 'queue';
  return <TaLabView key={labId} labId={labId} tab={current} />;
}

function TaLabView({ labId, tab }: { labId: string; tab: Tab }) {
  const lab = useTaLab(labId, false, true);
  const ready = lab.resource.state === 'ready';
  const [reviewRefresh, refreshReviews] = useState(0);
  const [submissionsRefresh, refreshSubmissions] = useState(0);
  const [appealsRefresh, refreshAppeals] = useState(0);
  const [contentRefresh, refreshContent] = useState(0);
  const [deadlineCheck, setDeadlineCheck] = useState<{
    deadline: number;
    attempts: number;
  }>();
  const queue = useResource<ReviewQueue>(
    `${labPath(labId)}/review-queue`,
    true,
    ready ? undefined : null,
    {
      refreshKey: reviewRefresh,
      keepDataOnRefreshError: true,
      queueRefresh: true,
    },
  );
  const marks = useLabMarks(labId, !ready, true);
  const appeals = useResource<{ appeals: Appeal[] }>(
    `${labPath(labId)}/appeals?status=pending`,
    true,
    ready ? undefined : null,
    {
      refreshKey: appealsRefresh,
      keepDataOnRefreshError: true,
      queueRefresh: true,
    },
  );
  const refreshReview = useCallback(() => {
    refreshReviews((count) => count + 1);
    marks.retry();
  }, [marks.retry]);
  const refreshAll = useCallback(() => {
    lab.retry();
    refreshReview();
    refreshSubmissions((count) => count + 1);
    refreshAppeals((count) => count + 1);
    refreshContent((count) => count + 1);
  }, [lab.retry, refreshReview]);
  useRefreshOnFocus(refreshAll);
  const { live, retry: reconnect } = useLabEvents(labId, ready, (events) => {
    if (events.has('snapshot') || events.has('published')) {
      refreshAll();
      return;
    }
    if (events.has('submission') || events.has('review'))
      refreshReviews((count) => count + 1);
    if (
      events.has('submission') ||
      events.has('review') ||
      events.has('appeal') ||
      events.has('mark')
    )
      marks.retry();
    if (events.has('appeal') || events.has('mark'))
      refreshAppeals((count) => count + 1);
    if (events.has('submission')) {
      refreshSubmissions((count) => count + 1);
      refreshContent((count) => count + 1);
    }
  });

  const data =
    lab.resource.state === 'ready' ? lab.resource.data.lab : undefined;
  const review =
    queue.resource.state === 'ready' ? queue.resource.data : undefined;
  const published =
    review?.published === true || marks.sheet?.published === true;
  const deadline = data && !published ? Date.parse(data.deadline) : NaN;
  const now = useMinuteClock(data?.deadline);
  const closed = data?.phase === 'closed';
  const attempts =
    deadlineCheck?.deadline === deadline ? deadlineCheck.attempts : 0;

  useEffect(() => {
    if (!Number.isFinite(deadline) || lab.retrying) return;
    if (closed) {
      // Read the queue after the server confirms the deadline has passed.
      if (attempts > 0) {
        queue.retry();
        setDeadlineCheck(undefined);
      }
      return;
    }
    const retryDelay = attempts === 0 ? 0 : deadlineRetryDelays[attempts - 1];
    if (retryDelay === undefined) return;
    let timer: number;
    const schedule = () => {
      const delay = Math.min(
        maxTimeoutMs,
        Math.max(retryDelay, deadline - Date.now()),
      );
      timer = window.setTimeout(() => {
        if (Date.now() < deadline) {
          schedule();
          return;
        }
        // A new server deadline starts a new schedule with its own retry budget.
        setDeadlineCheck({ deadline, attempts: attempts + 1 });
        lab.retry();
      }, delay);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [deadline, closed, attempts, lab.retrying, lab.retry, queue.retry]);

  usePageTitle(data?.title ?? 'Lab');
  if (!data)
    return (
      <>
        <PageHeader title="Lab" />
        {lab.resource.state === 'error' ? (
          <>
            <ProblemAlert problem={lab.resource.problem} />
            <div>
              <Button
                asChild
                variant="outline"
                size="sm"
                icon={<ChevronLeft className="icon" aria-hidden />}
              >
                <Link to="/">Về Lớp học</Link>
              </Button>
            </div>
          </>
        ) : (
          <Loading label="Đang tải lab" />
        )}
      </>
    );

  const phase = published
    ? 'closed'
    : effectiveLabPhase(data.phase, data.deadline, now);
  const pendingAppeals =
    appeals.resource.state === 'ready' ? appeals.resource.data.appeals : [];
  const publicationKnown = review !== undefined || marks.sheet !== undefined;
  const counts = review && reviewCounts(review.state);
  const refreshError =
    lab.refreshError ??
    queue.refreshError ??
    marks.refreshError ??
    appeals.refreshError;

  return (
    <>
      <PageHeader
        title={data.title}
        reserveMeta
        meta={
          <>
            <PhaseBadge phase={phase} deadline={data.deadline} />
            <Meta label="Hạn nộp">
              <DeadlineHint deadline={data.deadline} phase={phase} />
            </Meta>
            {review &&
              (published && review.publishedAt ? (
                <Meta label="Đã công bố">
                  <Timestamp iso={review.publishedAt} precision="minute" />
                </Meta>
              ) : (
                <Badge kind="neutral" value="Chưa công bố" />
              ))}
            {(live === 'starting' || live === 'connected') && (
              <LiveStatus state={live} />
            )}
            {typeof live === 'object' && (
              <LiveStatus state="reconnecting" seconds={live.delay} />
            )}
            {live === 'offline' && (
              <LiveStatus state="offline" onRetry={reconnect} />
            )}
          </>
        }
        action={
          !review ? undefined : published ? (
            pendingAppeals[0] && (
              <Button
                asChild
                icon={<MessageSquareWarning className="icon" aria-hidden />}
              >
                <Link
                  to={`/appeals/${encodeURIComponent(pendingAppeals[0].id)}`}
                  state={detailNavigation}
                >
                  Mở khiếu nại cũ nhất
                </Link>
              </Button>
            )
          ) : (
            <PublishAction
              lab={data}
              toReview={counts?.toReview ?? 0}
              unjudged={counts?.unjudged ?? 0}
              students={marks.sheet?.marks.length}
              published={refreshAll}
            />
          )
        }
      />
      <Stack gap={4}>
        {refreshError && (
          <ProblemAlert
            variant="warning"
            title="Chưa tải được dữ liệu mới. Đang hiện lần tải trước."
            action={
              <Button variant="outline" size="sm" onClick={refreshAll}>
                Tải lại
              </Button>
            }
          />
        )}
        <PageTabs
          label="Phần của lab"
          tabs={[
            {
              id: 'queue',
              label: 'Review queue',
              to: labPath(labId),
              ...(counts && !published && { count: counts.toReview }),
            },
            { id: 'all', label: 'Mọi verdict', to: labPath(labId, 'all') },
            {
              id: 'submissions',
              label: 'Bài nộp',
              to: labPath(labId, 'submissions'),
            },
            { id: 'marks', label: 'Bảng điểm', to: labPath(labId, 'marks') },
            {
              id: 'appeals',
              label: 'Khiếu nại',
              to: labPath(labId, 'appeals'),
              ...(published && { count: pendingAppeals.length }),
            },
            {
              id: 'statement',
              label: 'Đề bài',
              to: labPath(labId, 'statement'),
            },
          ]}
        />
        {tab === 'queue' && (
          <QueueTab
            labId={labId}
            queue={queue}
            marks={marks}
            changed={refreshReview}
            refreshKey={reviewRefresh}
          />
        )}
        {tab === 'all' && (
          <QueueTab
            labId={labId}
            all
            queue={queue}
            marks={marks}
            changed={refreshReview}
            refreshKey={reviewRefresh}
          />
        )}
        {tab === 'submissions' && (
          <SubmissionsTab
            labId={labId}
            marks={marks}
            refreshKey={submissionsRefresh}
          />
        )}
        {tab === 'marks' && <MarksTab labId={labId} marks={marks} />}
        {tab === 'appeals' && (
          <AppealsTab
            lab={data}
            marks={marks}
            published={published}
            pending={appeals.resource}
            refreshKey={appealsRefresh}
          />
        )}
        {tab === 'statement' && (
          <StatementTab
            lab={data}
            published={publicationKnown ? published : undefined}
            refreshKey={contentRefresh}
            changed={() => {
              lab.retry();
              refreshReview();
            }}
          />
        )}
      </Stack>
    </>
  );
}

function PublishAction({
  lab,
  toReview,
  unjudged,
  students,
  published,
}: {
  lab: TaLab;
  toReview: number;
  unjudged: number;
  students: number | undefined;
  published: () => void;
}) {
  return (
    <div className="flex items-center gap-3">
      {unjudged > 0 && (
        <span className="text-sm text-muted-foreground">
          chưa chấm{' '}
          <strong className="text-base text-foreground tabular-nums">
            {unjudged}
          </strong>
        </span>
      )}
      <span className="text-sm text-muted-foreground">
        chưa review{' '}
        <strong className="text-base text-foreground tabular-nums">
          {toReview}
        </strong>
      </span>
      <ConfirmDialog
        title={`Publish điểm lab ${lab.title}?`}
        confirmLabel="Publish"
        loadingLabel="Đang Publish…"
        success="Đã Publish điểm"
        getProblem={asProblem}
        onConfirm={async () => {
          await request(`${labPath(lab.id)}/publish`, {
            method: 'POST',
            json: {},
          });
          published();
        }}
        trigger={
          <Button icon={<Send className="icon" aria-hidden />}>Publish</Button>
        }
      >
        <p className="text-sm">
          {students ?? 'Mọi'} sinh viên của lớp sẽ thấy điểm và khoản trừ ngay.
          Sau Publish không đổi được quyết định review. Sửa sai thì chỉnh điểm
          từng bài kèm lý do.
        </p>
      </ConfirmDialog>
    </div>
  );
}
