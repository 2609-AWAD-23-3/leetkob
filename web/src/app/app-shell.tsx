import { ChevronRight, PanelLeft } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import {
  Link,
  matchPath,
  Outlet,
  useLocation,
  useMatch,
} from 'react-router-dom';
import type { Problem, User } from '@/api';
import { ProblemAlert } from '@/components/problem-alert';
import { ClassNamesAlert } from '@/features/classes/class-names-alert';
import { Loading } from '@/components/status';
import { errorPageTitle } from '@/features/errors/error-page';
import { useAppearance } from '@/theme/appearance';
import { Button } from '@/ui/button';
import { AppBackground } from '@/components/backgrounds';
import { AppSidebar } from './app-sidebar';
import { classLabel, useCatalog } from '@/api/catalog';
import { CommandPalette } from './command-palette';
import { allows, appRoutes } from './route-config';
import { VersionLabel } from './version-label';

const wide = '(min-width: 768px)';

function Breadcrumbs({ role }: { role: User['role'] }) {
  const { classes } = useCatalog();
  const { pathname } = useLocation();
  const labId = useMatch('/labs/:labId/*')?.params.labId;
  const classId = useMatch('/classes/:classId/*')?.params.classId;
  const entry = classes.find(
    ({ id, list }) =>
      id === classId ||
      (labId &&
        list.state === 'ready' &&
        list.labs.some((lab) => lab.id === labId)),
  );
  const lab =
    entry?.list.state === 'ready' &&
    entry.list.labs.find(({ id }) => id === labId);
  const route = appRoutes.find(
    ({ path }) => path !== '*' && matchPath(path, pathname),
  );
  const forbidden = route !== undefined && !allows(route, role);
  const showLab = labId && !forbidden;
  const className = entry ? classLabel(entry) : classId;
  const label = forbidden
    ? errorPageTitle(403)
    : route
      ? (className ?? route.breadcrumb ?? route.menu?.label)
      : errorPageTitle(404);
  if (!showLab && !label) return null;

  return (
    <>
      <span aria-hidden className="mr-1 h-4 border-l" />
      <nav aria-label="Đường dẫn" className="min-w-0">
        <ol className="flex items-center gap-2 text-sm">
          {showLab ? (
            <>
              <li className="min-w-0 truncate text-muted-foreground">
                <Link
                  to={entry ? `/classes/${encodeURIComponent(entry.id)}` : '/'}
                  className="hover:underline"
                >
                  {className ?? 'Lớp học'}
                </Link>
              </li>
              <li>
                <ChevronRight
                  aria-hidden
                  className="size-3.5 text-muted-foreground"
                />
              </li>
              <li className="min-w-0 truncate" aria-current="page">
                {lab ? lab.title : 'Lab'}
              </li>
            </>
          ) : (
            <li className="min-w-0 truncate" aria-current="page">
              {label}
            </li>
          )}
        </ol>
      </nav>
    </>
  );
}

export function AppShell({
  user,
  logout,
  leaving,
  logoutProblem,
}: {
  user: User;
  logout: () => void;
  leaving: boolean;
  logoutProblem?: Problem;
}) {
  const appearance = useAppearance();
  const activeLab = useMatch('/labs/:labId')?.params.labId;
  const isClassPage = useMatch('/classes/:classId') !== null;
  const { namesError, retryNames, retryingNames } = useCatalog();
  const [open, setOpen] = useState(() => matchMedia(wide).matches);
  useEffect(() => {
    const media = matchMedia(wide);
    const resize = (event: MediaQueryListEvent) => setOpen(event.matches);
    function onKey(event: KeyboardEvent) {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== 'b'
      )
        return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]'))
        return;
      event.preventDefault();
      if (!event.repeat) setOpen((value) => !value);
    }
    media.addEventListener('change', resize);
    window.addEventListener('keydown', onKey);
    return () => {
      media.removeEventListener('change', resize);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <CommandPalette
      appearance={appearance}
      onLogout={logout}
      sidebarOpen={open}
    >
      {(search) => (
        <div className="flex min-h-dvh gap-2 pl-2">
          <AppBackground />
          <a className="skip-link" href="#main-content">
            Bỏ qua tới nội dung
          </a>
          <AppSidebar
            user={user}
            open={open}
            search={search}
            logout={logout}
            leaving={leaving}
            activeLab={activeLab}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="h-14 shrink-0 border-b">
              <div className="content-row flex h-full items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="-ml-1 size-7"
                  aria-label="Thu gọn hoặc mở sidebar"
                  aria-expanded={open}
                  aria-controls="sidebar"
                  onClick={() => setOpen((value) => !value)}
                >
                  <PanelLeft className="icon" aria-hidden />
                </Button>
                <Breadcrumbs role={user.role} />
              </div>
            </header>
            <main id="main-content" className="page-shell" tabIndex={-1}>
              {logoutProblem && <ProblemAlert problem={logoutProblem} />}
              {namesError && !(user.role === 'admin' && isClassPage) && (
                <ClassNamesAlert
                  problem={namesError}
                  retry={retryNames}
                  retrying={retryingNames}
                />
              )}
              <Suspense fallback={<Loading label="Đang tải trang" />}>
                <Outlet />
              </Suspense>
            </main>
            <footer className="border-t py-2">
              <div className="content-row">
                <VersionLabel />
              </div>
            </footer>
          </div>
        </div>
      )}
    </CommandPalette>
  );
}
