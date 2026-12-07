import { CheckCheck, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { asProblem, request } from '@/api';
import type { ReviewItem, ReviewQueue } from '@/api';
import type { useResource } from '@/api/use-resource';
import { useResource as useApi } from '@/api/use-resource';
import { Badge, DecisionBadge } from '@/components/badges';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Cluster, EmptyState, Panel } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { formatNumber } from '@/lib/format';
import { Button } from '@/ui/button';
import { labPath, reviewCounts, useLabMarks } from '../data';

type Filter = 'all' | 'undecided' | 'violation' | 'unsure' | 'pass';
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

export function itemLink(item: ReviewItem, all: boolean) {
  return `/review-items/${encodeURIComponent(item.id)}${all ? '?from=all' : ''}`;
}

export function QueueTab({
  labId,
  all = false,
  queue,
  marks,
  changed,
}: {
  labId: string;
  all?: boolean;
  queue: ReturnType<typeof useResource<ReviewQueue>>;
  marks: ReturnType<typeof useLabMarks>;
  changed: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const every = useApi<{ items: ReviewItem[] }>(
    `${labPath(labId)}/review-items`,
    true,
    all ? undefined : null,
  );
  const source = all ? every.resource : queue.resource;
  const items =
    source.state === 'ready' ? source.data.items : ([] as ReviewItem[]);
  const review =
    queue.resource.state === 'ready' ? queue.resource.data : undefined;
  const decided = items.filter((item) => item.taDecision !== null).length;

  const columns: readonly Column<ReviewItem>[] = [
    {
      id: 'student',
      label: 'Sinh viên',
      cell: (item) => (
        <span className="font-medium">{marks.name(item.studentId)}</span>
      ),
    },
    {
      id: 'constraint',
      label: 'Ràng buộc',
      cell: (item) => (
        <span className="flex gap-2">
          <code className="text-xs text-muted-foreground">
            {item.constraintId}
          </code>
          <span className="line-clamp-2 wrap-anywhere">
            {item.constraintText}
          </span>
        </span>
      ),
    },
    {
      id: 'verdict',
      label: 'Pipeline',
      cell: (item) => <Badge kind="review" value={item.verdict} />,
    },
    {
      id: 'source',
      label: 'Nguồn',
      cell: (item) => <code className="text-xs">{item.source}</code>,
    },
    {
      id: 'deduction',
      label: 'Mức trừ',
      numeric: true,
      cell: (item) => `−${formatNumber(item.deduction)}`,
    },
    {
      id: 'decision',
      label: 'TA quyết định',
      cell: (item) => <DecisionBadge decision={item.taDecision} />,
    },
    {
      id: 'open',
      label: 'Mở mục review',
      action: true,
      cell: (item) => (
        <Button
          asChild
          variant="ghost"
          size="icon"
          aria-label={`Mở ${marks.name(item.studentId)} · ${item.constraintId}`}
        >
          <Link to={itemLink(item, all)}>
            <ChevronRight className="icon" aria-hidden />
          </Link>
        </Button>
      ),
    },
  ];

  const unconfirmedPasses = items.filter(
    (item) => item.verdict === 'pass' && item.taDecision === null,
  ).length;
  return (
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
          : review && reviewCounts(review.state).unjudged > 0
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
        rows={items.filter((item) => matches(filter, item))}
        rowId={({ id }) => id}
        caption={all ? 'Mọi verdict' : 'Review queue'}
        loading={source.state === 'loading'}
        problem={source.state === 'error' ? source.problem : undefined}
        empty={<EmptyState title="Chưa có mục cần review" />}
      />
    </Panel>
  );
}

export function useQueueItems(labId: string, all: boolean) {
  return useApi<{ items: ReviewItem[] }>(
    all ? `${labPath(labId)}/review-items` : `${labPath(labId)}/review-queue`,
  );
}
