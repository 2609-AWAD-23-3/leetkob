import { ChevronDown, House, RotateCw } from 'lucide-react';
import { Collapsible } from 'radix-ui';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Lab, MyMark, Role } from '@/api';
import { useCatalog } from '@/api/catalog';
import { useRefreshOnFocus } from '@/api/use-refresh';
import { useResource } from '@/api/use-resource';
import { PhaseBadge } from '@/components/badges';
import {
  EmptyState,
  PageColumns,
  PageHeader,
  Panel,
  Reading,
} from '@/components/layout';
import { ErrorScreen } from '@/components/error-screen';
import { Timestamp } from '@/components/status';
import { formatDeadlineHint, formatNumber } from '@/lib/format';
import { effectiveLabPhase, labDisplayPhase } from '@/lib/lab-phase';
import { useMinuteClock } from '@/lib/minute-clock';
import { usePageTitle } from '@/lib/page-title';
import { cn } from '@/lib/utils';
import { Button } from '@/ui/button';
import { MarksPanel } from './marks-panel';
import { SubmissionHistory } from './submission-history';
import { SubmitDialog } from './submit-dialog';
import { useHistory } from './use-history';

function Constraints({
  constraints,
  collapsible,
}: {
  constraints: Lab['constraints'];
  collapsible: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Collapsible.Root
      open={!collapsible || expanded}
      onOpenChange={setExpanded}
    >
      <Panel
        title="Ràng buộc"
        side={
          collapsible ? (
            <Collapsible.Trigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="-mr-3"
                icon={
                  <ChevronDown
                    className={cn(
                      'icon transition-transform',
                      expanded && 'rotate-180',
                    )}
                    aria-hidden
                  />
                }
              >
                {expanded ? 'Thu gọn ràng buộc' : 'Hiện ràng buộc'}
              </Button>
            </Collapsible.Trigger>
          ) : (
            <span className="text-sm text-muted-foreground">
              trừ trên thang 10
            </span>
          )
        }
        flush
      >
        <Collapsible.Content>
          {constraints.length === 0 ? (
            <EmptyState title="Chưa có ràng buộc" compact />
          ) : (
            <ul>
              {constraints.map(({ id, text, deduction }) => (
                <li
                  key={id}
                  className="flex items-start gap-3 border-b px-5 py-3.5 last:border-b-0"
                >
                  <code className="constraint-code">{id}</code>
                  <p className="flex-1 pt-0.5 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
                    {text}
                  </p>
                  {/* Mức trừ tối đa, chưa phải điểm đã trừ: chip trung tính, đỏ chỉ dùng ở thẻ Điểm. */}
                  <span className="badge inline-flex h-6 shrink-0 items-center rounded-md border border-border-strong px-2 text-xs font-semibold tabular-nums">
                    −{formatNumber(deduction)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Collapsible.Content>
      </Panel>
    </Collapsible.Root>
  );
}

export function LabPage({ role }: { role: Role }) {
  const { labId = '' } = useParams();
  return <LabPageView key={labId} labId={labId} role={role} />;
}

function LabPageView({ labId, role }: { labId: string; role: Role }) {
  const labPath = `/labs/${encodeURIComponent(labId)}`;
  const { resource, retry, retrying } = useResource<{ lab: Lab }>(
    labPath,
    true,
    undefined,
    {
      keepDataOnRefreshError: true,
      queueRefresh: true,
    },
  );
  const lab = resource.state === 'ready' ? resource.data.lab : undefined;
  const student = lab !== undefined && role === 'student';
  const { classes, invalidateLabs } = useCatalog();
  function refreshLabSummary() {
    if (student) invalidateLabs(lab.classId);
  }
  const marks = useResource<MyMark>(
    `${labPath}/marks/mine`,
    true,
    student ? undefined : null,
  );
  const history = useHistory(labId, {
    enabled: student,
    onMarksChanged: marks.retry,
    onLabSummaryChanged: refreshLabSummary,
  });
  const record =
    marks.resource.state === 'ready' ? marks.resource.data : undefined;
  const now = useMinuteClock(lab?.deadline);
  const phase =
    lab &&
    (record?.published
      ? 'closed'
      : effectiveLabPhase(lab.phase, lab.deadline, now));
  const visibleLab =
    lab && phase && phase !== lab.phase ? { ...lab, phase } : lab;
  // Extensions have no submission event. Recheck at the old deadline and on return.
  useRefreshOnFocus(retry);
  const elapsed = student && !record?.published && phase === 'closed';
  useEffect(() => {
    if (!elapsed) return;
    if (lab?.phase === 'open') retry();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') retry();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [elapsed, lab?.phase, lab?.deadline, retry]);
  const owner = classes.find(
    ({ list }) =>
      list.state === 'ready' && list.labs.some(({ id }) => id === labId),
  );
  const knownTitle =
    owner?.list.state === 'ready'
      ? owner.list.labs.find(({ id }) => id === labId)?.title
      : undefined;
  let title = lab?.title ?? knownTitle ?? 'Chưa có lab';
  let action;
  let body;
  if (resource.state === 'loading') {
    title = knownTitle ?? 'Đang tải lab';
    body = <LabSkeleton />;
  }
  if (resource.state === 'error') {
    const { problem } = resource;
    const forbidden = problem.status === 403;
    const notFound = problem.status === 404;
    title = 'Không tải được lab';
    if (forbidden) title = 'Không có quyền xem lab này';
    if (notFound) title = 'Không tìm thấy lab';
    body = (
      <ErrorScreen
        code={problem.status ? String(problem.status) : '!'}
        title={title}
        problem={problem}
        primary={
          forbidden || notFound ? (
            <Button asChild icon={<House className="icon" aria-hidden />}>
              <Link to="/">Về Lớp học</Link>
            </Button>
          ) : (
            <Button
              onClick={retry}
              loading={retrying}
              icon={<RotateCw className="icon" aria-hidden />}
            >
              {retrying ? 'Đang tải…' : 'Thử lại'}
            </Button>
          )
        }
        secondary={
          forbidden || notFound ? undefined : (
            <Button
              asChild
              variant="ghost"
              icon={<House className="icon" aria-hidden />}
            >
              <Link to="/">Về Lớp học</Link>
            </Button>
          )
        }
      />
    );
  }
  if (resource.state === 'ready') {
    if (!visibleLab) body = <EmptyState title="Chưa có lab" />;
    else if (!student)
      body = <EmptyState title="Chưa có nội dung quản lý lab" />;
    else {
      action = <SubmitDialog lab={visibleLab} submitted={history.retry} />;
      const submissions = (
        <SubmissionHistory
          key="submissions"
          lab={visibleLab}
          history={history}
          emptyAction={
            <SubmitDialog
              lab={visibleLab}
              submitted={history.retry}
              label="Nộp bài đầu tiên"
              variant="outline"
            />
          }
        />
      );
      const points = (
        <MarksPanel
          key="marks"
          marks={marks}
          onAppealSubmitted={refreshLabSummary}
        />
      );
      body = (
        <>
          <PageColumns asideLabel="Bài nộp" aside={submissions}>
            {record?.published && points}
            <Panel title="Đề bài">
              {visibleLab.contentChangedAt && (
                <p className="mb-3 text-xs text-muted-foreground">
                  Cập nhật lần cuối{' '}
                  <Timestamp iso={visibleLab.contentChangedAt} />
                </p>
              )}
              <Reading>{visibleLab.statement}</Reading>
            </Panel>
            <Constraints
              constraints={visibleLab.constraints}
              collapsible={record?.published === true}
            />
            {!record?.published && points}
          </PageColumns>
        </>
      );
    }
  }
  usePageTitle(title);
  if (resource.state === 'error') return body;
  return (
    <>
      <PageHeader
        title={title}
        reserveMeta
        meta={
          visibleLab ? (
            <LabMeta lab={visibleLab} />
          ) : (
            resource.state === 'loading' && <div aria-hidden className="h-15" />
          )
        }
        action={action}
      />
      {body}
    </>
  );
}

function SkeletonCard({ lines }: { lines: number }) {
  return (
    <div className="surface flex flex-col gap-3 p-5">
      <div className="skeleton-line h-4 w-32" />
      {Array.from({ length: lines }, (_, index) => (
        <div
          key={index}
          className="skeleton-line h-3"
          style={{ width: `${92 - ((index * 17) % 40)}%` }}
        />
      ))}
    </div>
  );
}

/** Khung xương theo hình trang lab, hiện sau 180 ms như `Loading`. */
function LabSkeleton() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 180);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div role="group" aria-label="Đang tải nội dung lab" aria-busy="true">
      {visible && (
        <>
          <p role="status" className="sr-only">
            Đang tải nội dung lab…
          </p>
          <div aria-hidden className="page-columns">
            <div className="flex flex-col gap-6">
              <SkeletonCard lines={5} />
              <SkeletonCard lines={2} />
            </div>
            <SkeletonCard lines={4} />
          </div>
        </>
      )}
    </div>
  );
}

function LabMeta({ lab }: { lab: Lab }) {
  const now = useMinuteClock();
  const phase = labDisplayPhase(lab.phase, lab.deadline, now);
  const hint = formatDeadlineHint(lab.deadline, now, phase);
  return (
    <dl className="lab-facts">
      <div>
        <dt>Trạng thái</dt>
        <dd>
          <PhaseBadge
            phase={lab.phase}
            deadline={lab.deadline}
            className="h-7 px-2.5 text-sm [&_svg]:size-4"
          />
        </dd>
      </div>
      <div>
        <dt>Hạn nộp</dt>
        <dd data-slot="deadline-hint">
          {hint && (
            <span
              className={cn(
                'text-base font-semibold text-foreground',
                phase === 'closing' && 'text-phase-closing-foreground',
              )}
            >
              {hint}
            </span>
          )}
          <Timestamp iso={lab.deadline} precision="minute" />
        </dd>
      </div>
      <div>
        <dt>CPU</dt>
        <dd>
          <span className="tabular-nums">
            {formatNumber(lab.limits.cpuTimeMs / 1000)}
          </span>{' '}
          s
        </dd>
      </div>
      <div>
        <dt>Bộ nhớ</dt>
        <dd>
          <span className="tabular-nums">{lab.limits.memoryMb}</span> MB
        </dd>
      </div>
    </dl>
  );
}
