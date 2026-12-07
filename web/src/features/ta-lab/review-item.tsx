import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { asProblem, localProblem, request } from '@/api';
import type { Problem, ReviewItem, ReviewQueue } from '@/api';
import { useResource } from '@/api/use-resource';
import { Badge } from '@/components/badges';
import { CodeView } from '@/components/code-view';
import { DecisionCard } from '@/components/decision-card';
import type { Decision } from '@/components/decision-card';
import {
  Cluster,
  PageColumns,
  PageHeader,
  Panel,
  Reading,
  Stack,
} from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { IdChip, Loading, Timestamp } from '@/components/status';
import { useToast } from '@/components/toast';
import { formatNumber } from '@/lib/format';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { labPath, useLabMarks } from './data';
import { itemLink } from './tabs/queue';

type Detail = { item: ReviewItem; code: string };

export function ReviewItemPage() {
  const { itemId = '' } = useParams();
  const [search] = useSearchParams();
  const all = search.get('from') === 'all';
  return <ReviewItemView key={itemId} itemId={itemId} all={all} />;
}

function ReviewItemView({ itemId, all }: { itemId: string; all: boolean }) {
  const detail = useResource<Detail>(
    `/review-items/${encodeURIComponent(itemId)}`,
  );
  const item =
    detail.resource.state === 'ready' ? detail.resource.data.item : undefined;
  const labId = item?.labId ?? '';
  const list = useResource<{ items: ReviewItem[]; published?: boolean }>(
    all ? `${labPath(labId)}/review-items` : `${labPath(labId)}/review-queue`,
    true,
    item ? undefined : null,
  );
  const queue = useResource<ReviewQueue>(
    `${labPath(labId)}/review-queue`,
    true,
    item && all ? undefined : null,
  );
  const marks = useLabMarks(labId, !item);
  const name = item ? marks.name(item.studentId) : '';
  usePageTitle(item ? `Review · ${name}` : 'Mục review');

  if (detail.resource.state !== 'ready' || !item)
    return (
      <>
        <PageHeader title="Mục review" />
        {detail.resource.state === 'error' ? (
          <ProblemAlert problem={detail.resource.problem} />
        ) : (
          <Loading label="Đang tải mục review" />
        )}
      </>
    );

  const items = list.resource.state === 'ready' ? list.resource.data.items : [];
  const published =
    (list.resource.state === 'ready' && list.resource.data.published) ||
    (queue.resource.state === 'ready' && queue.resource.data.published);
  return (
    <Decide
      key={`${item.id}:${item.reviewedAt ?? ''}`}
      detail={detail.resource.data}
      name={name}
      items={items}
      all={all}
      locked={Boolean(published)}
      saved={() => {
        detail.retry();
        list.retry();
      }}
    />
  );
}

function Decide({
  detail: { item, code },
  name,
  items,
  all,
  locked,
  saved,
}: {
  detail: Detail;
  name: string;
  items: ReviewItem[];
  all: boolean;
  locked: boolean;
  saved: () => void;
}) {
  const [decision, setDecision] = useState<Decision | undefined>(
    item.taDecision ?? undefined,
  );
  const [lines, setLines] = useState<number[]>(
    item.taEvidence.map(({ line }) => line),
  );
  const [problem, setProblem] = useState<Problem>();
  const [pending, setPending] = useState(false);
  const toast = useToast();
  const index = items.findIndex(({ id }) => id === item.id);
  const previous = index > 0 ? items[index - 1] : undefined;
  const next = index >= 0 ? items[index + 1] : undefined;
  const back = all ? labPath(item.labId, 'all') : labPath(item.labId);

  async function save() {
    if (pending || locked) return;
    setProblem(undefined);
    if (!decision) {
      setProblem(localProblem('validation', 'Chọn pass hoặc violation.', 400));
      return;
    }
    if (decision === 'violation' && lines.length === 0) {
      setProblem(
        localProblem(
          'validation',
          'Chọn ít nhất một dòng làm bằng chứng.',
          400,
        ),
      );
      return;
    }
    setPending(true);
    try {
      await request<{ item: ReviewItem }>(
        `/review-items/${encodeURIComponent(item.id)}/decision`,
        {
          method: 'POST',
          json:
            decision === 'violation'
              ? { decision, evidenceLines: [...lines].sort((a, b) => a - b) }
              : { decision },
        },
      );
      toast('Đã lưu quyết định');
      saved();
    } catch (error) {
      setProblem(asProblem(error));
    } finally {
      setPending(false);
    }
  }

  const toggle = (line: number) => {
    if (locked) return;
    setLines((current) =>
      current.includes(line)
        ? current.filter((value) => value !== line)
        : [...current, line].sort((a, b) => a - b),
    );
  };

  return (
    <>
      <PageHeader
        title={`${name} · ${item.constraintId}`}
        reserveMeta
        meta={
          <>
            {index >= 0 && (
              <span className="tabular-nums">
                Mục {index + 1} / {items.length}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              Bài <IdChip id={item.submissionId} />
            </span>
            <Badge kind="review" value={item.verdict} />
            <Link className="hover:underline" to={back}>
              {all ? 'Mọi verdict' : 'Review queue'}
            </Link>
          </>
        }
        action={
          <div className="flex flex-wrap gap-3">
            {previous ? (
              <Button
                asChild
                variant="outline"
                icon={<ChevronLeft className="icon" aria-hidden />}
              >
                <Link to={itemLink(previous, all)}>Mục trước</Link>
              </Button>
            ) : (
              <Button
                variant="outline"
                disabled
                icon={<ChevronLeft className="icon" aria-hidden />}
              >
                Mục trước
              </Button>
            )}
            {next ? (
              <Button asChild variant="outline">
                <Link to={itemLink(next, all)}>
                  Mục sau <ChevronRight className="icon" aria-hidden />
                </Link>
              </Button>
            ) : (
              <Button variant="outline" disabled>
                Mục sau <ChevronRight className="icon" aria-hidden />
              </Button>
            )}
            <Button
              loading={pending}
              disabled={locked}
              icon={<Check className="icon" aria-hidden />}
              onClick={() => void save()}
            >
              {pending ? 'Đang lưu…' : 'Lưu quyết định'}
            </Button>
          </div>
        }
      />
      <PageColumns
        asideLabel="Quyết định"
        aside={
          <Panel title="Quyết định">
            <Stack>
              <p className="text-xs text-muted-foreground">
                {item.constraintId} · trừ {formatNumber(item.deduction)}
              </p>
              <Reading>{item.constraintText}</Reading>
              <Cluster className="gap-3 text-xs text-muted-foreground">
                <Badge kind="review" value={item.verdict} />
                <span>
                  nguồn <code className="text-foreground">{item.source}</code>
                </span>
                {item.unsureCause && (
                  <span>
                    nguyên nhân{' '}
                    <code className="text-foreground">{item.unsureCause}</code>
                  </span>
                )}
              </Cluster>
              {item.reason && (
                <div>
                  <p className="mb-1 text-xs text-muted-foreground">
                    Lý do của pipeline
                  </p>
                  <Reading>{item.reason}</Reading>
                </div>
              )}
              {locked && (
                <ProblemAlert
                  variant="info"
                  title="Lab đã công bố, quyết định review đã khoá"
                />
              )}
              {problem && (
                <ProblemAlert
                  problem={problem}
                  {...(problem.slug === 'validation' &&
                    problem.detail === '' && { title: problem.title })}
                  {...(problem.slug === 'conflict' && {
                    context: 'review' as const,
                  })}
                />
              )}
              <DecisionCard
                value={decision}
                onChange={setDecision}
                deduction={item.deduction}
                disabled={locked || pending}
              />
              {decision === 'violation' && (
                <div>
                  <p className="mb-2 text-sm font-medium">Dòng bằng chứng</p>
                  <Cluster>
                    {lines.length === 0 && (
                      <span className="text-sm text-muted-foreground">
                        Chưa chọn dòng.
                      </span>
                    )}
                    {lines.map((line) => (
                      <Button
                        key={line}
                        variant="outline"
                        size="sm"
                        disabled={locked}
                        aria-label={`Bỏ dòng ${line}`}
                        onClick={() => toggle(line)}
                      >
                        dòng {line} <X className="icon" aria-hidden />
                      </Button>
                    ))}
                  </Cluster>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Bấm số dòng bên trái để thêm hoặc bỏ.
                  </p>
                </div>
              )}
              {item.reviewedAt && (
                <p className="text-xs text-muted-foreground">
                  Quyết định gần nhất <Timestamp iso={item.reviewedAt} />
                </p>
              )}
            </Stack>
          </Panel>
        }
      >
        <Panel
          title="Mã nguồn"
          side={
            <span className="text-xs text-muted-foreground">
              vạch cam: evidence của pipeline · nền xanh: dòng bạn chọn
            </span>
          }
          flush
        >
          <CodeView
            source={code}
            evidence={item.evidence.map(({ line }) => line)}
            selected={decision === 'violation' ? lines : []}
            selectable={decision === 'violation' && !locked}
            onToggleLine={toggle}
          />
        </Panel>
      </PageColumns>
    </>
  );
}
