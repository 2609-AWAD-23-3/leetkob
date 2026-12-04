import { ChevronLeft, Cpu, MemoryStick, Upload } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type { Lab, Role } from '@/api';
import { useCatalog } from '@/api/catalog';
import { useResource } from '@/api/use-resource';
import { Badge, PhaseBadge } from '@/components/badges';
import {
  EmptyState,
  Meta,
  PageColumns,
  PageHeader,
  Panel,
  Reading,
  UnavailableAction,
} from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { Loading, Timestamp } from '@/components/status';
import { formatNumber } from '@/lib/format';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';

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

function StudentPanels() {
  // TODO(T04): Load the student's submissions and marks before showing a count or grade.
  return (
    <>
      <Panel
        title="Bài nộp của tôi"
        footer="Bài nộp cuối cùng trước hạn được tính."
        flush
      >
        <EmptyState title="Chưa có bài nộp" compact />
      </Panel>
      <Panel
        title="Điểm"
        side={<Badge kind="neutral" value="Chưa công bố" />}
        flush
      >
        <EmptyState title="Chưa có điểm" compact>
          Điểm hiện ở đây sau khi TA công bố.
        </EmptyState>
      </Panel>
    </>
  );
}

export function LabPage({ role }: { role: Role }) {
  const { labId = '' } = useParams();
  const { resource, retry, retrying } = useResource<{ lab: Lab }>(
    `/labs/${encodeURIComponent(labId)}`,
  );
  const lab = resource.state === 'ready' ? resource.data.lab : undefined;
  const { classes } = useCatalog();
  const knownTitle = classes
    .flatMap(({ list }) => (list.state === 'ready' ? list.labs : []))
    .find(({ id }) => id === labId)?.title;
  const title = lab?.title ?? knownTitle ?? 'Lab';
  usePageTitle(title);

  if (resource.state === 'loading')
    return (
      <>
        <PageHeader title={title} reserveMeta />
        <Loading key={labId} label="Đang tải lab" />
      </>
    );
  if (resource.state === 'error') {
    const { problem } = resource;
    return (
      <>
        <PageHeader
          title={title}
          reserveMeta
          action={
            problem.status !== 403 &&
            problem.status !== 404 && (
              <Button onClick={retry} loading={retrying}>
                {retrying ? 'Đang tải…' : 'Thử lại'}
              </Button>
            )
          }
        />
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
  if (!lab) return <EmptyState title="Chưa có lab" />;

  return (
    <>
      <PageHeader
        title={lab.title}
        meta={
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
        }
        action={
          role === 'student' && (
            <UnavailableAction
              size="lg"
              className="h-10 px-4"
              icon={<Upload className="icon" aria-hidden />}
            >
              Nộp bài
            </UnavailableAction>
          )
        }
      />
      {role === 'student' ? (
        <PageColumns asideLabel="Bài nộp và điểm" aside={<StudentPanels />}>
          <Panel title="Đề bài">
            <Reading>{lab.statement}</Reading>
          </Panel>
          <Constraints constraints={lab.constraints} />
        </PageColumns>
      ) : (
        <EmptyState title="Chưa có nội dung quản lý lab" />
      )}
    </>
  );
}
