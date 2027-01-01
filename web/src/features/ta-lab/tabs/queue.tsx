import { CheckCheck, ChevronRight, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { asProblem, request } from '@/api';
import type { LabRequeue, ReviewBlocker, ReviewItem, ReviewQueue } from '@/api';
import type { useResource } from '@/api/use-resource';
import { useResource as useApi } from '@/api/use-resource';
import { Badge } from '@/components/badges';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Cluster, EmptyState, Panel, Stack } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { IdChip, Loading, Timestamp } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { Button } from '@/ui/button';
import { enc, labPath, reviewCounts, useLabMarks } from '../data';

type Filter = 'all' | 'undecided' | 'violation' | 'unsure' | 'pass';
type StudentRow = {
  studentId: string;
  checks: ReviewItem[];
  firstVisible: ReviewItem;
};
const filters: readonly { id: Filter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'undecided', label: 'Chưa quyết định' },
  { id: 'violation', label: 'violation' },
  { id: 'unsure', label: 'unsure' },
  { id: 'pass', label: 'pass' },
];
const matches = (filter: Filter, item: ReviewItem) =>
  filter === 'all' ||
  (filter === 'undecided' ? item.taDecision === null : item.verdict === filter);

function itemLink(itemId: string, labId: string, filter: Filter, all = false) {
  const search = new URLSearchParams({ lab: labId });
  if (all) search.set('from', 'all');
  if (filter !== 'all') search.set('filter', filter);
  return `/review-items/${enc(itemId)}?${search}`;
}

const blockerLabels: Record<ReviewBlocker['kind'], string> = {
  queued: 'Đang chờ chấm',
  judging: 'Đang chấm',
  failed: 'Chấm lỗi',
  'missing-verdict': 'Thiếu verdict',
  'pending-review': 'Chờ TA quyết định',
};

function QueueBlockers({
  review,
  name,
  filter,
  changed,
}: {
  review: ReviewQueue;
  name: (studentId: string) => string;
  filter: Filter;
  changed: () => void;
}) {
  const blockers = review.blockers ?? [];
  const failed = blockers.filter(({ kind }) => kind === 'failed').length;
  return (
    <div className="space-y-2 border-b px-5 py-3 text-sm">
      {review.beforeDeadline && (
        <p className="text-muted-foreground">
          Còn trong hạn nộp. Có thể Publish sau khi lab đóng và xử lý xong các
          mục bên dưới.
        </p>
      )}
      {blockers.length > 0 && (
        <details>
          <summary className="w-fit cursor-pointer font-medium">
            Mục đang chặn Publish ({blockers.length})
          </summary>
          {failed > 1 && (
            <div className="mt-2">
              <ConfirmDialog
                title={`Chấm lại ${failed} bài bị lỗi?`}
                confirmLabel="Xác nhận chấm lại tất cả"
                loadingLabel="Đang đưa vào hàng đợi…"
                success="Đã đưa các bài lỗi vào hàng đợi chấm lại"
                getProblem={asProblem}
                onConfirm={async () => {
                  await request(
                    `${labPath(review.labId)}/submissions/requeue-failed`,
                    { method: 'POST' },
                  );
                  changed();
                }}
                trigger={
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<RotateCw className="icon" aria-hidden />}
                  >
                    Chấm lại tất cả bài lỗi ({failed})
                  </Button>
                }
              >
                <p>
                  Mọi bài được tính đang chấm lỗi sẽ được đưa lại vào hàng đợi.
                  Mã nguồn và thời điểm nộp được giữ nguyên.
                </p>
              </ConfirmDialog>
            </div>
          )}
          <ul className="mt-2 divide-y">
            {blockers.map((blocker) => (
              <li
                key={`${blocker.submissionId}:${blocker.kind}:${'constraintId' in blocker ? blocker.constraintId : ''}`}
                className="flex flex-wrap justify-between gap-2 py-2"
              >
                <span className="wrap-anywhere">
                  <span className="font-medium">{name(blocker.studentId)}</span>
                  {' · '}
                  {blockerLabels[blocker.kind]}
                  {'constraintId' in blocker && (
                    <>
                      {' '}
                      · <code>{blocker.constraintId}</code>
                    </>
                  )}
                </span>
                {blocker.kind === 'failed' && (
                  <ConfirmDialog
                    title="Chấm lại bài bị lỗi?"
                    confirmLabel="Xác nhận chấm lại"
                    loadingLabel="Đang đưa vào hàng đợi…"
                    success="Đã đưa bài vào hàng đợi chấm lại"
                    getProblem={asProblem}
                    onConfirm={async () => {
                      await request(
                        `/submissions/${enc(blocker.submissionId)}/requeue`,
                        { method: 'POST' },
                      );
                      changed();
                    }}
                    trigger={
                      <Button
                        aria-label={`Chấm lại bài của ${name(blocker.studentId)}`}
                        variant="outline"
                        size="sm"
                        icon={<RotateCw className="icon" aria-hidden />}
                      >
                        Chấm lại
                      </Button>
                    }
                  >
                    <p>
                      Bài của <strong>{name(blocker.studentId)}</strong> sẽ được
                      đưa lại vào hàng đợi. Mã nguồn và thời điểm nộp được giữ
                      nguyên.
                    </p>
                  </ConfirmDialog>
                )}
                {blocker.kind === 'pending-review' && (
                  <Link
                    className="underline"
                    to={itemLink(blocker.reviewItemId, review.labId, filter)}
                  >
                    Mở review{' '}
                    <span className="sr-only">
                      {name(blocker.studentId)} {blocker.constraintId}
                    </span>
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function RequeueHistory({
  labId,
  name,
  refreshKey,
}: {
  labId: string;
  name: (studentId: string) => string;
  refreshKey: number;
}) {
  const [open, setOpen] = useState(false);
  const { resource, retry } = useApi<{ requeues: LabRequeue[] }>(
    `${labPath(labId)}/submissions/requeues`,
    true,
    open ? undefined : null,
    { refreshKey, queueRefresh: true },
  );
  return (
    <Panel
      title="Lịch sử chấm lại"
      side={
        <Button
          size="sm"
          variant="outline"
          aria-expanded={open}
          aria-label={
            open ? 'Thu gọn lịch sử chấm lại' : 'Xem lịch sử chấm lại'
          }
          onClick={() => setOpen(!open)}
        >
          {open ? 'Thu gọn' : 'Xem lịch sử'}
        </Button>
      }
      flush={!open}
    >
      {open && resource.state === 'loading' && (
        <Loading label="Đang tải lịch sử" />
      )}
      {open && resource.state === 'error' && (
        <ProblemAlert
          problem={resource.problem}
          action={
            <Button size="sm" variant="outline" onClick={retry}>
              Thử lại
            </Button>
          }
        />
      )}
      {open &&
        resource.state === 'ready' &&
        (resource.data.requeues.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Chưa có bài nào được TA cho chấm lại.
          </p>
        ) : (
          <ol aria-label="Các lần chấm lại" className="divide-y text-sm">
            {resource.data.requeues.map((entry, index) => (
              <li
                key={`${entry.submissionId}:${entry.requestedAt}:${index}`}
                className="py-3 first:pt-0 last:pb-0"
              >
                <Cluster>
                  <span className="font-medium">
                    {entry.requestedByDisplayName}
                  </span>
                  <Timestamp iso={entry.requestedAt} />
                  <span>
                    cho chấm lại bài của{' '}
                    <strong>{name(entry.studentId)}</strong>
                  </span>
                  <IdChip id={entry.submissionId} />
                </Cluster>
              </li>
            ))}
          </ol>
        ))}
    </Panel>
  );
}

export function QueueTab({
  labId,
  all = false,
  queue,
  marks,
  changed,
  refreshKey,
}: {
  labId: string;
  all?: boolean;
  queue: ReturnType<typeof useResource<ReviewQueue>>;
  marks: ReturnType<typeof useLabMarks>;
  changed: () => void;
  refreshKey: number;
}) {
  const [search, setSearch] = useSearchParams();
  const filter =
    filters.find(({ id }) => id === search.get('filter'))?.id ?? 'all';
  const setFilter = (id: Filter) =>
    setSearch(
      (current) => {
        const next = new URLSearchParams(current);
        if (id === 'all') next.delete('filter');
        else next.set('filter', id);
        return next;
      },
      { replace: true },
    );
  const every = useApi<{ items: ReviewItem[] }>(
    `${labPath(labId)}/review-items`,
    true,
    all ? undefined : null,
    { refreshKey, keepDataOnRefreshError: true, queueRefresh: true },
  );
  const source = all ? every.resource : queue.resource;
  const items =
    source.state === 'ready' ? source.data.items : ([] as ReviewItem[]);
  const review =
    queue.resource.state === 'ready' ? queue.resource.data : undefined;
  const decided = items.filter((item) => item.taDecision !== null).length;

  const progressByStudent = new Map<
    string,
    { decided: number; total: number }
  >();
  for (const { studentId, taDecision } of review?.items ?? []) {
    const progress = progressByStudent.get(studentId) ?? {
      decided: 0,
      total: 0,
    };
    progress.total += 1;
    if (taDecision !== null) progress.decided += 1;
    progressByStudent.set(studentId, progress);
  }

  const byStudent = new Map<string, ReviewItem[]>();
  for (const item of items) {
    const checks = byStudent.get(item.studentId);
    if (checks) checks.push(item);
    else byStudent.set(item.studentId, [item]);
  }
  const rows: StudentRow[] = [...byStudent].flatMap(([studentId, checks]) => {
    const firstVisible = checks.find((item) => matches(filter, item));
    return firstVisible ? [{ studentId, checks, firstVisible }] : [];
  });

  const columns: readonly Column<StudentRow>[] = [
    {
      id: 'student',
      label: 'Sinh viên',
      cell: ({ studentId }) => (
        <span className="block min-w-28 max-w-48 py-3 font-medium wrap-anywhere">
          {marks.name(studentId)}
        </span>
      ),
    },
    {
      id: 'checks',
      label: 'Verdict hệ thống',
      cell: ({ checks }) => (
        <Cluster className="py-2">
          {(['violation', 'unsure', 'pass'] as const).map((verdict) => {
            const count = checks.filter(
              (item) => item.verdict === verdict,
            ).length;
            return (
              count > 0 && (
                <span
                  key={verdict}
                  className="inline-flex items-center gap-1.5"
                >
                  <Badge kind="review" value={verdict} />
                  <span className="tabular-nums">{count}</span>
                </span>
              )
            );
          })}
        </Cluster>
      ),
    },
    {
      id: 'ta',
      label: 'Tiến độ TA',
      cell: ({ studentId }) => {
        const progress = progressByStudent.get(studentId);
        if (!progress)
          return (
            <span className="text-xs text-muted-foreground">
              {review ? 'Không có mục cần review' : '—'}
            </span>
          );
        return (
          <div className="min-w-32 space-y-1.5 py-2">
            <p className="text-xs text-muted-foreground">
              <span className="tabular-nums">
                {progress.decided}/{progress.total}
              </span>{' '}
              đã quyết định
            </p>
            <progress
              className="block h-1.5 w-full max-w-40 accent-primary"
              max={progress.total}
              value={progress.decided}
              aria-label={`Tiến độ review của ${marks.name(studentId)}`}
            />
          </div>
        );
      },
    },
    {
      id: 'open',
      label: 'Mở bài',
      action: true,
      cell: ({ studentId, firstVisible }) => (
        <Button
          asChild
          size="sm"
          variant="outline"
          aria-label={`Mở bài của ${marks.name(studentId)}`}
        >
          <Link to={itemLink(firstVisible.id, labId, filter, all)}>
            Mở bài <ChevronRight className="icon" aria-hidden />
          </Link>
        </Button>
      ),
    },
  ];

  const unconfirmedPasses = items.filter(
    (item) => item.verdict === 'pass' && item.taDecision === null,
  ).length;
  const queuePanel = (
    <Panel
      title={
        all ? (
          'Mọi verdict của bài được tính'
        ) : (
          <span className="flex items-center gap-3">
            Đã quyết định{' '}
            <span className="tabular-nums">
              {decided} / {items.length}
            </span>
            <progress
              className="h-1.5 w-40 accent-primary"
              max={Math.max(items.length, 1)}
              value={decided}
              aria-label="Tiến độ review"
            />
          </span>
        )
      }
      side={
        !all &&
        review &&
        !review.published && (
          <ConfirmDialog
            title="Xác nhận các pass?"
            confirmLabel="Xác nhận các pass"
            loadingLabel="Đang xác nhận…"
            success="Đã xác nhận các pass"
            getProblem={asProblem}
            onConfirm={async () => {
              await request(`${labPath(labId)}/review-queue/confirm-passes`, {
                method: 'POST',
              });
              changed();
            }}
            trigger={
              <Button
                variant="outline"
                size="sm"
                disabled={unconfirmedPasses === 0}
                icon={<CheckCheck className="icon" aria-hidden />}
              >
                Xác nhận các pass
              </Button>
            }
          >
            <p className="text-sm">
              Đặt <code>pass</code> cho {unconfirmedPasses} mục có verdict{' '}
              <code>pass</code> chưa có quyết định trong queue.
            </p>
          </ConfirmDialog>
        )
      }
      footer={
        all
          ? 'Gồm cả các pass không được lấy mẫu. Đổi quyết định được tới khi Publish.'
          : review &&
              !review.blockers?.length &&
              reviewCounts(review.state).unjudged > 0
            ? `${reviewCounts(review.state).unjudged} bài chưa chấm xong. Mẫu 10% pass được chọn sau hạn nộp, khi mọi bài được tính đã chấm xong.`
            : review && !review.state.samplingReady
              ? 'Mẫu 10% pass được chọn sau hạn nộp, khi mọi bài được tính đã chấm xong.'
              : 'Queue gồm mọi violation, mọi unsure và mẫu ngẫu nhiên 10% pass do server chọn.'
      }
      flush
    >
      {review?.published && (
        <div className="px-5 pt-4">
          <ProblemAlert
            variant="info"
            title="Lab đã công bố, quyết định review đã khoá"
          />
        </div>
      )}
      {!all &&
        review &&
        !review.published &&
        (review.beforeDeadline || Boolean(review.blockers?.length)) && (
          <QueueBlockers
            review={review}
            name={marks.name}
            filter={filter}
            changed={changed}
          />
        )}
      <Cluster className="border-b px-5 py-3" role="group" aria-label="Lọc mục">
        {filters.map(({ id, label }) => (
          <Button
            key={id}
            variant={filter === id ? 'outline' : 'ghost'}
            size="sm"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}{' '}
            <span className="tabular-nums text-muted-foreground">
              {items.filter((item) => matches(id, item)).length}
            </span>
          </Button>
        ))}
      </Cluster>
      <Table
        flush
        columns={columns}
        rows={rows}
        rowId={({ studentId }) => studentId}
        caption={all ? 'Mọi verdict' : 'Review queue'}
        loading={source.state === 'loading'}
        problem={
          source.state === 'error'
            ? source.problem
            : all
              ? every.refreshError
              : undefined
        }
        empty={<EmptyState title="Chưa có mục cần review" />}
      />
    </Panel>
  );
  return all ? (
    queuePanel
  ) : (
    <Stack gap={6}>
      {queuePanel}
      <RequeueHistory labId={labId} name={marks.name} refreshKey={refreshKey} />
    </Stack>
  );
}
