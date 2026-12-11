import { ChevronLeft, MessageSquareWarning, Send } from 'lucide-react';
import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { asProblem, request } from '@/api';
import type { ReviewQueue, TaLab } from '@/api';
import { useRefreshOnFocus } from '@/api/use-refresh';
import { useResource } from '@/api/use-resource';
import { Badge, PhaseBadge } from '@/components/badges';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Meta, PageHeader, Stack } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { DeadlineHint, Loading, Timestamp } from '@/components/status';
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

export const taLabTabs = [
  'all',
  'submissions',
  'marks',
  'appeals',
  'statement',
] as const;
type Tab = (typeof taLabTabs)[number] | 'queue';

export function TaLabPage() {
  const { labId = '', tab } = useParams();
  const current: Tab = taLabTabs.find((item) => item === tab) ?? 'queue';
  return <TaLabView key={labId} labId={labId} tab={current} />;
}

function TaLabView({ labId, tab }: { labId: string; tab: Tab }) {
  const lab = useTaLab(labId);
  const ready = lab.resource.state === 'ready';
  const queue = useResource<ReviewQueue>(
    `${labPath(labId)}/review-queue`,
    true,
    ready ? undefined : null,
  );
  const marks = useLabMarks(labId, !ready);
  const appeals = useResource<{ appeals: { id: string }[] }>(
    `${labPath(labId)}/appeals?status=pending`,
    true,
    ready ? undefined : null,
  );
  const refresh = useCallback(() => {
    queue.retry();
    marks.retry();
    appeals.retry();
  }, [queue.retry, marks.retry, appeals.retry]);
  useRefreshOnFocus(refresh);

  const data =
    lab.resource.state === 'ready' ? lab.resource.data.lab : undefined;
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

  const review =
    queue.resource.state === 'ready' ? queue.resource.data : undefined;
  const pendingAppeals =
    appeals.resource.state === 'ready' ? appeals.resource.data.appeals : [];
  const publicationKnown = review !== undefined || marks.sheet !== undefined;
  const published =
    review?.published === true || marks.sheet?.published === true;
  const counts = review && reviewCounts(review.state);

  return (
    <>
      <PageHeader
        title={data.title}
        reserveMeta
        meta={
          <>
            <PhaseBadge phase={data.phase} deadline={data.deadline} />
            <Meta label="Hạn nộp">
              <DeadlineHint deadline={data.deadline} phase={data.phase} />
            </Meta>
            {review &&
              (published && review.publishedAt ? (
                <Meta label="Đã công bố">
                  <Timestamp iso={review.publishedAt} precision="minute" />
                </Meta>
              ) : (
                <Badge kind="neutral" value="Chưa công bố" />
              ))}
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
              published={refresh}
            />
          )
        }
      />
      <Stack gap={4}>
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
            changed={refresh}
          />
        )}
        {tab === 'all' && (
          <QueueTab
            labId={labId}
            all
            queue={queue}
            marks={marks}
            changed={refresh}
          />
        )}
        {tab === 'submissions' && (
          <SubmissionsTab labId={labId} marks={marks} />
        )}
        {tab === 'marks' && <MarksTab labId={labId} marks={marks} />}
        {tab === 'appeals' && (
          <AppealsTab lab={data} marks={marks} published={published} />
        )}
        {tab === 'statement' && (
          <StatementTab
            lab={data}
            published={publicationKnown ? published : undefined}
            changed={() => {
              lab.retry();
              refresh();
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
