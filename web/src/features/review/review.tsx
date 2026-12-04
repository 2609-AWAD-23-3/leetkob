// Trial TA page for the T13 review checklist: built only from shared components,
// with no className and no new CSS. Not part of PR #115.
import { ChevronLeft, Send } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { asProblem, request } from '@/api';
import type { Problem } from '@/api';
import { useResource } from '@/api/use-resource';
import { Badge, ConstraintBadge, DeductionBadge } from '@/components/badges';
import { CodeView } from '@/components/code-view';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DecisionCard } from '@/components/decision-card';
import type { Decision } from '@/components/decision-card';
import {
  Cluster,
  EmptyState,
  Meta,
  PageColumns,
  PageHeader,
  Panel,
  Reading,
  Stack,
} from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { Loading, Timestamp } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { useToast } from '@/components/toast';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';

type Line = { line: number; text: string };
type ReviewItem = {
  id: string;
  labId: string;
  submissionId: string;
  studentId: string;
  constraintId: string;
  constraintText: string;
  deduction: number;
  verdict: 'pass' | 'violation' | 'unsure';
  source: 'hard_rule' | 'model';
  evidence: Line[];
  unsureCause: string | null;
  reason: string | null;
  createdAt: string;
  taDecision: Decision | null;
  taEvidence: Line[];
  reviewedBy: string | null;
  reviewedAt: string | null;
};
type ReviewState = {
  queueItemCount: number;
  pendingCount: number;
  samplingReady: boolean;
};
type Queue = {
  labId: string;
  published: boolean;
  publishedAt: string | null;
  state: ReviewState;
  items: ReviewItem[];
};

const sources = { hard_rule: 'Luật cứng', model: 'Mô hình' } as const;

const columns: readonly Column<ReviewItem>[] = [
  { id: 'student', label: 'Sinh viên', cell: (item) => item.studentId },
  { id: 'constraint', label: 'Ràng buộc', cell: (item) => item.constraintId },
  {
    id: 'verdict',
    label: 'Checker',
    cell: (item) => <ConstraintBadge decision={item.verdict} />,
  },
  { id: 'source', label: 'Nguồn', cell: (item) => sources[item.source] },
  {
    id: 'deduction',
    label: 'Trừ',
    numeric: true,
    cell: (item) => <DeductionBadge amount={item.deduction} />,
  },
  {
    id: 'ta',
    label: 'TA',
    cell: (item) =>
      item.taDecision ? (
        <ConstraintBadge decision={item.taDecision} />
      ) : (
        <Badge kind="outline" value="Chưa review" />
      ),
  },
  {
    id: 'open',
    label: 'Mở',
    action: true,
    cell: (item) => (
      <Button asChild variant="outline" size="sm">
        <Link to={`/review-items/${encodeURIComponent(item.id)}`}>Review</Link>
      </Button>
    ),
  },
];

export function ReviewQueuePage() {
  const { labId = '' } = useParams();
  const path = `/labs/${encodeURIComponent(labId)}/review-queue`;
  const { resource, retry, retrying } = useResource<Queue>(path);
  usePageTitle('Review queue');

  const queue = resource.state === 'ready' ? resource.data : undefined;
  const publish = queue && !queue.published && (
    <ConfirmDialog
      trigger={
        <Button icon={<Send className="icon" aria-hidden />}>Publish</Button>
      }
      title="Publish điểm của lab?"
      confirmLabel="Publish"
      loadingLabel="Đang Publish…"
      getProblem={asProblem}
      success="Đã Publish điểm"
      onConfirm={async () => {
        await request(`/labs/${encodeURIComponent(labId)}/publish`, {
          method: 'POST',
        });
        retry();
      }}
    >
      <Reading>
        Sinh viên sẽ thấy điểm và các khoản trừ. Sau khi Publish không thể đổi
        quyết định.
      </Reading>
    </ConfirmDialog>
  );

  return (
    <>
      <PageHeader
        title="Review queue"
        reserveMeta
        meta={
          queue && (
            <>
              <Meta label="Chờ quyết định">{queue.state.pendingCount}</Meta>
              <Meta label="Trong queue">{queue.state.queueItemCount}</Meta>
              {queue.publishedAt && (
                <Meta label="Đã Publish">
                  <Timestamp iso={queue.publishedAt} />
                </Meta>
              )}
            </>
          )
        }
        action={publish}
      />
      {resource.state === 'loading' && <Loading label="Đang tải queue" />}
      {resource.state === 'error' && (
        <Stack>
          <ProblemAlert problem={resource.problem} />
          <Cluster>
            <Button onClick={retry} loading={retrying}>
              {retrying ? 'Đang tải…' : 'Thử lại'}
            </Button>
          </Cluster>
        </Stack>
      )}
      {queue && (
        <Panel title="Mục cần review" flush>
          <Table
            columns={columns}
            rows={queue.items}
            rowId={({ id }) => id}
            caption="Mục cần review"
            empty={<EmptyState title="Chưa có mục cần review" compact />}
          />
        </Panel>
      )}
    </>
  );
}

function useDecision({
  item,
  onSaved,
}: {
  item: ReviewItem;
  onSaved: () => void;
}) {
  const [decision, setDecision] = useState<Decision | undefined>(
    item.taDecision ?? undefined,
  );
  const [lines, setLines] = useState<number[]>(
    item.taEvidence.map(({ line }) => line),
  );
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const toast = useToast();

  async function save() {
    if (!decision) return;
    setSaving(true);
    setProblem(undefined);
    try {
      await request(`/review-items/${encodeURIComponent(item.id)}/decision`, {
        method: 'POST',
        json:
          decision === 'violation'
            ? { decision, evidenceLines: lines }
            : { decision },
      });
      toast('Đã lưu quyết định');
      onSaved();
    } catch (error) {
      setProblem(asProblem(error));
    } finally {
      setSaving(false);
    }
  }

  return {
    lines,
    toggle: (line: number) =>
      setLines((current) =>
        current.includes(line)
          ? current.filter((value) => value !== line)
          : [...current, line].sort((a, b) => a - b),
      ),
    selectable: decision === 'violation',
    panel: (
      <Panel
        title="Quyết định"
        footer={
          decision === 'violation'
            ? `Dòng bằng chứng: ${lines.length ? lines.join(', ') : 'chưa chọn'}`
            : undefined
        }
      >
        <Stack>
          <DecisionCard
            value={decision}
            onChange={setDecision}
            deduction={item.deduction}
            disabled={saving}
          />
          {problem && <ProblemAlert problem={problem} />}
          <Cluster>
            <Button
              onClick={() => void save()}
              loading={saving}
              disabled={
                !decision || (decision === 'violation' && lines.length === 0)
              }
            >
              {saving ? 'Đang lưu…' : 'Lưu quyết định'}
            </Button>
          </Cluster>
        </Stack>
      </Panel>
    ),
  };
}

function ItemDetail({
  item,
  code,
  onSaved,
}: {
  item: ReviewItem;
  code: string;
  onSaved: () => void;
}) {
  const decision = useDecision({ item, onSaved });
  return (
    <>
      <PageHeader
        title={`Review ${item.constraintId}`}
        meta={
          <>
            <Meta label="Sinh viên">{item.studentId}</Meta>
            <Meta label="Checker">
              <ConstraintBadge decision={item.verdict} />
            </Meta>
            <Meta label="Nguồn">{sources[item.source]}</Meta>
          </>
        }
        action={
          <Button
            asChild
            variant="outline"
            icon={<ChevronLeft className="icon" aria-hidden />}
          >
            <Link to={`/labs/${encodeURIComponent(item.labId)}/review`}>
              Về queue
            </Link>
          </Button>
        }
      />
      <PageColumns
        asideLabel="Ràng buộc và quyết định"
        aside={
          <>
            <Panel
              title="Ràng buộc"
              side={<DeductionBadge amount={item.deduction} />}
            >
              <Reading>{item.constraintText}</Reading>
            </Panel>
            {item.verdict === 'unsure' && (
              <Panel title="Nguyên nhân unsure">
                <Stack gap={2}>
                  <Badge
                    kind="neutral"
                    value={item.unsureCause ?? 'không rõ'}
                  />
                  {item.reason && <Reading>{item.reason}</Reading>}
                </Stack>
              </Panel>
            )}
            {item.verdict !== 'unsure' && item.reason && (
              <Panel title="Lý do của checker">
                <Reading>{item.reason}</Reading>
              </Panel>
            )}
            {decision.panel}
          </>
        }
      >
        <Panel title="Mã nguồn" flush>
          <CodeView
            source={code}
            evidence={item.evidence.map(({ line }) => line)}
            selected={decision.lines}
            selectable={decision.selectable}
            onToggleLine={decision.toggle}
          />
        </Panel>
      </PageColumns>
    </>
  );
}

export function ReviewItemPage() {
  const { itemId = '' } = useParams();
  const { resource, retry, retrying } = useResource<{
    item: ReviewItem;
    code: string;
  }>(`/review-items/${encodeURIComponent(itemId)}`);
  usePageTitle('Review');

  if (resource.state === 'loading')
    return (
      <>
        <PageHeader title="Review" reserveMeta />
        <Loading label="Đang tải mục review" />
      </>
    );
  if (resource.state === 'error')
    return (
      <>
        <PageHeader
          title="Review"
          reserveMeta
          action={
            <Button onClick={retry} loading={retrying}>
              {retrying ? 'Đang tải…' : 'Thử lại'}
            </Button>
          }
        />
        <ProblemAlert problem={resource.problem} />
      </>
    );
  const { item, code } = resource.data;
  return <ItemDetail key={item.id} item={item} code={code} onSaved={retry} />;
}
