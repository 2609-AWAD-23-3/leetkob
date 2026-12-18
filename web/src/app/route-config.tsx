import {
  BookOpen,
  KeyRound,
  MessageSquareWarning,
  UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { lazy } from 'react';
import { Navigate } from 'react-router-dom';
import type { Role } from '@/api';
import { ErrorPage } from '@/features/errors/error-page';

const loadClasses = () => import('@/features/classes/classes');
const ClassPage = lazy(() =>
  loadClasses().then(({ ClassPage }) => ({ default: ClassPage })),
);
const HomePage = lazy(() =>
  loadClasses().then(({ HomePage }) => ({ default: HomePage })),
);
const LabPage = lazy(() =>
  import('@/features/lab/lab').then(({ LabPage }) => ({ default: LabPage })),
);
const AdminHomePage = lazy(() =>
  import('@/features/staff/admin-home').then(({ AdminHomePage }) => ({
    default: AdminHomePage,
  })),
);
const StaffClassPage = lazy(() =>
  import('@/features/staff/class-page').then(({ StaffClassPage }) => ({
    default: StaffClassPage,
  })),
);
const UserManagementPage = lazy(() =>
  import('@/features/staff/user-management').then(({ UserManagementPage }) => ({
    default: UserManagementPage,
  })),
);
const UserProfilePage = lazy(() =>
  import('@/features/staff/user-management').then(({ UserProfilePage }) => ({
    default: UserProfilePage,
  })),
);
const loadTaLab = () => import('@/features/ta-lab/ta-lab');
const TaLabPage = lazy(() =>
  loadTaLab().then(({ TaLabPage }) => ({ default: TaLabPage })),
);
const LabCreatePage = lazy(() =>
  import('@/features/ta-lab/lab-create').then(({ LabCreatePage }) => ({
    default: LabCreatePage,
  })),
);
const ReviewItemPage = lazy(() =>
  import('@/features/ta-lab/review-item').then(({ ReviewItemPage }) => ({
    default: ReviewItemPage,
  })),
);
const AppealPage = lazy(() =>
  import('@/features/ta-lab/appeal').then(({ AppealPage }) => ({
    default: AppealPage,
  })),
);
const TaAppealInboxPage = lazy(() =>
  import('@/features/ta-lab/appeal-inbox').then(({ TaAppealInboxPage }) => ({
    default: TaAppealInboxPage,
  })),
);
const AccountPage = lazy(() =>
  import('@/features/auth/account').then(({ AccountPage }) => ({
    default: AccountPage,
  })),
);
const MarkPage = lazy(() =>
  import('@/features/ta-lab/mark').then(({ MarkPage }) => ({
    default: MarkPage,
  })),
);
const JoinPage = lazy(() =>
  import('@/features/classes/join').then(({ JoinPage }) => ({
    default: JoinPage,
  })),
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
    page: (role) =>
      role === 'admin' ? <AdminHomePage /> : <HomePage role={role} />,
  },
  {
    path: '/classes/:classId',
    page: (role) =>
      role === 'student' ? (
        <ClassPage role={role} />
      ) : (
        <StaffClassPage role={role} />
      ),
  },
  {
    path: '/classes/:classId/labs/new',
    roles: ['TA'],
    breadcrumb: 'Tạo lab',
    page: () => <LabCreatePage />,
  },
  {
    path: '/labs/:labId',
    roles: ['student', 'TA'],
    page: (role) => (role === 'TA' ? <TaLabPage /> : <LabPage role={role} />),
  },
  { path: '/labs/:labId/:tab', roles: ['TA'], page: () => <TaLabPage /> },
  {
    path: '/labs/:labId/marks/:submissionId',
    roles: ['TA'],
    page: () => <MarkPage />,
  },
  {
    path: '/review-items/:itemId',
    roles: ['TA'],
    breadcrumb: 'Chi tiết review',
    page: () => <ReviewItemPage />,
  },
  {
    path: '/appeals/:appealId',
    roles: ['TA'],
    breadcrumb: 'Khiếu nại',
    page: () => <AppealPage />,
  },
  {
    path: '/ta/appeals',
    roles: ['TA'],
    menu: { label: 'Khiếu nại các lớp', icon: MessageSquareWarning },
    breadcrumb: 'Khiếu nại',
    page: () => <TaAppealInboxPage />,
  },
  {
    path: '/account',
    roles: ['student', 'TA'],
    breadcrumb: 'Tài khoản của tôi',
    page: () => <AccountPage />,
  },
  {
    path: '/join',
    roles: ['student'],
    menu: { label: 'Vào lớp', icon: KeyRound },
    page: () => <JoinPage />,
  },
  {
    path: '/users',
    roles: ['admin'],
    menu: { label: 'Quản lý người dùng', icon: UsersRound },
    page: () => <UserManagementPage />,
  },
  {
    path: '/users/:userId',
    roles: ['admin'],
    breadcrumb: 'Thông tin tài khoản',
    page: () => <UserProfilePage />,
  },
  {
    path: '/ta-accounts',
    roles: ['admin'],
    page: () => <Navigate to="/users" replace />,
  },
  { path: '*', page: () => <ErrorPage status={404} /> },
];

export function allows(route: AppRoute, role: Role) {
  return route.roles?.includes(role) ?? true;
}
