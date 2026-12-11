import {
  BookOpen,
  ChevronRight,
  ChevronsUpDown,
  LogOut,
  Moon,
  Sun,
  Type,
} from 'lucide-react';
import { Collapsible, DropdownMenu } from 'radix-ui';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import type { User } from '@/api';
import { BrandMark, BrandWord } from '@/components/brand';
import { cn } from '@/lib/utils';
import { fontLabel, useAppearance } from '@/theme/appearance';
import { DisplayMenu } from '@/theme/display-menu';
import { Button } from '@/ui/button';
import { classLabel, useCatalog } from '@/api/catalog';
import type { ClassEntry } from '@/api/catalog';
import { allows, appRoutes } from './route-config';

function ClassTree({
  entry,
  expanded,
  sidebarOpen,
  onExpand,
}: {
  entry: ClassEntry;
  expanded: boolean;
  sidebarOpen: boolean;
  onExpand: () => void;
}) {
  const title = classLabel(entry);
  const classPath = `/classes/${encodeURIComponent(entry.id)}`;
  if (!sidebarOpen || entry.list.state !== 'ready')
    return (
      <NavLink to={classPath} title={title} className="sidebar-button">
        <BookOpen aria-hidden />
        <span className={cn(!sidebarOpen && 'sr-only')}>{title}</span>
      </NavLink>
    );

  return (
    <Collapsible.Root open={expanded} onOpenChange={onExpand}>
      <div className="sidebar-button gap-0 p-0">
        <NavLink
          to={classPath}
          className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-md pl-2 pr-1"
          title={title}
        >
          <BookOpen aria-hidden className="icon" />
          <span className="truncate">{title}</span>
        </NavLink>
        <Collapsible.Trigger
          aria-label={'Thu gọn hoặc mở lab của ' + title}
          className="grid h-full w-8 shrink-0 place-items-center rounded-md"
        >
          <ChevronRight
            aria-hidden
            className={cn(
              'size-4 transition-transform',
              expanded && 'rotate-90',
            )}
          />
        </Collapsible.Trigger>
      </div>
      <Collapsible.Content>
        <ul className="mx-3.5 flex flex-col gap-1 border-l border-sidebar-border px-2.5 py-0.5">
          {entry.list.labs.map(({ id, title: labTitle }) => (
            <li key={id}>
              <NavLink
                to={`/labs/${encodeURIComponent(id)}`}
                className="sidebar-button h-7"
                title={labTitle}
              >
                <span>{labTitle}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

export function AppSidebar({
  user,
  open,
  search,
  logout,
  leaving,
  activeLab,
}: {
  user: User;
  open: boolean;
  search: ReactNode;
  logout: () => void;
  leaving: boolean;
  activeLab: string | undefined;
}) {
  const appearance = useAppearance();
  const { classes } = useCatalog();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const dark = appearance.theme === 'dark';
  const ThemeIcon = dark ? Sun : Moon;
  const initials = user.displayName
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

  return (
    <aside
      id="sidebar"
      data-open={open}
      className={cn(
        'sticky top-2 flex h-[calc(100dvh-1rem)] shrink-0 flex-col gap-2 overflow-hidden rounded-lg border border-sidebar-border bg-sidebar p-2 text-sidebar-foreground shadow-(--shadow-card) transition-[width]',
        open ? 'w-60' : 'w-14',
      )}
    >
      <Link
        to="/"
        className="flex h-12 shrink-0 items-center gap-2 overflow-hidden rounded-md p-0.5"
        aria-label="LeeTKOB"
      >
        <BrandMark />
        {open && (
          <span className="flex flex-col leading-tight">
            <BrandWord />
            <span className="text-xs text-muted-foreground">Chấm lab C++</span>
          </span>
        )}
      </Link>
      {search}
      <nav aria-label="Điều hướng chính" className="flex-1 overflow-y-auto">
        {appRoutes
          .filter((route) => route.menu && allows(route, user.role))
          .map(({ path, menu }) => {
            if (!menu) return null;
            const Icon = menu.icon;
            return (
              <div key={path} className={cn(path === '/' && 'mt-2')}>
                <NavLink
                  to={path}
                  end
                  title={menu.label}
                  className={
                    path === '/' && open
                      ? 'sidebar-button text-xs font-medium text-muted-foreground'
                      : 'sidebar-button'
                  }
                >
                  {!(path === '/' && open) && <Icon aria-hidden />}
                  <span className={cn(!open && 'sr-only')}>{menu.label}</span>
                </NavLink>
                {path === '/' && (
                  <ul className="flex flex-col gap-0.5">
                    {classes.map((entry, index) => {
                      const byRoute =
                        index === 0 ||
                        (entry.list.state === 'ready' &&
                          entry.list.labs.some(({ id }) => id === activeLab));
                      return (
                        <li key={entry.id}>
                          <ClassTree
                            entry={entry}
                            sidebarOpen={open}
                            expanded={expanded[entry.id] ?? byRoute}
                            onExpand={() => {
                              setExpanded((current) => ({
                                ...current,
                                [entry.id]: !(current[entry.id] ?? byRoute),
                              }));
                            }}
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
      </nav>
      <div className="sidebar-tools" data-open={open}>
        <div>
          <Button
            variant="ghost"
            size="icon"
            className={open ? 'size-8' : undefined}
            aria-label={dark ? 'Bật giao diện sáng' : 'Bật giao diện tối'}
            onClick={appearance.toggleTheme}
          >
            <ThemeIcon aria-hidden className="icon" />
          </Button>
        </div>
        <div>
          <Button
            variant="ghost"
            size={open ? 'sm' : 'icon'}
            className={
              open
                ? 'h-auto min-h-8 w-full shrink gap-0.5 px-1 text-xs whitespace-normal'
                : undefined
            }
            aria-label={`Đổi font (hiện tại: ${fontLabel[appearance.font]})`}
            title={fontLabel[appearance.font]}
            onClick={appearance.cycleFont}
          >
            {open && <Type className="icon" aria-hidden />}
            <span>
              Aa
              {open &&
                ' ' +
                  { mono: 'Mono', sans: 'Sans', serif: 'Serif' }[
                    appearance.font
                  ]}
            </span>
          </Button>
        </div>
        <div>
          <DisplayMenu showLabel={open} />
        </div>
      </div>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          className="sidebar-button h-12 pl-0.5"
          aria-label={`Tài khoản ${user.displayName}`}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border-strong bg-muted text-xs text-muted-foreground">
            {initials}
          </span>
          {open && (
            <>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{user.displayName}</span>
                <span
                  className="text-xs text-muted-foreground"
                  title={user.role}
                >
                  {user.role === 'student' ? 'Sinh viên' : user.role}
                </span>
              </span>
              <ChevronsUpDown aria-hidden />
            </>
          )}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            side="top"
            align="start"
            sideOffset={8}
            className="raised-surface z-50 min-w-44 rounded-lg p-1 text-sm"
          >
            <DropdownMenu.Item
              disabled={leaving}
              onSelect={logout}
              className="menu-option flex cursor-pointer items-center gap-2 px-3 py-2"
            >
              <LogOut className="icon" aria-hidden />
              {leaving ? 'Đang đăng xuất…' : 'Đăng xuất'}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </aside>
  );
}
