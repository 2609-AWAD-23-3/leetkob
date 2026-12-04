import { ChevronLeft, Cpu, MemoryStick } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type { Lab, MyMark, Role } from '@/api';
import { useCatalog } from '@/api/catalog';
import { useResource } from '@/api/use-resource';
import { PhaseBadge } from '@/components/badges';
import {
  EmptyState,
  Meta,
  PageColumns,
  PageHeader,
  Panel,
  Reading,
} from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { Loading, Timestamp } from '@/components/status';
import { formatNumber } from '@/lib/format';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { MarksPanel } from './marks-panel';
import { SubmissionHistory } from './submission-history';
import { SubmitDialog } from './submit-dialog';
import { useHistory } from './use-history';

function Constraints({ constraints }: { constraints: Lab['constraints'] }) {
  return (
    <Panel
      title="Ràng buộc"
      side={
        <span className="text-xs text-muted-foreground">trừ trên thang 10</span>
      }
      flush
    >
      {constraints.length === 0 ? (
        <EmptyState title="Chưa có ràng buộc" compact />
      ) : (
        <ul>
          {constraints.map(({ id, text, deduction }) => (
            <li
              key={id}
              className="flex items-start gap-4 border-b px-5 py-3.5 last:border-b-0"
            >
              <code className="mt-0.5 text-xs text-muted-foreground">{id}</code>
              <p className="flex-1 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
                {text}
              </p>
              <span className="inline-flex h-6 items-center rounded-md border border-border-strong bg-muted px-2 text-xs font-semibold text-deduction tabular-nums">
                −{formatNumber(deduction)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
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
  const title = lab?.title ?? knownTitle ?? 'Lab';
  usePageTitle(title);

  let action;
  let body;
  if (resource.state === 'loading') body = <Loading label="Đang tải lab" />;
  if (resource.state === 'error') {
    const { problem } = resource;
    action = problem.status !== 403 && problem.status !== 404 && (
      <Button onClick={retry} loading={retrying}>
        {retrying ? 'Đang tải…' : 'Thử lại'}
      </Button>
    );
    body = (
      <>
        <ProblemAlert problem={problem} />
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
      body = (
        <PageColumns
          asideLabel="Bài nộp và điểm"
          aside={
            <>
              <SubmissionHistory
                lab={visibleLab}
                marks={record}
                history={history}
              />
              <MarksPanel marks={marks} />
            </>
          }
        >
          <Panel title="Đề bài">
            <Reading>{visibleLab.statement}</Reading>
          </Panel>
          <Constraints constraints={visibleLab.constraints} />
        </PageColumns>
      );
    }
  }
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
      <PhaseBadge phase={lab.phase} />
      <Meta label="Hạn nộp">
        <Timestamp iso={lab.deadline} />
      </Meta>
      <span
        className="inline-flex items-center gap-1.5"
        aria-label={`CPU ${formatNumber(lab.limits.cpuTimeMs / 1000)} s`}
      >
        <Cpu className="icon" aria-hidden />
        {formatNumber(lab.limits.cpuTimeMs / 1000)} s
      </span>
      <span
        className="inline-flex items-center gap-1.5"
        aria-label={`Bộ nhớ ${lab.limits.memoryMb} MB`}
      >
        <MemoryStick className="icon" aria-hidden />
        {lab.limits.memoryMb} MB
      </span>
    </>
  );
}
