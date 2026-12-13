import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { asProblem, localProblem, request } from '@/api';
import type { Problem, ReviewItem, ReviewQueue } from '@/api';
import { useResource } from '@/api/use-resource';
import { Badge, DecisionBadge } from '@/components/badges';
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
import { DetailBack } from './detail-back';
import { EvidenceCodeView } from './evidence-code-view';

type Detail = { item: ReviewItem; code: string };
const MAX_EVIDENCE_LINES = 50; // docs/contract/review-queue.md

export function ReviewItemPage() {
  const { itemId = '' } = useParams();
  const [search] = useSearchParams();
  const all = search.get('from') === 'all';
  return <ReviewItemView key={itemId} itemId={itemId} all={all} />;
}

function ReviewItemView({ itemId, all }: { itemId: string; all: boolean }) {
  const [selectedId, setSelectedId] = useState(itemId);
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
  usePageTitle(item ? `Review · ${name}` : 'Chi tiết review');
  const back = (
    <DetailBack
      fallback={item ? labPath(labId, all ? 'all' : undefined) : '/'}
    />
  );

  if (detail.resource.state !== 'ready' || !item)
    return (
      <>
        <PageHeader title="Chi tiết review" action={back} />
        {detail.resource.state === 'error' ? (
          <ProblemAlert problem={detail.resource.problem} />
        ) : (
          <Loading label="Đang tải bài cần review" />
        )}
      </>
    );

  const checks =
    list.resource.state === 'ready'
      ? list.resource.data.items.filter(
          (entry) => entry.submissionId === item.submissionId,
        )
      : [];
  if (!checks.some(({ id }) => id === item.id)) checks.unshift(item);
  const selected = checks.find(({ id }) => id === selectedId) ?? item;
  const published =
    (list.resource.state === 'ready' && list.resource.data.published) ||
    (queue.resource.state === 'ready' && queue.resource.data.published);
  return (
    <Stack>
      <PageHeader
        title={name}
        action={back}
        reserveMeta
        meta={
          <span className="inline-flex items-center gap-1">
            Bài <IdChip id={item.submissionId} />
          </span>
        }
      />
      <Panel title="Các kiểm tra">
        <Cluster role="group" aria-label="Chọn kiểm tra">
          {checks.map((check) => (
            <Button
              key={check.id}
              variant={check.id === selected.id ? 'default' : 'outline'}
              aria-label={`${check.constraintId} · ${check.verdict} · ${check.taDecision ? `TA ${check.taDecision}` : 'Chưa quyết định'}`}
              aria-pressed={check.id === selected.id}
              onClick={() => setSelectedId(check.id)}
            >
              <code>{check.constraintId}</code>
              <Badge kind="review" value={check.verdict} />
              <DecisionBadge decision={check.taDecision} />
            </Button>
          ))}
        </Cluster>
        {list.resource.state === 'error' && (
          <ProblemAlert problem={list.resource.problem} />
        )}
      </Panel>
      <Decide
        key={`${selected.id}:${selected.reviewedAt ?? ''}`}
        detail={{ item: selected, code: detail.resource.data.code }}
        locked={Boolean(published)}
        saved={() => {
          detail.retry();
          list.retry();
        }}
      />
    </Stack>
  );
}

function Decide({
  detail: { item, code },
  locked,
  saved,
}: {
  detail: Detail;
  locked: boolean;
  saved: () => void;
}) {
  const [decision, setDecision] = useState<Decision | undefined>(
    item.taDecision ?? undefined,
  );
  const [lines, setLines] = useState<number[]>(
    item.taEvidence.map(({ line }) => line),
  );
  const [overEvidenceLimit, setOverEvidenceLimit] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const [pending, setPending] = useState(false);
  const toast = useToast();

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

  function selectLines(next: number[]) {
    if (locked) return;
    const exceedsLimit = next.length > MAX_EVIDENCE_LINES;
    setOverEvidenceLimit(exceedsLimit);
    if (!exceedsLimit) setLines(next);
  }

  function toggle(line: number) {
    selectLines(
      lines.includes(line)
        ? lines.filter((value) => value !== line)
        : [...lines, line].sort((a, b) => a - b),
    );
  }

  return (
    <PageColumns
      asideLabel="Quyết định"
      aside={
        <Panel title={`Quyết định · ${item.constraintId}`}>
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
              onChange={(next) => {
                setDecision(next);
                setOverEvidenceLimit(false);
              }}
              deduction={item.deduction}
              disabled={locked || pending}
            />
            {decision === 'violation' && (
              <div>
                <p className="mb-2 text-sm font-medium">Dòng bằng chứng</p>
                {!locked && (
                  <p className="mb-2 text-xs text-muted-foreground">
                    Bấm số dòng để thêm hoặc bỏ. Kéo từ số dòng hoặc giữ Shift
                    khi bấm để chọn một khoảng.
                  </p>
                )}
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
              </div>
            )}
            {item.reviewedAt && (
              <p className="text-xs text-muted-foreground">
                Quyết định gần nhất <Timestamp iso={item.reviewedAt} />
              </p>
            )}
            <Button
              loading={pending}
              disabled={locked}
              icon={<Check className="icon" aria-hidden />}
              onClick={() => void save()}
            >
              {pending ? 'Đang lưu…' : 'Lưu quyết định'}
            </Button>
          </Stack>
        </Panel>
      }
    >
      <Panel
        title="Mã nguồn"
        side={
          <span className="text-xs text-muted-foreground">
            Vạch cam bên trái: dòng bằng chứng · Viền dưới: TA đã chọn
          </span>
        }
        flush
      >
        <EvidenceCodeView
          source={code}
          evidence={item.evidence.map(({ line }) => line)}
          selected={decision === 'violation' ? lines : []}
          selectable={decision === 'violation' && !locked}
          onToggleLine={toggle}
          onSelectLines={selectLines}
        />
        {decision === 'violation' && overEvidenceLimit && !locked && (
          <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 sm:left-auto sm:w-96">
            <ProblemAlert
              variant="warning"
              title={`Chỉ chọn tối đa ${MAX_EVIDENCE_LINES} dòng bằng chứng.`}
            />
          </div>
        )}
      </Panel>
    </PageColumns>
  );
}
