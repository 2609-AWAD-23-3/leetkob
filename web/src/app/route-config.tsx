import { BookOpen, KeyRound, UsersRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { lazy } from 'react';
import type { Role } from '@/api';
import { ErrorPage } from '@/features/errors/error-page';

const loadClasses = () => import('@/features/classes/classes');
const ClassPage = lazy(() =>
  loadClasses().then(({ ClassPage }) => ({ default: ClassPage })),
);
const HomePage = lazy(() =>
  loadClasses().then(({ HomePage }) => ({ default: HomePage })),
);
const PlaceholderPage = lazy(() =>
  loadClasses().then(({ PlaceholderPage }) => ({ default: PlaceholderPage })),
);
const LabPage = lazy(() =>
  import('@/features/lab/lab').then(({ LabPage }) => ({ default: LabPage })),
);

const loadReview = () => import('@/features/review/review');
const ReviewQueuePage = lazy(() =>
  loadReview().then(({ ReviewQueuePage }) => ({ default: ReviewQueuePage })),
);
const ReviewItemPage = lazy(() =>
  loadReview().then(({ ReviewItemPage }) => ({ default: ReviewItemPage })),
);

type AppRoute = {
  path: string;
  roles?: readonly Role[];
  menu?: { label: string; icon: LucideIcon };
  breadcrumb?: string;
  page: (role: Role) => React.ReactNode;
};

export const appRoutes: readonly AppRoute[] = [
  {
    path: '/',
    menu: { label: 'Lớp học', icon: BookOpen },
    page: (role) => <HomePage role={role} />,
  },
  { path: '/classes/:classId', page: (role) => <ClassPage role={role} /> },
  {
    path: '/labs/:labId',
    roles: ['student', 'TA'],
    page: (role) => <LabPage role={role} />,
  },
  {
    path: '/labs/:labId/review',
    roles: ['TA'],
    breadcrumb: 'Hàng đợi review',
    page: () => <ReviewQueuePage />,
  },
  {
    path: '/review-items/:itemId',
    roles: ['TA'],
    breadcrumb: 'Chi tiết review',
    page: () => <ReviewItemPage />,
  },
  {
    path: '/join',
    roles: ['student'],
    menu: { label: 'Vào lớp', icon: KeyRound },
    page: () => (
      <PlaceholderPage
        title="Vào lớp"
        empty="Chưa mở chức năng vào lớp"
        action="Vào lớp"
      />
    ),
  },
  {
    path: '/ta-accounts',
    roles: ['admin'],
    menu: { label: 'Tài khoản TA', icon: UsersRound },
    page: () => (
      <PlaceholderPage
        title="Tài khoản TA"
        empty="Chưa có tài khoản TA"
        action="Tạo tài khoản TA"
      />
    ),
  },
  { path: '*', page: () => <ErrorPage status={404} /> },
];

export function allows(route: AppRoute, role: Role) {
  return route.roles?.includes(role) ?? true;
}
