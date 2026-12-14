import { Component, lazy, Suspense, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loading } from '@/components/status';
import { LoginPage } from '@/features/auth/login';
import { ErrorPage } from '@/features/errors/error-page';
import { AppearanceProvider } from '@/theme/appearance';
import { localProblem, sessionExpired } from '@/api';
import { ToastProvider, useToast } from '@/components/toast';
import { AppShell } from './app-shell';
import { CatalogProvider } from '@/api/catalog';
import { allows, appRoutes } from './route-config';
import { SessionProvider, useSession } from './session';
import { VersionLabel } from './version-label';

const UI = import.meta.env.DEV
  ? lazy(() => import('@/features/ui-preview/ui-preview'))
  : undefined;
const RegisterPage = lazy(() =>
  import('@/features/auth/register').then(({ RegisterPage }) => ({
    default: RegisterPage,
  })),
);

class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? (
      <main className="page-shell">
        <ErrorPage status={500} retry={() => window.location.reload()} />
        <footer>
          <VersionLabel />
        </footer>
      </main>
    ) : (
      this.props.children
    );
  }
}

export function App({ preview }: { preview?: ReactNode }) {
  const ui = preview ?? (UI && <UI />);
  return (
    <ErrorBoundary>
      <AppearanceProvider>
        <ToastProvider>
          <Routes>
            {ui && (
              <Route
                path="/_ui"
                element={
                  <Suspense
                    fallback={<Loading label="Đang tải bộ component" />}
                  >
                    <div className="flex min-h-dvh flex-col">
                      {ui}
                      <footer className="border-t px-(--page-padding-x) py-2">
                        <VersionLabel />
                      </footer>
                    </div>
                  </Suspense>
                }
              />
            )}
            <Route
              path="*"
              element={
                <SessionProvider>
                  <SessionRoutes />
                </SessionProvider>
              }
            />
          </Routes>
        </ToastProvider>
      </AppearanceProvider>
    </ErrorBoundary>
  );
}

function SessionRoutes() {
  const { token, endReason, resource, retry, logout, leaving, logoutProblem } =
    useSession();
  const location = useLocation();
  const toast = useToast();
  const shownNotice = useRef<typeof endReason>(undefined);
  useEffect(() => {
    if (token) {
      shownNotice.current = undefined;
      return;
    }
    if (location.pathname !== '/login' || leaving) return;
    const notice = endReason ?? (sessionExpired() ? 'expired' : undefined);
    if (!notice || shownNotice.current === notice) return;
    shownNotice.current = notice;
    if (notice === 'logout') toast('Đã đăng xuất');
    else if (notice === 'password-changed')
      toast('Đã đổi mật khẩu. Hãy đăng nhập lại.');
    else toast(localProblem('unauthenticated', 'Phiên đăng nhập đã hết', 401));
  }, [endReason, leaving, location.pathname, toast, token]);
  if (location.pathname === '/login')
    return <LoginPage signedIn={token !== null} version={<VersionLabel />} />;
  if (location.pathname === '/register')
    return (
      <Suspense
        fallback={
          <main className="page-shell">
            <Loading label="Đang tải đăng ký" />
          </main>
        }
      >
        <RegisterPage signedIn={token !== null} version={<VersionLabel />} />
      </Suspense>
    );
  if (!token && leaving)
    return (
      <main className="page-shell">
        <Loading label="Đang đăng xuất" />
      </main>
    );
  if (!token)
    return (
      <Navigate
        to="/login"
        replace
        {...(endReason !== 'logout' &&
          endReason !== 'password-changed' && {
            state: {
              from: location.pathname + location.search + location.hash,
            },
          })}
      />
    );
  if (resource.state === 'loading')
    return (
      <main className="page-shell">
        <Loading label="Đang tải phiên" />
      </main>
    );
  if (resource.state === 'error')
    return (
      <main className="page-shell">
        <ErrorPage status={500} problem={resource.problem} retry={retry} />
        <footer>
          <VersionLabel />
        </footer>
      </main>
    );

  const me = resource.data;
  const role = me.user.role;
  return (
    <CatalogProvider key={me.user.id} me={me}>
      <Routes>
        <Route
          element={
            <AppShell
              user={me.user}
              logout={() => void logout()}
              leaving={leaving}
              {...(logoutProblem && { logoutProblem })}
            />
          }
        >
          {appRoutes.map((route) => (
            <Route
              key={route.path}
              path={route.path}
              element={
                allows(route, role) ? (
                  route.page(role)
                ) : (
                  <ErrorPage status={403} />
                )
              }
            />
          ))}
        </Route>
      </Routes>
    </CatalogProvider>
  );
}
