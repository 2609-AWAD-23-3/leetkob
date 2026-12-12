import { BookOpen, ChevronRight } from 'lucide-react';
import { Collapsible } from 'radix-ui';
import { useEffect, useId } from 'react';
import { Link, NavLink } from 'react-router-dom';
import type { LabSummary, Role } from '@/api';
import { classLabel, classTaLabel } from '@/api/catalog';
import type { ClassEntry } from '@/api/catalog';
import { LabProgress, labProgress } from '@/components/lab-progress';
import { Tooltip } from '@/ui/tooltip';
import { formatDeadlineHint } from '@/lib/format';
import { groupLabs, labDisplayPhase } from '@/lib/lab-phase';
import { useMinuteClock } from '@/lib/minute-clock';
import { cn } from '@/lib/utils';

const closedLimit = 3;
const phaseLabels = {
  open: 'Đang mở',
  closing: 'Sắp hết hạn',
  closed: 'Đã đóng',
  draft: 'Sắp mở',
};

function classInitials(name: string) {
  const [first = '', second = ''] =
    name.normalize().match(/[\p{L}\p{N}]+/gu) ?? [];
  const acronym = first === first.toLocaleUpperCase('vi-VN');
  return (
    acronym && first.length >= 2
      ? first.slice(0, 2)
      : (first[0] ?? '') + (second[0] ?? first[1] ?? '')
  ).toLocaleUpperCase('vi-VN');
}

function LabLinks({ labs, now }: { labs: readonly LabSummary[]; now: number }) {
  return (
    <ul className="flex flex-col gap-0.5">
      {labs.map((lab) => {
        const phase = labDisplayPhase(lab.phase, lab.deadline, now);
        const hint =
          phase === 'draft' ? null : formatDeadlineHint(lab.deadline, now);
        const progress = labProgress(lab, false);
        const detail = [
          lab.title,
          phaseLabels[phase],
          hint,
          progress?.detail,
          phase === 'closed' &&
            lab.mine &&
            !lab.mine.published &&
            'Chưa công bố điểm',
          progress?.pending,
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <li key={lab.id}>
            <Tooltip text={detail} side="right">
              <NavLink
                to={`/labs/${encodeURIComponent(lab.id)}`}
                title={detail}
                aria-label={lab.title}
                className="sidebar-button h-auto min-h-7 items-start py-1.5 leading-tight"
              >
                <span
                  aria-hidden
                  className={cn(
                    'mt-1.5 size-1.5 shrink-0 rounded-full',
                    phase === 'closing'
                      ? 'bg-phase-closing-foreground'
                      : phase === 'open'
                        ? 'bg-phase-open-foreground'
                        : phase === 'draft'
                          ? 'bg-phase-draft-foreground'
                          : 'bg-border-strong',
                  )}
                />
                <div className={cn('min-w-0', progress && 'flex-1')}>
                  <span className="line-clamp-2 wrap-anywhere">
                    {lab.title}
                  </span>
                  {progress ? (
                    <span className="flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                      <LabProgress progress={progress} insideLink />
                      {hint && <span className="min-w-0 truncate">{hint}</span>}
                    </span>
                  ) : hint ? (
                    <span className="block text-xs font-normal text-muted-foreground">
                      {hint}
                    </span>
                  ) : null}
                </div>
              </NavLink>
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}

function ClosedLabs({
  labs,
  activeLab,
  classPath,
  now,
}: {
  labs: readonly LabSummary[];
  activeLab: string | undefined;
  classPath: string;
  now: number;
}) {
  const current = labs.find(({ id }) => id === activeLab);
  const recent = labs.slice(0, closedLimit);
  // Keep the current location visible without expanding the preview.
  if (current && !recent.includes(current)) recent[closedLimit - 1] = current;
  return (
    <Collapsible.Root key={current?.id} defaultOpen={current !== undefined}>
      <Collapsible.Trigger className="sidebar-button sidebar-subhead group h-auto min-h-7 text-xs font-semibold text-muted-foreground">
        <ChevronRight
          aria-hidden
          className="transition-transform group-data-[state=open]:rotate-90"
        />
        Đã đóng ({labs.length})
      </Collapsible.Trigger>
      <Collapsible.Content>
        <LabLinks labs={recent} now={now} />
        <Link
          to={classPath}
          className="sidebar-button h-auto min-h-7 text-xs text-muted-foreground"
        >
          Xem tất cả ({labs.length})
        </Link>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

export function SidebarClassTree({
  entry,
  expanded,
  sidebarOpen,
  onExpand,
  role,
  activeLab,
}: {
  entry: ClassEntry;
  expanded: boolean;
  sidebarOpen: boolean;
  onExpand: () => void;
  role: Role;
  activeLab: string | undefined;
}) {
  const now = useMinuteClock();
  const summaryId = useId();
  // Lab đang xem không bị khu cài đặt ở chân sidebar che mất.
  const ready = entry.list.state === 'ready';
  useEffect(() => {
    if (!activeLab || !expanded || !ready) return;
    // Chỉ cuộn vùng điều hướng của sidebar, không kéo cả trang.
    const frame = window.requestAnimationFrame(() => {
      const nav = document.querySelector<HTMLElement>(
        '#sidebar nav[aria-label="Điều hướng chính"]',
      );
      const item = nav?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!nav || !item) return;
      const box = nav.getBoundingClientRect();
      const row = item.getBoundingClientRect();
      if (row.top >= box.top && row.bottom <= box.bottom - 24) return;
      nav.scrollTop += row.top - box.top - (box.height - row.height) / 2;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeLab, expanded, ready]);
  const title = classLabel(entry);
  const ta = role === 'student' ? classTaLabel(entry) : undefined;
  const classDetail = ta ? `${title} · ${ta}` : title;
  const classPath = `/classes/${encodeURIComponent(entry.id)}`;
  if (!sidebarOpen || entry.list.state !== 'ready') {
    return (
      <Tooltip text={classDetail} side="right">
        <NavLink
          to={classPath}
          title={classDetail}
          aria-label={title}
          className={cn(
            'sidebar-button',
            !sidebarOpen && 'justify-center px-0',
            sidebarOpen && ta && 'h-auto min-h-9 py-1.5',
          )}
        >
          {sidebarOpen ? (
            <>
              <BookOpen aria-hidden />
              {ta ? (
                <span className="min-w-0">
                  <span className="block truncate">{title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {ta}
                  </span>
                </span>
              ) : (
                <span>{title}</span>
              )}
            </>
          ) : (
            <span
              aria-hidden
              className="grid size-7 place-items-center rounded-full border border-sidebar-border bg-sidebar-group text-xs font-semibold"
            >
              {classInitials(title) || classInitials(entry.id)}
            </span>
          )}
        </NavLink>
      </Tooltip>
    );
  }

  const { open, closed, draft, closing } = groupLabs(entry.list.labs, now);
  const showDraft = role !== 'student' && draft.length > 0;
  // Cùng quy ước với trang đầu: "đang mở" gồm cả lab sắp hết hạn.
  const summary = [
    `${open.length} đang mở`,
    closing > 0 ? `${closing} sắp hết hạn` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Collapsible.Root open={expanded} onOpenChange={onExpand}>
      <div className="sidebar-button h-auto min-h-9 items-stretch gap-0 p-0">
        <Tooltip text={classDetail} side="right">
          <NavLink
            to={classPath}
            title={classDetail}
            aria-label={title}
            aria-describedby={summaryId}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-md py-1.5 pr-1 pl-2 focus-visible:-outline-offset-2"
          >
            <BookOpen aria-hidden className="icon" />
            <div className="min-w-0">
              <span className="line-clamp-2 font-semibold wrap-anywhere">
                {title}
              </span>
              <span
                id={summaryId}
                className="block text-xs font-normal text-muted-foreground"
              >
                {summary}
                {ta && <span className="block truncate">{ta}</span>}
              </span>
            </div>
          </NavLink>
        </Tooltip>
        {(open.length > 0 || closed.length > 0 || showDraft) && (
          <Collapsible.Trigger
            aria-label={'Thu gọn hoặc mở lab của ' + title}
            className="grid w-8 shrink-0 place-items-center rounded-md focus-visible:-outline-offset-2"
          >
            <ChevronRight
              aria-hidden
              className={cn(
                'size-4 transition-transform',
                expanded && 'rotate-90',
              )}
            />
          </Collapsible.Trigger>
        )}
      </div>
      <Collapsible.Content className="mt-1 ml-4 space-y-1 border-l border-sidebar-border pl-2">
        {open.length > 0 && (
          <div>
            <p className="px-2 py-1 text-xs font-medium text-muted-foreground">
              Đang mở
            </p>
            <LabLinks labs={open} now={now} />
          </div>
        )}
        {showDraft && (
          <div>
            <p className="px-2 py-1 text-xs font-medium text-muted-foreground">
              Sắp mở
            </p>
            <LabLinks labs={draft} now={now} />
          </div>
        )}
        {closed.length > 0 && (
          <ClosedLabs
            labs={closed}
            activeLab={activeLab}
            classPath={classPath}
            now={now}
          />
        )}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
