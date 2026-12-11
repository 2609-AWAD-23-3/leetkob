import { ChevronLeft } from 'lucide-react';
import { Collapsible } from 'radix-ui';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Lab, MyMark, Role } from '@/api';
import { useCatalog } from '@/api/catalog';
import { useResource } from '@/api/use-resource';
import { DeductionBadge, PhaseBadge } from '@/components/badges';
import {
  EmptyState,
  Meta,
  PageColumns,
  PageHeader,
  Panel,
  Reading,
} from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { DeadlineHint, Loading } from '@/components/status';
import { formatNumber } from '@/lib/format';
import { usePageTitle } from '@/lib/page-title';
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
              <Button variant="ghost" size="sm">
                {expanded ? 'Thu gọn ràng buộc' : 'Hiện ràng buộc'}
              </Button>
            </Collapsible.Trigger>
          ) : (
            <span className="text-xs text-muted-foreground">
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
                  className="flex items-start gap-4 border-b px-5 py-3.5 last:border-b-0"
                >
                  <code className="mt-0.5 text-xs text-muted-foreground">
                    {id}
                  </code>
                  <p className="flex-1 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
                    {text}
                  </p>
                  <DeductionBadge amount={deduction} />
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
  const { resource, retry, retrying } = useResource<{ lab: Lab }>(labPath);
  const lab = resource.state === 'ready' ? resource.data.lab : undefined;
  const student = lab !== undefined && role === 'student';
  const marks = useResource<MyMark>(
    `${labPath}/marks/mine`,
    true,
    student ? undefined : null,
  );
  const history = useHistory(labId, marks.retry, student);
  const record =
    marks.resource.state === 'ready' ? marks.resource.data : undefined;
  const visibleLab =
    lab && record?.published ? { ...lab, phase: 'closed' as const } : lab;
  const { classes } = useCatalog();
  const knownTitle = classes
    .flatMap(({ list }) => (list.state === 'ready' ? list.labs : []))
    .find(({ id }) => id === labId)?.title;
  let title = lab?.title ?? knownTitle ?? 'Chưa có lab';
  let action;
  let body;
  if (resource.state === 'loading') {
    title = knownTitle ?? 'Đang tải lab';
    body = <Loading label="Đang tải nội dung lab" />;
  }
  if (resource.state === 'error') {
    const { problem } = resource;
    const forbidden = problem.status === 403;
    const notFound = problem.status === 404;
    title = 'Không tải được lab';
    if (forbidden) title = 'Không có quyền xem lab này';
    if (notFound) title = 'Không tìm thấy lab';
    body = (
      <>
        <ProblemAlert
          problem={problem}
          action={
            !forbidden &&
            !notFound && (
              <Button size="sm" onClick={retry} loading={retrying}>
                {retrying ? 'Đang tải…' : 'Thử lại'}
              </Button>
            )
          }
        />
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
        />
      );
      const points = <MarksPanel key="marks" marks={marks} />;
      body = (
        <PageColumns
          asideLabel="Bài nộp và điểm"
          aside={
            record?.published ? [points, submissions] : [submissions, points]
          }
        >
          <Panel title="Đề bài">
            <Reading>{visibleLab.statement}</Reading>
          </Panel>
          <Constraints
            constraints={visibleLab.constraints}
            collapsible={record?.published === true}
          />
        </PageColumns>
      );
    }
  }
  usePageTitle(title);
  return (
    <>
      <PageHeader
        title={title}
        reserveMeta
        meta={visibleLab && <LabMeta lab={visibleLab} />}
        action={action}
      />
      {body}
    </>
  );
}

function LabMeta({ lab }: { lab: Lab }) {
  return (
    <>
      <PhaseBadge phase={lab.phase} deadline={lab.deadline} />
      <Meta label="Hạn nộp">
        <DeadlineHint deadline={lab.deadline} phase={lab.phase} />
      </Meta>
      <Meta label="CPU">
        <span className="tabular-nums">
          {formatNumber(lab.limits.cpuTimeMs / 1000)}
        </span>{' '}
        s
      </Meta>
      <Meta label="Bộ nhớ">
        <span className="tabular-nums">{lab.limits.memoryMb}</span> MB
      </Meta>
    </>
  );
}
