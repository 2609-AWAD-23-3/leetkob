import { BookOpen, KeyRound } from 'lucide-react';
import { useEffect, useEffectEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { LabSummary, Role } from '@/api';
import { classLabel, classTaLabel, useCatalog } from '@/api/catalog';
import type { ClassEntry } from '@/api/catalog';
import { EmptyState, ErrorPanel, PageHeader } from '@/components/layout';
import { ErrorScreen } from '@/components/error-screen';
import { ProblemAlert } from '@/components/problem-alert';
import { Loading } from '@/components/status';
import { Tooltip } from '@/ui/tooltip';
import { groupLabs } from '@/lib/lab-phase';
import { useMinuteClock } from '@/lib/minute-clock';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { ClassNamesAlert } from './class-names-alert';
import { LabGroup, NearestDeadline, SeeAll } from './lab-list';

const closedPreviewLimit = 3;
const classPath = (id: string) => '/classes/' + encodeURIComponent(id);

function useStudentLabRevalidation(enabled: boolean, classId?: string) {
  const { revalidateLabs } = useCatalog();
  const revalidate = useEffectEvent((id?: string) => revalidateLabs(id));
  useEffect(() => {
    if (!enabled) return;
    let cancel: (() => void) | undefined;
    function checkVisible() {
      cancel?.();
      cancel =
        document.visibilityState === 'visible'
          ? revalidate(classId)
          : undefined;
    }
    checkVisible();
    document.addEventListener('visibilitychange', checkVisible);
    return () => {
      document.removeEventListener('visibilitychange', checkVisible);
      cancel?.();
    };
  }, [enabled, classId]);
}

function LabsNotice({ entry }: { entry: ClassEntry }) {
  const { retryLabs } = useCatalog();
  const { id, list } = entry;
  if (
    list.state === 'loading' ||
    (list.state === 'ready' && !list.refreshError)
  )
    return null;
  const retry = (
    <Button
      variant="outline"
      size="sm"
      loading={list.retrying ?? false}
      onClick={() => retryLabs(id)}
    >
      {list.retrying ? 'Đang tải…' : 'Thử lại'}
    </Button>
  );
  if (list.state === 'ready') {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <p role="status">
          <strong>{classLabel(entry)}</strong> · Không cập nhật được, đang hiện
          dữ liệu cũ <code>({list.refreshError?.slug})</code>
        </p>
        {retry}
      </div>
    );
  }
  return (
    <ErrorPanel>
      <h2 className="text-panel-title font-semibold">{classLabel(entry)}</h2>
      <ProblemAlert problem={list.problem} action={retry} />
    </ErrorPanel>
  );
}

/** Thẻ lớp ở trang đầu: tên, số lab theo pha và đường vào trang lớp. */
function ClassCard({
  entry,
  now,
  role,
}: {
  entry: ClassEntry;
  now: number;
  role: Role;
}) {
  const labs = entry.list.state === 'ready' ? entry.list.labs : [];
  const { open, closed, closing, draft } = groupLabs(labs, now);
  const total =
    open.length + closed.length + (role === 'TA' ? draft.length : 0);
  const counts = [
    `${open.length} đang mở`,
    closing > 0 ? `${closing} sắp hết hạn` : null,
    `${closed.length} đã đóng`,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <li className="tile min-h-0 gap-1">
      <h3 className="flex items-start gap-2 text-base font-semibold">
        <BookOpen aria-hidden className="icon mt-1 text-muted-foreground" />
        <Link
          to={classPath(entry.id)}
          className="wrap-anywhere hover:underline"
        >
          {classLabel(entry)}
        </Link>
      </h3>
      <p className="pl-6 text-sm text-muted-foreground">{counts}</p>
      <p className="mt-2 pl-6">
        <SeeAll to={classPath(entry.id)} count={total} />
      </p>
    </li>
  );
}

function useGroups(entries: readonly ClassEntry[], now: number) {
  const names = new Map<string, string>();
  const labs: LabSummary[] = [];
  for (const entry of entries) {
    if (entry.list.state !== 'ready') continue;
    for (const lab of entry.list.labs) {
      names.set(lab.id, classLabel(entry));
      labs.push(lab);
    }
  }
  return {
    ...groupLabs(labs, now),
    classOf: (lab: LabSummary) => names.get(lab.id) ?? lab.classId,
    count: labs.length,
  };
}

function Overview({
  entries,
  role,
  home,
}: {
  entries: readonly ClassEntry[];
  role: Role;
  home: boolean;
}) {
  const now = useMinuteClock();
  const { open, closed, draft, closing, classOf, count } = useGroups(
    entries,
    now,
  );
  const ready = entries.some(({ list }) => list.state === 'ready');
  const byClass = home && entries.length > 1 ? classOf : undefined;
  const closedRows = home ? closed.slice(0, closedPreviewLimit) : closed;
  return (
    <>
      {entries.map((entry) => (
        <LabsNotice key={entry.id} entry={entry} />
      ))}
      {ready && count === 0 && (
        <div className="surface w-full max-w-[36rem]">
          <EmptyState title="Chưa có lab nào">
            {role === 'TA'
              ? 'Mở lớp để tạo lab.'
              : 'Lab hiện ở đây khi lớp mở nhận bài.'}
          </EmptyState>
        </div>
      )}
      <div className="overview-columns">
        {ready && count > 0 && (
          <div>
            <LabGroup
              kind="open"
              labs={open.slice(1)}
              total={open.length}
              now={now}
              classOf={byClass}
              lead={
                open[0] && (
                  <NearestDeadline
                    lab={open[0]}
                    closing={closing}
                    now={now}
                    classOf={byClass}
                  />
                )
              }
              empty={
                <div className="surface">
                  <EmptyState title="Không có lab đang mở" compact>
                    Lab mới hiện ở đây khi TA mở nhận bài.
                  </EmptyState>
                </div>
              }
            />
            {role === 'TA' && (
              <LabGroup kind="draft" labs={draft} now={now} classOf={byClass} />
            )}
          </div>
        )}
        <div>
          {ready && count > 0 && (
            <LabGroup
              kind="closed"
              labs={closedRows}
              total={closed.length}
              now={now}
              classOf={byClass}
              note={
                closedRows.length < closed.length
                  ? `Hiện ${closedRows.length} lab đóng gần nhất. Mở lớp để xem đủ.`
                  : role === 'student'
                    ? 'Điểm hiển thị sau khi TA công bố.'
                    : undefined
              }
            />
          )}
          {home && entries.length > 0 && (
            <section aria-label="Lớp của bạn" className="flex flex-col gap-3">
              <div>
                <h2 className="text-section-title font-semibold tracking-tight">
                  Lớp của bạn
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Mở lớp để xem đủ lab, kể cả lab đóng từ lâu.
                </p>
              </div>
              <ul className="grid gap-4 sm:grid-cols-2">
                {entries.map((entry) => (
                  <ClassCard
                    key={entry.id}
                    entry={entry}
                    now={now}
                    role={role}
                  />
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

export function HomePage({ role }: { role: Role }) {
  const { classes, namesLoading, namesError } = useCatalog();
  useStudentLabRevalidation(role === 'student');
  const waitingForNames =
    (role === 'admin' || classes.length > 0) && namesLoading;
  const waitingForLabs =
    role !== 'admin' && classes.some(({ list }) => list.state === 'loading');
  usePageTitle('Lớp học');
  const summary =
    role !== 'admin' && classes.length > 0
      ? `${classes.length} lớp`
      : undefined;
  return (
    <>
      <PageHeader
        title="Lớp học"
        meta={summary}
        action={
          role === 'student' &&
          classes.length > 0 && (
            <Button asChild icon={<KeyRound className="icon" aria-hidden />}>
              <Link to="/join">Vào lớp</Link>
            </Button>
          )
        }
      />
      {waitingForNames || waitingForLabs ? (
        <Loading label="Đang tải lớp học" />
      ) : role !== 'admin' && classes.length > 0 ? (
        <Overview entries={classes} role={role} home />
      ) : role === 'admin' && namesError ? null : (
        <div className="surface w-full max-w-[36rem]">
          <EmptyState
            title={
              classes.length > 0 ? 'Chọn lớp ở thanh bên' : 'Chưa có lớp nào'
            }
            action={
              role === 'student' && (
                <Button
                  asChild
                  icon={<KeyRound className="icon" aria-hidden />}
                >
                  <Link to="/join">Vào lớp</Link>
                </Button>
              )
            }
          >
            {role === 'student' && 'Lớp học hiện ở đây sau khi bạn vào lớp.'}
          </EmptyState>
        </div>
      )}
    </>
  );
}

export function ClassPage({ role }: { role: Role }) {
  const { classId } = useParams();
  const { classes, namesLoading, namesError, retryNames, retryingNames } =
    useCatalog();
  const entry = classes.find(({ id }) => id === classId);
  const title = entry && classLabel(entry);
  useStudentLabRevalidation(role === 'student' && entry !== undefined, classId);
  usePageTitle(title ?? 'Lớp học');
  if ((role === 'admin' || entry) && namesLoading)
    return (
      <>
        <PageHeader title={title ?? 'Lớp học'} />
        <Loading label="Đang tải lớp" />
      </>
    );
  if (role === 'admin' && namesError)
    return (
      <>
        <PageHeader title="Lớp học" />
        <ClassNamesAlert
          problem={namesError}
          retry={retryNames}
          retrying={retryingNames}
        />
      </>
    );
  if (!entry || !title)
    return (
      <ErrorScreen
        code="404"
        title="Không tìm thấy"
        slug="not-found"
        primary={
          <Button asChild>
            <Link to="/">Về Lớp học</Link>
          </Button>
        }
      />
    );

  const visible =
    entry.list.state === 'ready'
      ? entry.list.labs.filter(
          (lab) => role !== 'student' || lab.phase !== 'draft',
        ).length
      : undefined;
  const labCount = visible === undefined ? undefined : `${visible} lab`;
  const ta = role === 'student' ? classTaLabel(entry) : undefined;
  return (
    <>
      <PageHeader
        title={title}
        meta={
          ta ? (
            <>
              {labCount && <span>{labCount}</span>}
              <Tooltip text={ta}>
                <span tabIndex={0} className="max-w-full truncate font-medium">
                  {ta}
                </span>
              </Tooltip>
            </>
          ) : (
            labCount
          )
        }
      />
      {role !== 'student' ? (
        <EmptyState title="Chưa có nội dung lớp học" />
      ) : entry.list.state === 'loading' ? (
        <Loading label="Đang tải lab của lớp" />
      ) : (
        <Overview entries={[entry]} role={role} home={false} />
      )}
    </>
  );
}
