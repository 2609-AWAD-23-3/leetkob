import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { MarksPanel } from '@/features/lab/marks-panel';
import { readToken, saveToken } from '@/api';
import type {
  CountedSubmission,
  Lab,
  LabSummary,
  MyMark,
  Role,
  StudentLabStatus,
  Submission,
  SubmissionEvent,
  SubmissionSummary,
} from '@/api';
import { App } from '@/app/app';
import { CommandPalette, usePaletteItems } from '@/app/command-palette';
import { NearestDeadline } from '@/features/classes/lab-list';

vi.mock('@/app/route-config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/app/route-config')>();
  return {
    ...actual,
    appRoutes: actual.appRoutes.map((route) =>
      route.path === '/review-items/:itemId'
        ? { ...route, page: () => <h1>Mục review</h1> }
        : route,
    ),
  };
});

const deadline = '2026-12-15T16:59:00.000Z';
const lab: Lab = {
  id: 'dem-tu',
  title: 'Đếm từ',
  classId: 'lop-1',
  statement: 'Đọc <đầu vào> và in từ.',
  opensAt: '2026-12-01T01:00:00.000Z',
  deadline,
  phase: 'open',
  limits: { cpuTimeMs: 1000, memoryMb: 256 },
  constraints: [{ id: 'C1', text: 'Không dùng std::map.', deduction: 3 }],
};
const notFound = () => new Response(null, { status: 404 });
function catalogLab(
  mine: Partial<StudentLabStatus> = {},
  publishedAt: string | null = null,
): LabSummary {
  const { id, classId, title, opensAt } = lab;
  return {
    id,
    classId,
    title,
    opensAt,
    createdAt: opensAt,
    deadline: new Date(Date.now() + 86_400_000).toISOString(),
    phase: publishedAt ? 'closed' : 'open',
    publishedAt,
    mine: {
      submitted: false,
      lastStatus: null,
      lastVerdict: null,
      counted: null,
      published: publishedAt !== null,
      score: null,
      pendingAppeals: 0,
      ...mine,
    },
  };
}

function eventFixture(
  submissions: SubmissionSummary[] = [],
  counted: CountedSubmission | null = null,
) {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const send = ({ type, data }: SubmissionEvent) => {
    controller.enqueue(
      new TextEncoder().encode(
        `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`,
      ),
    );
  };
  const stream = new ReadableStream<Uint8Array>({
    start(target) {
      controller = target;
    },
  });
  send({ type: 'snapshot', data: { labId: lab.id, submissions, counted } });
  return {
    response: new Response(stream, {
      headers: { 'content-type': 'text/event-stream; charset=utf-8' },
    }),
    send,
    close: () => controller.close(),
  };
}
function signedIn({
  role = 'student',
  version = notFound,
  labResponse = () => Response.json({ lab }),
  classResponse = notFound,
  labsResponse = () => Response.json({ labs: [lab] }),
  memberships = ['lop-1'],
  fallback = notFound,
  logoutResponse = () => new Response(null, { status: 204 }),
  nextRole = role,
}: {
  role?: Role;
  version?: () => Response;
  labResponse?: () => Response | Promise<Response>;
  classResponse?: () => Response | Promise<Response>;
  labsResponse?: () => Response | Promise<Response>;
  memberships?: string[];
  fallback?: (path: string, init?: RequestInit) => Response | Promise<Response>;
  logoutResponse?: () => Response | Promise<Response>;
  nextRole?: Role;
} = {}) {
  let user = {
    id: 'u1',
    username: 'sinhvien.a',
    displayName: 'Sinh viên A',
    role,
  };
  const mock = vi.fn(async (path: string, init?: RequestInit) => {
    switch (path) {
      case '/auth/me':
        return Response.json({
          user,
          memberships: memberships.map((classId) => ({
            userId: 'u1',
            classId,
            role: user.role,
          })),
        });
      case '/auth/login':
        user = { ...user, role: nextRole };
        return Response.json({ accessToken: 'restored', user });
      case '/auth/logout':
        return logoutResponse();
      case '/classes':
        return classResponse();
      case '/classes/lop-1/labs':
        return labsResponse();
      case '/labs/dem-tu':
        return labResponse();
      case '/version':
        return version();
      default:
        if (path === '/labs/dem-tu/submissions/mine' && fallback === notFound)
          return Response.json({
            submissions: [],
            nextCursor: null,
            counted: null,
          });
        if (path === '/labs/dem-tu/marks/mine' && fallback === notFound)
          return Response.json({ labId: 'dem-tu', published: false });
        if (
          path === '/labs/dem-tu/submissions/mine/events' &&
          fallback === notFound
        )
          return eventFixture().response;
        return fallback(path, init);
    }
  });
  saveToken('fixture');
  vi.stubGlobal('fetch', mock);
  return mock;
}

function LocationProbe() {
  const { pathname, search, hash, state } = useLocation();
  return (
    <output hidden data-testid="route" data-from={state?.from}>
      {pathname + search + hash}
    </output>
  );
}

function at(path: string, observeLocation = false) {
  return render(
    <MemoryRouter basename="/app/" initialEntries={[`/app${path}`]}>
      <App />
      {observeLocation && <LocationProbe />}
    </MemoryRouter>,
  );
}

it('route khác vai trò trả 403 và không gọi API lab với admin', async () => {
  const fetch = signedIn({ role: 'admin' });
  at('/labs/dem-tu');
  expect(
    await screen.findByRole('heading', {
      name: 'Không có quyền xem trang này',
    }),
  ).toBeVisible();
  const path = screen.getByRole('navigation', { name: 'Đường dẫn' });
  expect(
    within(path).getByText('Không có quyền xem trang này'),
  ).toHaveAttribute('aria-current', 'page');
  expect(within(path).queryByText('Lab')).not.toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Quản lý người dùng' }),
  ).toBeVisible();
  expect(
    screen.queryByRole('link', { name: 'Vào lớp' }),
  ).not.toBeInTheDocument();
  expect(fetch.mock.calls.map(([url]) => url)).not.toContain('/labs/dem-tu');
});

it('breadcrumb 403 không hiện tên màn TA khi sinh viên mở thẳng URL', async () => {
  signedIn();
  at('/review-items/item-1');
  expect(
    await screen.findByRole('heading', {
      name: 'Không có quyền xem trang này',
    }),
  ).toBeVisible();
  const path = screen.getByRole('navigation', { name: 'Đường dẫn' });
  expect(
    within(path).getByText('Không có quyền xem trang này'),
  ).toHaveAttribute('aria-current', 'page');
  expect(within(path).queryByText('Chi tiết review')).not.toBeInTheDocument();
  expect(document.title).toBe('Không có quyền xem trang này · LeeTKOB');
});

it('route có tham số và chỉ khai báo breadcrumb hiện nhãn trên thanh trên', async () => {
  signedIn({ role: 'TA' });
  at('/review-items/item-1');
  expect(
    await screen.findByRole('heading', { name: 'Mục review' }),
  ).toBeVisible();
  const path = screen.getByRole('navigation', { name: 'Đường dẫn' });
  expect(within(path).getByText('Chi tiết review')).toHaveAttribute(
    'aria-current',
    'page',
  );
  const sidebar = screen.getByRole('navigation', { name: 'Điều hướng chính' });
  expect(
    within(sidebar).queryByText('Chi tiết review'),
  ).not.toBeInTheDocument();
});

it('route không tồn tại và footer version unknown khi 404', async () => {
  signedIn();
  at('/missing');
  expect(
    await screen.findByRole('heading', { name: 'Không tìm thấy' }),
  ).toBeVisible();
  expect(document.title).toBe('Không tìm thấy · LeeTKOB');
  // Breadcrumb giữ ngữ cảnh của trang lỗi thay vì để trống thanh trên.
  expect(
    screen.getByRole('navigation', { name: 'Đường dẫn' }),
  ).toHaveTextContent('Không tìm thấy');
  expect(
    await within(screen.getByRole('contentinfo')).findByText('version unknown'),
  ).toBeVisible();
});

it('footer hiện phiên bản và tag khi API sẵn sàng', async () => {
  signedIn({
    version: () =>
      Response.json({
        commit: '745610d'.padEnd(40, '0'),
        shortCommit: '745610d',
        tag: 'pa5',
        builtAt: deadline,
      }),
  });
  at('/');
  expect(await screen.findByText('745610d')).toBeVisible();
  expect(screen.getByText('pa5')).toBeVisible();
});

// Bảng Giao diện thay ba nút rời ở chân sidebar (góp ý của Vỹ, vòng 9).
it('bảng Giao diện đổi theme và phông, giữ lựa chọn sau khi dựng lại app', async () => {
  const user = userEvent.setup();
  signedIn();
  const first = at('/');
  const root = document.documentElement;
  await user.click(await screen.findByRole('button', { name: 'Giao diện' }));
  const panel = await screen.findByRole('dialog', { name: 'Giao diện' });
  expect(root.dataset.font).toBe('sans');
  await user.click(within(panel).getByRole('radio', { name: 'Chủ đề: Tối' }));
  await user.click(
    within(panel).getByRole('radio', { name: 'Phông chữ: Serif' }),
  );
  expect(root).toHaveClass('dark');
  expect(root.dataset.font).toBe('serif');
  expect(localStorage.getItem('leetkob.theme')).toBe('dark');
  expect(localStorage.getItem('leetkob.font')).toBe('serif');
  first.unmount();
  at('/labs/dem-tu');
  expect(await screen.findByRole('heading', { name: 'Đếm từ' })).toBeVisible();
  expect(root).toHaveClass('dark');
  expect(root.dataset.font).toBe('serif');
  await user.click(screen.getByRole('button', { name: 'Giao diện' }));
  const again = await screen.findByRole('dialog', { name: 'Giao diện' });
  // Đêm xanh dựng trên thang tối; Giấy và Tương phản cao dựng trên thang sáng.
  await user.click(
    within(again).getByRole('radio', { name: 'Chủ đề: Đêm xanh' }),
  );
  expect(root).toHaveClass('dark');
  expect(root.dataset.theme).toBe('navy');
  await user.click(within(again).getByRole('radio', { name: 'Chủ đề: Giấy' }));
  expect(root).not.toHaveClass('dark');
  expect(root.dataset.theme).toBe('paper');
  expect(localStorage.getItem('leetkob.theme')).toBe('paper');
  await user.click(
    within(again).getByRole('radio', { name: 'Phông chữ: Sans' }),
  );
  expect(root.dataset.font).toBe('sans');
  await user.click(within(again).getByRole('switch', { name: 'Nền động' }));
  expect(root.dataset.motion).toBe('off');
  expect(localStorage.getItem('leetkob.motion')).toBe('off');
});

it.each([
  [null, 'sans'],
  ['unknown', 'sans'],
  ['sans', 'sans'],
  ['serif', 'serif'],
  ['mono', 'mono'],
])(
  'appearance giữ font %s nhất quán trước và sau khi mở app',
  (saved, font) => {
    if (saved !== null) localStorage.setItem('leetkob.font', saved);
    const script = readFileSync(resolve('public/appearance.js'), 'utf8');
    runInNewContext(script, { document, localStorage, matchMedia });
    expect(document.documentElement.dataset.font).toBe(font);
    at('/login');
    expect(document.documentElement.dataset.font).toBe(font);
    expect(localStorage.getItem('leetkob.font')).toBe(saved);
  },
);

// Giấy là theme mặc định; máy đặt chế độ tối vẫn mở bằng Tối (góp ý của Vỹ, vòng 10).
it.each([
  [false, 'paper', false],
  [true, 'dark', true],
])(
  'lần đầu mở app theo hệ thống tối=%s dùng theme %s trước và sau khi React chạy',
  (systemDark, theme, dark) => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((media: string) => ({
        matches:
          media === '(min-width: 768px)' ||
          (systemDark && media === '(prefers-color-scheme: dark)'),
        media,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    const root = document.documentElement;
    const script = readFileSync(resolve('public/appearance.js'), 'utf8');
    runInNewContext(script, { document, localStorage, matchMedia });
    expect(root.dataset.theme).toBe(theme);
    expect(root.classList.contains('dark')).toBe(dark);
    at('/login');
    expect(root.dataset.theme).toBe(theme);
    expect(root.classList.contains('dark')).toBe(dark);
    expect(localStorage.getItem('leetkob.theme')).toBeNull();
    delete root.dataset.theme;
  },
);

// Nền động (mảng màu trôi) chạy sau mọi trang; tắt hoặc giảm chuyển động thì không render.
it('nền động của app shell: bật có ba mảng màu, tắt thì không render lớp nền', async () => {
  localStorage.setItem('leetkob.motion', 'on');
  signedIn();
  const on = at('/');
  const layer = await screen.findByTestId('app-background');
  expect(layer).toHaveClass('aurora');
  expect(layer.querySelectorAll('.aurora-blob')).toHaveLength(3);
  on.unmount();
  localStorage.setItem('leetkob.motion', 'off');
  at('/');
  expect(
    await screen.findByRole('button', { name: 'Giao diện' }),
  ).toBeVisible();
  expect(screen.queryByTestId('app-background')).not.toBeInTheDocument();
  delete document.documentElement.dataset.motion;
});

it('nền động không render khi hệ thống giảm chuyển động, kể cả đã lưu bật', async () => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((media: string) => ({
      matches:
        media === '(min-width: 768px)' ||
        media === '(prefers-reduced-motion: reduce)',
      media,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  localStorage.setItem('leetkob.motion', 'on');
  signedIn();
  at('/labs/dem-tu');
  expect(await screen.findByRole('heading', { name: 'Đếm từ' })).toBeVisible();
  expect(screen.queryByTestId('app-background')).not.toBeInTheDocument();
  delete document.documentElement.dataset.motion;
});

it('sidebar thu mở được bằng nút và Ctrl B, giữ cây lớp theo role', async () => {
  signedIn({ role: 'TA' });
  at('/labs/dem-tu');
  const sidebar = await screen.findByRole('navigation', {
    name: 'Điều hướng chính',
  });
  const toggle = screen.getByRole('button', {
    name: 'Thu gọn hoặc mở sidebar',
  });
  const display = screen.getByRole('button', { name: 'Giao diện' });
  expect(display).toHaveTextContent('Giao diện');
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(
    await within(sidebar).findByRole('link', { name: 'Đếm từ' }),
  ).toHaveAttribute('aria-current', 'page');
  expect(
    within(sidebar).queryByRole('link', { name: 'Vào lớp' }),
  ).not.toBeInTheDocument();
  expect(
    within(sidebar).queryByRole('link', { name: 'Quản lý người dùng' }),
  ).not.toBeInTheDocument();
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(display).toHaveAccessibleName('Giao diện');
  expect(display).toHaveTextContent(/^$/);
  expect(
    within(sidebar).queryByRole('link', { name: 'Đếm từ' }),
  ).not.toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(display).toHaveTextContent('Giao diện');
  const classButton = within(sidebar).getByRole('button', {
    name: 'Thu gọn hoặc mở lab của lop-1',
  });
  fireEvent.click(classButton);
  expect(classButton).toHaveAttribute('aria-expanded', 'false');
});

it('sidebar xếp lab theo hạn, gập lab đã đóng và giữ lab đóng đang xem trong ba dòng', async () => {
  const hour = 3_600_000;
  const now = Date.now();
  const makeLab = (
    id: string,
    title: string,
    phase: LabSummary['phase'],
    offset: number,
  ): LabSummary => ({
    ...lab,
    id,
    title,
    phase,
    deadline: new Date(now + offset * hour).toISOString(),
    createdAt: lab.opensAt,
    publishedAt: null,
  });
  const urgent = makeLab('sap-het', 'Lab gần hạn', 'open', 2.5);
  const later = makeLab('con-lau', 'Lab còn lâu', 'open', 48);
  const draft = makeLab('nhap', 'Lab nháp', 'draft', 96);
  const recent = makeLab('cu-1', 'Đóng gần đây', 'closed', -2);
  const second = makeLab('cu-2', 'Đóng thứ hai', 'closed', -3);
  const third = makeLab('cu-3', 'Đóng thứ ba', 'closed', -4);
  const older = makeLab('cu-4', 'Đóng lâu nhất', 'closed', -8);
  signedIn({
    labsResponse: () =>
      Response.json({
        labs: [later, older, draft, third, urgent, recent, second],
      }),
    classResponse: () =>
      Response.json({ classes: [{ id: 'lop-1', name: 'CTDL & GT' }] }),
    fallback: (path) =>
      path === '/labs/cu-4'
        ? Response.json({ lab: { ...lab, ...older } })
        : notFound(),
  });
  const user = userEvent.setup();
  at('/');
  const sidebar = within(
    await screen.findByRole('navigation', { name: 'Điều hướng chính' }),
  );
  const urgentLink = await sidebar.findByRole('link', { name: urgent.title });
  const labTitles = () =>
    sidebar
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.startsWith('/app/labs/'))
      .map((link) => link.getAttribute('aria-label'));
  expect(labTitles()).toEqual([urgent.title, later.title]);
  expect(urgentLink).toHaveTextContent('còn 2 giờ');
  expect(urgentLink).toHaveAttribute(
    'title',
    expect.stringContaining('Sắp hết hạn'),
  );
  expect(urgentLink.firstElementChild).toHaveClass(
    'bg-phase-closing-foreground',
  );
  expect(
    sidebar.getByRole('link', { name: later.title }).firstElementChild,
  ).toHaveClass('bg-phase-open-foreground');
  expect(sidebar.getByText('2 đang mở · 1 sắp hết hạn')).toBeVisible();
  expect(sidebar.getByRole('heading', { name: 'Lớp học' })).toBeVisible();
  expect(
    sidebar.queryByRole('link', { name: 'Lớp học' }),
  ).not.toBeInTheDocument();
  expect(
    sidebar.queryByRole('link', { name: draft.title }),
  ).not.toBeInTheDocument();

  const closed = sidebar.getByRole('button', { name: 'Đã đóng (4)' });
  expect(closed).toHaveAttribute('aria-expanded', 'false');
  await user.click(closed);
  expect(labTitles()).toEqual([
    urgent.title,
    later.title,
    recent.title,
    second.title,
    third.title,
  ]);
  expect(sidebar.getByRole('link', { name: recent.title })).toHaveAttribute(
    'title',
    expect.stringContaining('đóng 2 giờ trước'),
  );
  // Lab đã đóng có cùng chấm và dòng thời gian như lab đang mở.
  expect(sidebar.getByRole('link', { name: recent.title })).toHaveTextContent(
    'đóng 2 giờ trước',
  );
  const all = sidebar.getByRole('link', { name: 'Xem tất cả (4)' });
  expect(all).toHaveAttribute('href', '/app/classes/lop-1');

  await user.click(all);
  await user.click(
    await within(screen.getByRole('main')).findByRole('link', {
      name: older.title,
    }),
  );
  expect(
    await sidebar.findByRole('link', { name: older.title }),
  ).toHaveAttribute('aria-current', 'page');
  expect(labTitles()).toEqual([
    urgent.title,
    later.title,
    recent.title,
    second.title,
    older.title,
  ]);
});

it('trang đầu gom lab theo pha, xem trước ba lab đã đóng và trang lớp hiện đủ', async () => {
  const time = Date.now();
  const fixtures = [
    ['mo-sau', 'Hạn còn xa', 'open', 72],
    ['cu-nhat', 'Lab cũ nhất', 'closed', -72],
    ['cu-gan', 'Vừa đóng', 'closed', -3],
    ['sap-het', 'Hạn gần', 'open', 2],
    ['nhap', 'Lab nháp', 'draft', 144],
    ['cu-thu-ba', 'Đóng thứ ba', 'closed', -24],
    ['cu-thu-hai', 'Đóng thứ hai', 'closed', -12],
  ] as const;
  const labs = fixtures.map(([id, title, phase, hours]) => ({
    ...lab,
    id,
    title,
    phase,
    createdAt: lab.opensAt,
    deadline: new Date(time + hours * 3_600_000).toISOString(),
  }));
  signedIn({
    memberships: ['lop-1', 'lop-2'],
    classResponse: () =>
      Response.json({
        classes: [
          { id: 'lop-1', name: 'Lớp 1' },
          { id: 'lop-2', name: 'Lớp 2' },
        ],
      }),
    labsResponse: () => Response.json({ labs }),
    fallback: (path) =>
      path === '/classes/lop-2/labs'
        ? Response.json({
            labs: [
              {
                ...lab,
                id: 'lop-2-mo',
                classId: 'lop-2',
                title: 'Lab lớp 2',
                deadline: new Date(time + 24 * 3_600_000).toISOString(),
                createdAt: lab.opensAt,
              },
            ],
          })
        : notFound(),
  });
  const user = userEvent.setup();
  at('/');
  await screen.findByRole('heading', { name: 'Lớp học', level: 1 });
  const main = within(screen.getByRole('main'));
  // Trang đầu gom lab của mọi lớp theo pha: mỗi pha là một khối có tiêu đề.
  const open = await main.findByRole('region', { name: 'Đang mở' });
  // Lab có hạn gần nhất đứng đầu nhóm Đang mở, không lặp lại thành một dòng nữa.
  const summary0 = () => main.getByRole('region', { name: 'Hạn gần nhất' });
  const expectLabLinks = (group: HTMLElement, names: string[]) => {
    const list = within(group);
    expect(list.getAllByRole('link')).toEqual(
      names.map((name) => list.getByRole('link', { name })),
    );
  };
  expectLabLinks(open, ['Hạn gần', 'Lab lớp 2', 'Hạn còn xa']);
  expect(
    within(summary0()).getByText(/thêm 1 lab đóng trong 24 giờ/),
  ).toBeVisible();
  expect(within(open).getByText('Lớp 2')).toBeVisible();
  expectLabLinks(main.getByRole('region', { name: 'Đã đóng' }), [
    'Vừa đóng',
    'Đóng thứ hai',
    'Đóng thứ ba',
  ]);
  expect(
    main.queryByRole('link', { name: 'Lab cũ nhất' }),
  ).not.toBeInTheDocument();
  expect(
    main.queryByRole('link', { name: 'Lab nháp' }),
  ).not.toBeInTheDocument();
  expect(
    within(summary0()).getByRole('link', { name: 'Hạn gần' }),
  ).toBeVisible();
  const classes = main.getByRole('region', { name: 'Lớp của bạn' });
  expect(within(classes).getAllByRole('listitem')).toHaveLength(2);

  await user.click(
    within(classes).getByRole('link', { name: 'Xem tất cả (6)' }),
  );
  const classMain = within(screen.getByRole('main'));
  expect(
    await classMain.findByRole('heading', { name: 'Lớp 1', level: 1 }),
  ).toBeVisible();
  expect(
    classMain.queryByRole('heading', { name: 'Lớp 1', level: 2 }),
  ).not.toBeInTheDocument();
  expectLabLinks(await classMain.findByRole('region', { name: 'Đã đóng' }), [
    'Vừa đóng',
    'Đóng thứ hai',
    'Đóng thứ ba',
    'Lab cũ nhất',
  ]);
  expectLabLinks(classMain.getByRole('region', { name: 'Đang mở' }), [
    'Hạn gần',
    'Hạn còn xa',
  ]);
  expect(classMain.queryByText('Lớp 2')).not.toBeInTheDocument();
  expect(
    classMain.queryByRole('link', { name: 'Xem tất cả (6)' }),
  ).not.toBeInTheDocument();
});

it('bấm giờ hạn ở thẻ Hạn gần nhất mở lab qua một link mang tên lab', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/']}>
      <NearestDeadline
        lab={{ ...lab, createdAt: lab.opensAt, publishedAt: null }}
        closing={1}
        now={Date.parse(deadline) - 3_600_000}
        classOf={() => 'Lớp 1'}
      />
      <LocationProbe />
    </MemoryRouter>,
  );
  const card = within(screen.getByRole('region', { name: 'Hạn gần nhất' }));
  const link = card.getByRole('link', { name: lab.title });
  expect(card.getAllByRole('link')).toEqual([link]);
  expect(within(link).getByText('Lớp 1')).toBeVisible();
  const time = within(link).getByText('15/12/2026 23:59');
  await user.tab();
  expect(link).toHaveFocus();
  await user.click(time);
  expect(screen.getByTestId('route')).toHaveTextContent('/labs/dem-tu');
});

it('danh sách lab dùng trạng thái cá nhân và tên TA mà không tải từng lab', async () => {
  const time = Date.parse('2026-12-12T12:00:00.000Z');
  const clock = vi.spyOn(Date, 'now').mockReturnValue(time);
  try {
    const noAttempt: StudentLabStatus = {
      submitted: false,
      lastStatus: null,
      lastVerdict: null,
      counted: null,
      published: false,
      score: null,
      pendingAppeals: 0,
    };
    const submitted = {
      ...noAttempt,
      submitted: true,
      counted: { submissionId: 'attempt-1', final: false },
    };
    const list = (
      id: string,
      title: string,
      offset: number,
      mine: StudentLabStatus,
    ): LabSummary => ({
      id,
      title,
      classId: lab.classId,
      opensAt: lab.opensAt,
      createdAt: lab.opensAt,
      deadline: new Date(time + offset * 3_600_000).toISOString(),
      phase: offset > 0 ? 'open' : 'closed',
      publishedAt: mine.published ? new Date(time).toISOString() : null,
      mine,
    });
    const labs = [
      list('chua-nop', 'Lab gần hạn', 2, noAttempt),
      list('da-nop', 'Lab đã nộp', 5, {
        ...submitted,
        lastStatus: 'judged',
        lastVerdict: 'WA',
      }),
      list('dang-cham', 'Lab đang chấm', 6, {
        ...submitted,
        lastStatus: 'judging',
      }),
      list('cho-publish', 'Lab chờ điểm', -2, {
        ...submitted,
        lastStatus: 'judged',
        lastVerdict: 'AC',
      }),
      list('co-diem', 'Lab đã công bố', -4, {
        ...submitted,
        lastStatus: 'judged',
        lastVerdict: 'AC',
        counted: { submissionId: 'attempt-1', final: true },
        published: true,
        score: 8,
        pendingAppeals: 1,
      }),
      list('khong-nop', 'Lab không có bài', -6, {
        ...noAttempt,
        published: true,
        score: 0,
      }),
    ];
    const ta = 'TA: Trần Minh Phúc, Nguyễn Hoàng Phương';
    const fetch = signedIn({
      classResponse: () =>
        Response.json({
          classes: [
            {
              id: lab.classId,
              name: 'Lớp 1',
              createdAt: lab.opensAt,
              tas: [
                { id: 'ta1', displayName: 'Trần Minh Phúc' },
                { id: 'ta2', displayName: 'Nguyễn Hoàng Phương' },
              ],
            },
          ],
        }),
      labsResponse: () => Response.json({ labs }),
    });
    at('/');
    await screen.findByRole('heading', { name: 'Lớp học', level: 1 });
    const main = within(screen.getByRole('main'));
    const nearest = await main.findByRole('region', { name: 'Hạn gần nhất' });
    expect(
      within(nearest).getByRole('link', { name: 'Lab gần hạn' }),
    ).toHaveTextContent('Chưa nộp');
    const row = (name: string) =>
      within(main.getByRole('link', { name }).closest('li')!);
    expect(row('Lab đã nộp').getByRole('group', { name: 'WA' })).toBeVisible();
    expect(row('Lab đang chấm').getByText('Đang chấm')).toBeVisible();
    expect(row('Lab chờ điểm').getByText('Chưa công bố')).toBeVisible();
    expect(row('Lab đã công bố').getByText('8/10')).toBeVisible();
    expect(
      row('Lab đã công bố').getByText('1 khiếu nại đang chờ'),
    ).toBeVisible();
    expect(row('Lab không có bài').getByText('0/10')).toBeVisible();

    const sidebar = within(
      screen.getByRole('navigation', { name: 'Điều hướng chính' }),
    );
    expect(
      sidebar.getByRole('link', { name: 'Lab gần hạn' }),
    ).toHaveTextContent('Chưa nộp');
    expect(sidebar.getByRole('link', { name: 'Lab đã nộp' })).toHaveTextContent(
      'WA',
    );
    fireEvent.click(sidebar.getByRole('button', { name: 'Đã đóng (3)' }));
    expect(
      sidebar.getByRole('link', { name: 'Lab chờ điểm' }),
    ).toHaveTextContent('AC');
    const scored = sidebar.getByRole('link', { name: 'Lab đã công bố' });
    expect(scored).toHaveTextContent('8/10');
    expect(
      within(scored).getByRole('img', { name: '1 khiếu nại đang chờ' }),
    ).toBeVisible();
    fireEvent.focus(scored);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      '1 khiếu nại đang chờ',
    );

    const classLink = sidebar.getByRole('link', { name: 'Lớp 1' });
    expect(classLink).toHaveTextContent(ta);
    fireEvent.click(classLink);
    expect(await main.findByRole('heading', { name: 'Lớp 1' })).toBeVisible();
    expect(main.getByText(ta)).toBeVisible();
    const paths = fetch.mock.calls.map(([url]) => url);
    expect(paths.filter((url) => url.startsWith('/classes/'))).toEqual([
      '/classes/lop-1/labs',
    ]);
    expect(paths.filter((url) => url.startsWith('/labs/'))).toEqual([]);
  } finally {
    clock.mockRestore();
  }
});

it('sidebar thu gọn phân biệt các lớp bằng chữ viết tắt và giữ tên đầy đủ', async () => {
  const names = ['CTDL & GT · Nhóm 2', 'Kỹ thuật lập trình · Nhóm 1'] as const;
  signedIn({
    memberships: ['lop-1', 'lop-2'],
    classResponse: () =>
      Response.json({
        classes: names.map((name, i) => ({ id: `lop-${i + 1}`, name })),
      }),
    fallback: (path) =>
      path === '/classes/lop-2/labs' ? Response.json({ labs: [] }) : notFound(),
  });
  const user = userEvent.setup();
  at('/');
  const sidebar = within(
    await screen.findByRole('navigation', { name: 'Điều hướng chính' }),
  );
  await sidebar.findByRole('link', { name: names[1] });
  await user.click(
    screen.getByRole('button', { name: 'Thu gọn hoặc mở sidebar' }),
  );
  expect(sidebar.getByRole('link', { name: names[0] })).toHaveTextContent('CT');
  const second = sidebar.getByRole('link', { name: names[1] });
  expect(second).toHaveTextContent('KT');
  expect(second).toHaveAttribute('title', names[1]);
  fireEvent.focus(second);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(names[1]);
});

it('đổi cỡ và khoảng cách chữ bằng bàn phím rồi khôi phục sau khi dựng lại app', async () => {
  const user = userEvent.setup();
  signedIn();
  const first = at('/');
  const root = document.documentElement;
  expect(root.dataset.textSize).toBe('normal');
  expect(root.dataset.textSpacing).toBe('normal');

  // Mở bảng Giao diện bằng bàn phím, chọn bằng Space trên radio.
  (await screen.findByRole('button', { name: 'Giao diện' })).focus();
  await user.keyboard('{Enter}');
  const panel = await screen.findByRole('dialog', { name: 'Giao diện' });
  for (const name of ['Cỡ chữ: Rất lớn', 'Khoảng cách chữ: Rất rộng']) {
    within(panel).getByRole('radio', { name }).focus();
    await user.keyboard(' ');
  }
  expect(root.dataset.textSize).toBe('largest');
  expect(root.dataset.textSpacing).toBe('widest');
  expect(localStorage.getItem('leetkob.textSize')).toBe('largest');
  expect(localStorage.getItem('leetkob.textSpacing')).toBe('widest');

  first.unmount();
  at('/labs/dem-tu');
  await screen.findByRole('heading', { name: 'Đếm từ' });
  expect(root.dataset.textSize).toBe('largest');
  expect(root.dataset.textSpacing).toBe('widest');

  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
  await user.type(screen.getByRole('combobox'), 'co chu vua');
  await user.keyboard('{Enter}');
  expect(root.dataset.textSize).toBe('normal');

  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
  await user.type(screen.getByRole('combobox'), 'khoang cach chu mac dinh');
  await user.keyboard('{Enter}');
  expect(root.dataset.textSpacing).toBe('normal');
});

it('có version unknown khi request /version thất bại', async () => {
  signedIn({
    version: () => {
      throw new Error('offline');
    },
  });
  at('/');
  expect(
    await within(await screen.findByRole('contentinfo')).findByText(
      'version unknown',
    ),
  ).toBeVisible();
});

it('Ctrl K chỉ tìm dữ liệu đã tải, Esc đóng và Enter đi đến lab', async () => {
  const user = userEvent.setup();
  const fetch = signedIn();
  at('/');
  await screen.findByRole('heading', { name: 'Lớp học', level: 1 });
  const main = screen.getByRole('main');
  expect(
    await within(main).findByRole('link', { name: 'Đếm từ' }),
  ).toBeVisible();
  expect(within(main).getByRole('link', { name: 'lop-1' })).toBeVisible();
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
  const palette = screen.getByRole('dialog', { name: 'Tìm nhanh' });
  expect(within(palette).getByRole('listbox')).toBeVisible();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
  const input = screen.getByRole('combobox', { name: 'Tìm lớp, lab, bài nộp' });
  await user.type(input, 'dem tu');
  expect(fetch.mock.calls.map(([url]) => url)).not.toContain('/labs/dem-tu');
  expect(screen.getByRole('option', { name: /Đếm từ/ })).toBeVisible();
  await user.keyboard('{Enter}');
  expect(await screen.findByRole('heading', { name: 'Đếm từ' })).toBeVisible();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('palette dùng mục do trang đăng ký và gỡ mục khi rời trang', async () => {
  const user = userEvent.setup();
  const items = [
    {
      id: 'review-1',
      group: 'Review item',
      label: 'Sinh viên A · C2 · unsure',
      meta: 'Đếm từ',
      to: '/review/1',
    },
  ];
  function RegistryExample() {
    usePaletteItems(items);
    return null;
  }
  render(
    <MemoryRouter>
      <CommandPalette
        appearance={{
          theme: 'light',
          font: 'mono',
          textSize: 'normal',
          textSpacing: 'normal',
          motion: true,
          dark: false,
          changeTheme() {},
          changeFont() {},
          changeMotion() {},
          reset() {},
          toggleTheme() {},
          cycleFont() {},
          changeTextSize() {},
          changeTextSpacing() {},
        }}
        onLogout={() => {}}
      >
        {(search) => (
          <>
            {search}
            <Routes>
              <Route index element={<RegistryExample />} />
              <Route path="/review/1" element={<h1>Mục review</h1>} />
            </Routes>
          </>
        )}
      </CommandPalette>
    </MemoryRouter>,
  );
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
  await user.type(screen.getByRole('combobox'), 'sinh');
  await user.keyboard('{Enter}');
  expect(screen.getByRole('heading', { name: 'Mục review' })).toBeVisible();
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
  expect(
    screen.queryByRole('option', { name: /Sinh viên A/ }),
  ).not.toBeInTheDocument();
});

it('sinh viên qua hạn thì nút nộp tắt, gia hạn thì mở lại và đóng đúng hạn mới', async ({
  onTestFinished,
}) => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  let end = Date.parse(deadline);
  vi.setSystemTime(end - 30_000);
  // The server may still say open when the local clock reaches the deadline.
  signedIn({
    labResponse: () =>
      Response.json({ lab: { ...lab, deadline: new Date(end).toISOString() } }),
  });
  at('/labs/dem-tu');
  const submit = () => screen.getByRole('button', { name: 'Nộp bài' });
  const hint = () =>
    screen.getByRole('main').querySelector('[data-slot="deadline-hint"]');
  await vi.waitFor(() => expect(hint()).toHaveTextContent('còn dưới 1 phút'));
  expect(submit()).not.toHaveAttribute('aria-disabled', 'true');
  const assertClosed = () => {
    expect(within(screen.getByRole('main')).getByText('Đã đóng')).toBeVisible();
    expect(hint()).toHaveTextContent('vừa đóng');
    expect(submit()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(submit());
    expect(screen.queryByRole('dialog')).toBeNull();
  };
  await act(() => vi.advanceTimersByTimeAsync(end - Date.now()));
  assertClosed();
  end += 25_000;
  await act(async () => {
    fireEvent(document, new Event('visibilitychange'));
  });
  await vi.waitFor(() => expect(hint()).toHaveTextContent('còn dưới 1 phút'));
  expect(submit()).not.toHaveAttribute('aria-disabled', 'true');
  await act(() => vi.advanceTimersByTimeAsync(end - Date.now()));
  assertClosed();
});

it('sinh viên thấy lab đóng theo server dù đồng hồ máy còn dưới một phút', async ({
  onTestFinished,
}) => {
  vi.setSystemTime(Date.parse(deadline) - 30_000);
  onTestFinished(() => {
    vi.useRealTimers();
  });
  signedIn({
    labResponse: () => Response.json({ lab: { ...lab, phase: 'closed' } }),
    labsResponse: () => Response.json({ labs: [{ ...lab, phase: 'closed' }] }),
  });
  at('/labs/dem-tu');
  await screen.findByRole('heading', { name: 'Đếm từ' });
  const main = screen.getByRole('main');
  expect(await within(main).findByText('Đã đóng')).toBeVisible();
  expect(
    main.querySelector('[data-slot="deadline-hint"]'),
  ).not.toHaveTextContent('còn');
  expect(screen.getByRole('button', { name: 'Nộp bài' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  const sidebar = screen.getByRole('navigation', { name: 'Điều hướng chính' });
  const link = await within(sidebar).findByRole('link', { name: lab.title });
  expect(link).not.toHaveTextContent('còn dưới 1 phút');
  expect(link.title).not.toContain('còn dưới 1 phút');
});

it('danh sách lớp ẩn thời gian còn lại theo server dù đồng hồ máy chậm', async ({
  onTestFinished,
}) => {
  vi.setSystemTime(Date.parse(deadline) - 30_000);
  onTestFinished(() => {
    vi.useRealTimers();
  });
  signedIn({
    labsResponse: () => Response.json({ labs: [{ ...lab, phase: 'closed' }] }),
  });
  at('/');
  const group = await screen.findByRole('region', { name: 'Đã đóng' });
  expect(within(group).getByRole('link', { name: lab.title })).toBeVisible();
  expect(group).not.toHaveTextContent('còn dưới 1 phút');
});

it('lab giữ khung, chỉ hiện panel khi DTO đã về', async ({
  onTestFinished,
}) => {
  vi.setSystemTime(Date.parse(deadline) - 3_600_000);
  onTestFinished(() => {
    vi.useRealTimers();
  });
  let resolve!: (response: Response) => void;
  signedIn({
    labsResponse: () => Response.json({ labs: [] }),
    labResponse: () =>
      new Promise<Response>((done) => {
        resolve = done;
      }),
  });
  at('/labs/dem-tu');
  expect(await screen.findByLabelText('Đang tải nội dung lab')).toHaveAttribute(
    'aria-busy',
    'true',
  );
  const appShell = screen.getByRole('navigation', { name: 'Điều hướng chính' });
  const main = screen.getByRole('main');
  expect(
    within(main).getByRole('heading', { name: 'Đang tải lab' }),
  ).toBeVisible();
  expect(document.title).toBe('Đang tải lab · LeeTKOB');
  expect(main.querySelector('.skeleton')).toBeNull();
  expect(
    within(main).queryByRole('heading', { name: 'Đề bài' }),
  ).not.toBeInTheDocument();
  expect(
    within(main).queryByText('Đang tải nội dung lab…'),
  ).not.toBeInTheDocument();
  await act(async () =>
    resolve(Response.json({ lab: { ...lab, constraints: [] } })),
  );
  expect(screen.getByRole('heading', { name: 'Đếm từ' })).toBeVisible();
  expect(screen.getByText('Đọc <đầu vào> và in từ.')).toBeVisible();
  expect(screen.getByText('15/12/2026 23:59')).toBeVisible();
  expect(screen.getByText('Chưa có ràng buộc')).toBeVisible();
  expect(await screen.findByText('Chưa có bài nộp')).toBeVisible();
  expect(screen.queryByText('0 bài')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Nộp bài' })).toBeEnabled();
  expect(screen.getByRole('navigation', { name: 'Điều hướng chính' })).toBe(
    appShell,
  );
  expect(screen.getByRole('main')).toBe(main);
});

it('student nộp bài, nhận queued và judged trên cùng trang, xem verdict từng test', async () => {
  const stream = eventFixture();
  const row: SubmissionSummary = {
    id: 'submission-1',
    labId: 'dem-tu',
    studentId: 'u1',
    submittedAt: '2026-12-04T10:00:00.000Z',
    status: 'queued',
    verdict: null,
  };
  const code = 'int main() { return 0; }';
  const judged: Submission = {
    ...row,
    code,
    status: 'judged',
    judgeResult: { verdict: 'AC', tests: [{ testId: 't1', verdict: 'AC' }] },
  };
  let submissions: SubmissionSummary[] = [];
  const selected = { submissionId: row.id, final: false };
  const fetch = signedIn({
    labsResponse: () =>
      Response.json({
        labs: [
          catalogLab({
            submitted: submissions.length > 0,
            lastStatus: submissions[0]?.status ?? null,
            lastVerdict: submissions[0]?.verdict ?? null,
            counted: submissions.length ? selected : null,
          }),
        ],
      }),
    labResponse: () =>
      Response.json({
        lab: {
          ...lab,
          deadline: new Date(Date.now() + 86_400_000).toISOString(),
        },
      }),
    fallback: (path) => {
      if (path.endsWith('/mine/events')) return stream.response;
      if (path.endsWith('/submissions/mine'))
        return Response.json({
          submissions,
          nextCursor: null,
          counted: submissions.length ? selected : null,
        });
      if (path.endsWith('/marks/mine'))
        return Response.json({ labId: 'dem-tu', published: false });
      if (path.endsWith('/submissions')) {
        submissions = [row];
        stream.send({
          type: 'submission',
          data: { ...row, counted: selected },
        });
        return Response.json(
          { submission: { ...row, code, judgeResult: null }, notice: 'notice' },
          { status: 201 },
        );
      }
      if (path === '/submissions/submission-1')
        return Response.json({ submission: judged });
      return notFound();
    },
  });
  const user = userEvent.setup();
  at('/labs/dem-tu');
  expect(
    await screen.findByText('Trực tiếp', {}, { timeout: 3000 }),
  ).toBeVisible();
  const sidebar = within(
    screen.getByRole('navigation', { name: 'Điều hướng chính' }),
  );
  const labLink = await sidebar.findByRole('link', { name: lab.title });
  expect(labLink).toHaveTextContent('Chưa nộp');
  await user.click(screen.getByRole('button', { name: 'Nộp bài' }));
  const dialog = screen.getByRole('dialog');
  expect(
    within(dialog).getByText(
      /luật cứng và mô hình AI.*loại bỏ comment.*Mô hình không quyết điểm/,
    ),
  ).toBeVisible();
  expect(dialog).toHaveTextContent(/đề bài, các ràng buộc.*mã nguồn/i);
  fireEvent.change(within(dialog).getByLabelText('Mã nguồn'), {
    target: { value: 'ệ'.repeat(25000) },
  });
  await user.click(within(dialog).getByRole('button', { name: 'Nộp bài' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent(
    'payload-too-large',
  );
  expect(fetch.mock.calls.some(([path]) => path.endsWith('/submissions'))).toBe(
    false,
  );
  fireEvent.change(within(dialog).getByLabelText('Mã nguồn'), {
    target: { value: code },
  });
  await user.click(within(dialog).getByRole('button', { name: 'Nộp bài' }));
  expect(await screen.findByText('queued · chờ chấm')).toBeVisible();
  expect(screen.getByText('Đang được tính')).toBeVisible();
  const post = fetch.mock.calls.find(
    ([path]) => path === '/labs/dem-tu/submissions',
  );
  expect(post?.[1]?.body).toBe(JSON.stringify({ code }));
  expect(new Headers(post?.[1]?.headers).get('Idempotency-Key')).toMatch(
    /^[a-f\d-]{36}$/,
  );
  const finalRow = { ...row, status: 'judged', verdict: 'AC' } as const;
  submissions = [finalRow];
  await act(() =>
    stream.send({
      type: 'submission',
      data: { ...finalRow, counted: selected },
    }),
  );
  // Judged rows show one merged verdict badge instead of `judged` plus a verdict.
  expect(
    await within(screen.getByLabelText('Bài nộp')).findByText('AC'),
  ).toBeVisible();
  expect(await within(labLink).findByText('AC')).toBeVisible();
  expect(labLink).not.toHaveTextContent('Chưa nộp');
  expect(
    fetch.mock.calls.filter(([url]) => url === '/labs/dem-tu'),
  ).toHaveLength(1);
  expect(screen.queryByText('queued · chờ chấm')).not.toBeInTheDocument();
  expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Xem bài' }));
  const detail = screen.getByRole('dialog', { name: 'Chi tiết bài nộp' });
  const verdict = await within(detail).findByRole('group', {
    name: 'Kết quả từng test',
  });
  expect(verdict).toHaveTextContent('t1 AC');
  expect(
    within(detail).getByText(/t1 là test 1 và t2 là test 2/),
  ).toBeVisible();
  const source = within(detail).getByRole('region', { name: 'Mã nguồn' });
  expect(source).toHaveTextContent(code);
  expect(source).not.toContainElement(verdict);
  expect(source.previousElementSibling).toContainElement(verdict);
  expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
});

it('gom SSE dồn dập và chỉ tải lại danh sách lab của lớp đang xem', async ({
  onTestFinished,
}) => {
  // The live indicator is only visible while the lab is accepting submissions.
  vi.setSystemTime(Date.parse(deadline) - 86_400_000);
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const stream = eventFixture();
  const row: SubmissionSummary = {
    id: 'submission-1',
    labId: lab.id,
    studentId: 'u1',
    submittedAt: '2026-12-04T10:00:00.000Z',
    status: 'queued',
    verdict: null,
  };
  const counted = { submissionId: row.id, final: false };
  let latest: SubmissionSummary | undefined;
  const fetch = signedIn({
    memberships: ['lop-1', 'lop-2'],
    labsResponse: () =>
      Response.json({
        labs: [
          catalogLab({
            submitted: latest !== undefined,
            lastStatus: latest?.status ?? null,
            lastVerdict: latest?.verdict ?? null,
            counted: latest ? counted : null,
          }),
        ],
      }),
    fallback: (path) => {
      if (path === '/classes/lop-2/labs') return Response.json({ labs: [] });
      if (path.endsWith('/mine/events')) return stream.response;
      if (path.endsWith('/submissions/mine'))
        return Response.json({
          submissions: latest ? [latest] : [],
          nextCursor: null,
          counted: latest ? counted : null,
        });
      if (path.endsWith('/marks/mine'))
        return Response.json({ labId: lab.id, published: false });
      return notFound();
    },
  });
  const listRequests = () =>
    fetch.mock.calls
      .map(([url]) => url)
      .filter((url) => url.startsWith('/classes/'));
  at('/labs/dem-tu');
  await screen.findByText('Trực tiếp');
  const sidebar = within(
    screen.getByRole('navigation', { name: 'Điều hướng chính' }),
  );
  const labLink = await sidebar.findByRole('link', { name: lab.title });
  expect(labLink).toHaveTextContent('Chưa nộp');
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 250));
  });
  expect(listRequests()).toEqual([
    '/classes/lop-1/labs',
    '/classes/lop-2/labs',
  ]);

  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    for (const status of ['queued', 'judging', 'judged'] as const) {
      const data = {
        ...row,
        status,
        verdict: status === 'judged' ? 'AC' : null,
        counted,
      } as const;
      latest = data;
      await act(async () => {
        stream.send({ type: 'submission', data });
        await vi.advanceTimersByTimeAsync(30);
      });
    }
    expect(listRequests()).toHaveLength(2);
    expect(labLink).toBeVisible();
    await act(async () => vi.advanceTimersByTimeAsync(300));
    expect(listRequests()).toEqual([
      '/classes/lop-1/labs',
      '/classes/lop-2/labs',
      '/classes/lop-1/labs',
    ]);
    expect(labLink).toHaveTextContent('AC');
  } finally {
    vi.useRealTimers();
  }
  fireEvent.click(screen.getByRole('link', { name: 'LeeTKOB' }));
  const nearest = await screen.findByRole('region', { name: 'Hạn gần nhất' });
  expect(
    within(nearest).getByRole('link', { name: lab.title }),
  ).toHaveTextContent('AC');
  expect(listRequests()).toHaveLength(3);
});

it.each(['trình duyệt', 'listener của server'])(
  'snapshot khi %s kết nối lại cập nhật sidebar của đúng lớp',
  async (source) => {
    const initial = eventFixture();
    const accepted: SubmissionSummary = {
      id: 'submission-1',
      labId: lab.id,
      studentId: 'u1',
      submittedAt: '2026-12-04T10:00:00.000Z',
      status: 'judged',
      verdict: 'AC',
    };
    const counted = { submissionId: accepted.id, final: false };
    let judged = false;
    const fetch = signedIn({
      memberships: ['lop-1', 'lop-2'],
      labResponse: () =>
        Response.json({ lab: { ...lab, deadline: catalogLab().deadline } }),
      labsResponse: () =>
        Response.json({
          labs: [
            judged
              ? catalogLab({
                  submitted: true,
                  lastStatus: 'judged',
                  lastVerdict: 'AC',
                  counted,
                })
              : catalogLab(),
          ],
        }),
      fallback: (path) => {
        if (path === '/classes/lop-2/labs') return Response.json({ labs: [] });
        if (path.endsWith('/mine/events'))
          return judged
            ? eventFixture([accepted], counted).response
            : initial.response;
        if (path.endsWith('/submissions/mine'))
          return Response.json({
            submissions: judged ? [accepted] : [],
            nextCursor: null,
            counted: judged ? counted : null,
          });
        if (path.endsWith('/marks/mine'))
          return Response.json({ labId: lab.id, published: false });
        return notFound();
      },
    });
    at('/labs/dem-tu');
    await screen.findByText('Trực tiếp');
    const sidebar = within(
      screen.getByRole('navigation', { name: 'Điều hướng chính' }),
    );
    const labLink = await sidebar.findByRole('link', { name: lab.title });
    expect(labLink).toHaveTextContent('Chưa nộp');

    judged = true;
    if (source === 'trình duyệt') {
      await act(() => initial.close());
      expect(screen.getByText('Đang kết nối lại (1 s)')).toBeVisible();
    } else {
      await act(() =>
        initial.send({
          type: 'snapshot',
          data: { labId: lab.id, submissions: [accepted], counted },
        }),
      );
    }
    expect(
      await within(screen.getByLabelText('Bài nộp')).findByText(
        'AC',
        {},
        { timeout: 3000 },
      ),
    ).toBeVisible();
    expect(await within(labLink).findByText('AC')).toBeVisible();
    expect(
      fetch.mock.calls
        .map(([path]) => path)
        .filter((path) => path.startsWith('/classes/')),
    ).toEqual([
      '/classes/lop-1/labs',
      '/classes/lop-2/labs',
      '/classes/lop-1/labs',
    ]);
  },
);

it.each([
  { destination: 'Lớp học', when: 'khi quay về', hidden: false },
  { destination: 'lop-1', when: 'khi quay về', hidden: false },
  { destination: 'lop-1', when: 'khi tab hiện lại', hidden: true },
])(
  '$destination cập nhật verdict bị lỡ $when dù trang lab chưa nhận SSE',
  async ({ destination, hidden }) => {
    const time = Date.parse('2026-12-08T10:00:00Z');
    const clock = vi.spyOn(Date, 'now').mockReturnValue(time);
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    const refresh = Promise.withResolvers<Response>();
    let judged = false;
    const fetch = signedIn({
      memberships: ['lop-1', 'lop-2'],
      labsResponse: () =>
        judged ? refresh.promise : Response.json({ labs: [catalogLab()] }),
      fallback: (path) => {
        if (path === '/classes/lop-2/labs') return Response.json({ labs: [] });
        if (path.endsWith('/mine/events')) return eventFixture().response;
        if (path.endsWith('/submissions/mine'))
          return Response.json({
            submissions: [],
            nextCursor: null,
            counted: null,
          });
        if (path.endsWith('/marks/mine'))
          return Response.json({ labId: lab.id, published: false });
        return notFound();
      },
    });
    const listRequests = () =>
      fetch.mock.calls
        .map(([path]) => path)
        .filter((path) => path.startsWith('/classes/'));
    try {
      at(destination === 'Lớp học' ? '/' : '/classes/lop-1');
      const nearest = () =>
        screen.findByRole('region', { name: 'Hạn gần nhất' });
      const original = within(await nearest()).getByRole('link', {
        name: lab.title,
      });
      expect(original).toHaveTextContent('Chưa nộp');
      fireEvent.click(original);
      await screen.findByText('Trực tiếp');

      judged = true;
      expect(screen.queryByText('AC')).not.toBeInTheDocument();
      clock.mockReturnValue(time + (destination === 'Lớp học' ? 2500 : 4000));
      if (hidden) visibility.mockReturnValue('hidden');
      const sidebar = within(
        screen.getByRole('navigation', { name: 'Điều hướng chính' }),
      );
      fireEvent.click(
        destination === 'Lớp học'
          ? screen.getByRole('link', { name: 'LeeTKOB' })
          : sidebar.getByRole('link', { name: destination }),
      );
      const expectedRequests = [
        '/classes/lop-1/labs',
        '/classes/lop-2/labs',
        '/classes/lop-1/labs',
      ];
      if (destination === 'Lớp học')
        expectedRequests.push('/classes/lop-2/labs');
      expect(
        within(await nearest()).getByRole('link', { name: lab.title }),
      ).toHaveTextContent('Chưa nộp');
      if (destination === 'Lớp học' || hidden)
        expect(listRequests()).toHaveLength(2);
      if (hidden) {
        visibility.mockReturnValue('visible');
        fireEvent(document, new Event('visibilitychange'));
      }
      await waitFor(() => expect(listRequests()).toEqual(expectedRequests), {
        timeout: 2500,
      });
      const card = within(await nearest());
      expect(card.getByRole('link', { name: lab.title })).toHaveTextContent(
        'Chưa nộp',
      );
      refresh.resolve(
        Response.json({
          labs: [
            catalogLab({
              submitted: true,
              lastStatus: 'judged',
              lastVerdict: 'AC',
            }),
          ],
        }),
      );
      expect(await card.findByText('AC')).toBeVisible();
    } finally {
      visibility.mockRestore();
      clock.mockRestore();
    }
  },
);

it('giữ lab ở sidebar và Lớp học khi tải nền lỗi 503 rồi cập nhật khi thử lại', async () => {
  const time = Date.parse('2026-12-08T10:00:00Z');
  const clock = vi.spyOn(Date, 'now').mockReturnValue(time);
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('visible');
  const refresh = Promise.withResolvers<Response>();
  const retry = Promise.withResolvers<Response>();
  const labsResponse = vi
    .fn<() => Response | Promise<Response>>()
    .mockImplementationOnce(() => Response.json({ labs: [catalogLab()] }))
    .mockImplementationOnce(() => refresh.promise)
    .mockImplementationOnce(() => retry.promise);
  signedIn({ labsResponse });

  try {
    at('/');
    await screen.findByRole('heading', { name: 'Lớp học', level: 1 });
    const main = within(screen.getByRole('main'));
    const sidebar = within(
      screen.getByRole('navigation', { name: 'Điều hướng chính' }),
    );
    await main.findByRole('link', { name: lab.title });
    expect(sidebar.getByRole('link', { name: lab.title })).toBeVisible();

    clock.mockReturnValue(time + 4000);
    fireEvent(document, new Event('visibilitychange'));
    await waitFor(() => expect(labsResponse).toHaveBeenCalledTimes(2));
    await act(async () => refresh.resolve(new Response(null, { status: 503 })));

    expect(sidebar.getByRole('link', { name: lab.title })).toBeVisible();
    expect(main.getByRole('link', { name: lab.title })).toBeVisible();
    expect(main.queryByRole('alert')).not.toBeInTheDocument();
    expect(main.getByRole('status')).toHaveTextContent(
      'Không cập nhật được, đang hiện dữ liệu cũ',
    );

    fireEvent.click(main.getByRole('button', { name: 'Thử lại' }));
    expect(main.getByRole('button', { name: 'Đang tải…' })).toBeDisabled();
    expect(sidebar.getByRole('link', { name: lab.title })).toBeVisible();
    expect(main.getByRole('link', { name: lab.title })).toBeVisible();
    expect(labsResponse).toHaveBeenCalledTimes(3);

    const updated = { ...catalogLab(), title: 'Đếm từ nâng cao' };
    await act(async () => retry.resolve(Response.json({ labs: [updated] })));
    expect(sidebar.getByRole('link', { name: updated.title })).toBeVisible();
    expect(main.getByRole('link', { name: updated.title })).toBeVisible();
    expect(main.queryByRole('status')).not.toBeInTheDocument();
    expect(labsResponse).toHaveBeenCalledTimes(3);
  } finally {
    visibility.mockRestore();
    clock.mockRestore();
  }
});

it('hiện lỗi và nút thử lại khi lần đầu tải danh sách lab trả 503', async () => {
  const labsResponse = vi.fn(() => new Response(null, { status: 503 }));
  signedIn({ labsResponse });
  at('/');

  await screen.findByRole('heading', { name: 'Lớp học', level: 1 });
  const main = within(screen.getByRole('main'));
  const alert = await main.findByRole('alert');
  expect(alert).toHaveTextContent('Máy chủ đang gặp lỗi (internal)');
  expect(within(alert).getByRole('button', { name: 'Thử lại' })).toBeEnabled();
  expect(main.queryByRole('link', { name: lab.title })).not.toBeInTheDocument();
  expect(labsResponse).toHaveBeenCalledTimes(1);
});

it('nhãn theo counted từ server và cảnh báo khi bài WA thay bài AC đã tải', async () => {
  const wa: SubmissionSummary = {
    id: 'submission-wa',
    labId: lab.id,
    studentId: 'u1',
    submittedAt: '2026-12-04T10:00:00.000Z',
    status: 'judged',
    verdict: 'WA',
  };
  const ac: SubmissionSummary = {
    ...wa,
    id: 'submission-ac',
    submittedAt: '2026-12-04T09:30:00.000Z',
    verdict: 'AC',
  };
  const pastDeadline = { ...ac, id: 'outside-window', submittedAt: deadline };
  const submissions = [pastDeadline, wa, ac];
  const stream = eventFixture(submissions);
  const selected = { submissionId: wa.id, final: false };
  const fetch = signedIn({
    fallback: (path) => {
      if (path.endsWith('/mine/events')) return stream.response;
      if (path.endsWith('/submissions/mine'))
        return Response.json({
          submissions,
          nextCursor: null,
          counted: null,
        });
      return notFound();
    },
  });
  at('/labs/dem-tu');
  expect(await screen.findByText('WA')).toBeVisible();
  expect(screen.queryByText('Đang được tính')).not.toBeInTheDocument();
  expect(
    screen.queryByText(/sẽ được tính thay bài AC/),
  ).not.toBeInTheDocument();
  expect(fetch.mock.calls.some(([url]) => url.includes('cursor='))).toBe(false);

  await act(() =>
    stream.send({ type: 'submission', data: { ...wa, counted: selected } }),
  );
  const badge = await screen.findByText('Đang được tính');
  const warning = await screen.findByText(
    /Bài này sẽ được tính thay bài AC lúc/,
  );
  expect(badge.closest('li')).toContainElement(warning);
  expect(warning).toHaveTextContent('16:30 GMT+7');

  await act(() =>
    stream.send({
      type: 'published',
      data: {
        labId: lab.id,
        publishedAt: deadline,
        counted: { ...selected, final: true },
      },
    }),
  );
  expect(await screen.findByText('Được tính')).toBeVisible();
  expect(screen.queryByText('Đang được tính')).not.toBeInTheDocument();
  expect(warning).not.toBeInTheDocument();
});

function renderPublishedMarks(data: Extract<MyMark, { published: true }>) {
  render(
    <MemoryRouter>
      <MarksPanel
        marks={{
          resource: { state: 'ready', data },
          retry: vi.fn(),
          retrying: false,
          refreshError: undefined,
        }}
        onAppealSubmitted={vi.fn()}
      />
    </MemoryRouter>,
  );
}

it.each([null, '  '])(
  'giải thích khoản trừ thiếu lý do (%j) và giữ nguyên văn lý do có sẵn',
  (reason) => {
    const original = '  Hàm không gọi lại chính nó.\n  Xem dòng 8.  ';
    const deduction = {
      constraintId: 'C1',
      constraintText: 'Không dùng std::map.',
      deduction: 3,
      evidence: [
        { line: 2, text: 'std::map a;' },
        { line: 8, text: 'a.clear();' },
      ],
      reason,
      status: 'active' as const,
      appeal: null,
    };
    const data: MyMark = {
      labId: 'dem-tu',
      published: true,
      publishedAt: '2026-12-15T17:01:08.000Z',
      appealDeadline: '2026-12-22T17:01:08.000Z',
      mark: {
        submissionId: 'submission-1',
        judgeVerdict: 'AC',
        score: 4,
        computedScore: 4,
        baseScore: 10,
        deductions: [
          deduction,
          {
            ...deduction,
            constraintId: 'C2',
            constraintText: 'Dùng đệ quy.',
            reason: original,
          },
        ],
        history: [],
      },
    };
    renderPublishedMarks(data);
    expect(screen.getByText('TA xác nhận vi phạm ở dòng 2, 8.')).toBeVisible();
    const explanation = screen.getByText(/Hàm không gọi lại chính nó/);
    expect(explanation).toBeVisible();
    expect(explanation.textContent).toBe(original);
  },
);

it('khoản trừ đã gỡ sau khiếu nại không còn lời xác nhận vi phạm khi tải lại điểm', () => {
  const data: MyMark = {
    labId: 'dem-tu',
    published: true,
    publishedAt: '2026-12-15T17:01:08.000Z',
    appealDeadline: '2026-12-22T17:01:08.000Z',
    mark: {
      submissionId: 'submission-1',
      judgeVerdict: 'AC',
      score: 10,
      computedScore: 10,
      baseScore: 10,
      deductions: [
        {
          constraintId: 'C1',
          constraintText: 'Không dùng std::map.',
          deduction: 3,
          evidence: [{ line: 2, text: '// std::map' }],
          reason: null,
          status: 'removed',
          appeal: {
            id: 'appeal-1',
            labId: 'dem-tu',
            submissionId: 'submission-1',
            constraintId: 'C1',
            explanation: 'Đây là chú thích.',
            status: 'accepted',
            createdAt: '2026-12-16T17:01:08.000Z',
            decidedAt: '2026-12-17T17:01:08.000Z',
            decidedBy: { id: 'ta', displayName: 'TA A' },
            decisionReason: 'Đã đối chiếu và hoàn điểm.',
          },
        },
      ],
      history: [],
    },
  };
  renderPublishedMarks(data);
  expect(screen.getByText('đã gỡ')).toBeVisible();
  expect(screen.getByText('Đã đối chiếu và hoàn điểm.')).toBeVisible();
  expect(
    screen.getByText('10', { selector: '[data-slot="score-summary"] span' }),
  ).toBeVisible();
  expect(screen.queryByText(/TA .*xác nhận vi phạm/)).not.toBeInTheDocument();
});

it('published và mark làm mới điểm, hiển thị A1/A2 rồi quyết định khiếu nại', async () => {
  const stream = eventFixture();
  let marks: MyMark = { labId: 'dem-tu', published: false };
  let refused = 0;
  let pendingAppeals = 0;
  const appeal = {
    id: 'appeal-1',
    labId: 'dem-tu',
    submissionId: 'submission-1',
    constraintId: 'C1',
    explanation: 'Em muốn kiểm tra lại dòng này.',
    status: 'pending' as const,
    createdAt: deadline,
    decidedAt: null,
    decidedBy: null,
    decisionReason: null,
  };
  signedIn({
    labsResponse: () =>
      Response.json({
        labs: [
          catalogLab(
            marks.published ? { score: marks.mark.score, pendingAppeals } : {},
            marks.published ? marks.publishedAt : null,
          ),
        ],
      }),
    fallback: (path) => {
      if (path.endsWith('/mine/events')) return stream.response;
      if (path.endsWith('/submissions/mine'))
        return Response.json({
          submissions: [],
          nextCursor: null,
          counted: null,
        });
      if (path.endsWith('/marks/mine')) return Response.json(marks);
      if (path.endsWith('/appeals')) {
        const slugs = ['appeal-before-publish', 'submission-not-found'];
        const slug = slugs[refused++];
        if (slug)
          return Response.json(
            {
              title: 'Fixture refused',
              type: `https://leetkob.example/problems/${slug}`,
            },
            {
              status: slug === 'appeal-before-publish' ? 409 : 404,
              headers: { 'content-type': 'application/problem+json' },
            },
          );
        pendingAppeals = 1;
        return Response.json({ appeal }, { status: 201 });
      }
      return notFound();
    },
  });
  const user = userEvent.setup();
  at('/labs/dem-tu');
  expect(await screen.findByText('Chưa công bố')).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Khiếu nại C1' }),
  ).not.toBeInTheDocument();
  const deduction = {
    constraintId: 'C1',
    constraintText: 'Không dùng std::map.',
    deduction: 3,
    evidence: [{ line: 2, text: 'std::map a;' }],
    reason: 'Vi phạm ở dòng 2',
    status: 'active' as const,
    appeal: null,
  };
  const published: Extract<MyMark, { published: true }> = {
    labId: 'dem-tu',
    published: true,
    publishedAt: '2026-12-15T17:01:08.000Z',
    appealDeadline: '2026-12-22T17:01:08.000Z',
    mark: {
      submissionId: 'submission-1',
      judgeVerdict: 'AC',
      score: 7,
      computedScore: 7,
      baseScore: 10,
      deductions: [deduction],
      history: [],
    },
  };
  marks = published;
  await act(() =>
    stream.send({
      type: 'published',
      data: {
        labId: 'dem-tu',
        publishedAt: published.publishedAt,
        counted: null,
      },
    }),
  );
  const appealButton = await screen.findByRole('button', {
    name: 'Khiếu nại C1',
  });
  // Khi đã công bố, điểm lên đầu cột chính để khiếu nại có đủ chỗ đọc.
  const aside = within(screen.getByRole('main'));
  const sidebar = within(
    screen.getByRole('navigation', { name: 'Điều hướng chính' }),
  );
  expect(await sidebar.findByText('7/10')).toBeVisible();
  expect(
    aside.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
  ).toEqual(['Điểm', 'Đề bài', 'Ràng buộc', 'Bài nộp của tôi']);
  expect(
    within(screen.getByLabelText('Bài nộp')).queryByText('Điểm'),
  ).not.toBeInTheDocument();
  expect(aside.queryByText('Trực tiếp')).not.toBeInTheDocument();
  expect(aside.getByText('std::map a;').tagName).toBe('CODE');
  expect(
    aside.getByText('7').closest('[data-slot="score-summary"]'),
  ).toContainElement(aside.getByText('23/12/2026 00:01'));
  const showConstraints = screen.getByRole('button', {
    name: 'Hiện ràng buộc',
  });
  expect(showConstraints).toHaveAttribute('aria-expanded', 'false');
  await user.click(showConstraints);
  expect(
    screen.getByRole('button', { name: 'Thu gọn ràng buộc' }),
  ).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('16/12/2026 00:01')).toBeVisible();
  expect(screen.getByText('23/12/2026 00:01')).toBeVisible();
  await user.click(appealButton);
  await user.type(screen.getByLabelText('Lý do'), appeal.explanation);
  const action = within(screen.getByRole('dialog')).getByRole('button', {
    name: 'Gửi khiếu nại',
  });
  await user.click(action);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'appeal-before-publish',
  );
  await user.click(action);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'submission-not-found',
  );
  await user.click(action);
  expect(await screen.findByText('Chờ quyết định')).toBeVisible();
  const sidebarAppeal = await sidebar.findByRole('img', {
    name: '1 khiếu nại đang chờ',
  });
  expect(sidebarAppeal).toBeVisible();
  pendingAppeals = 0;
  marks = {
    ...published,
    mark: {
      ...published.mark,
      score: 8,
      deductions: [
        {
          ...deduction,
          appeal: {
            ...appeal,
            status: 'rejected',
            decidedAt: deadline,
            decidedBy: { id: 'ta', displayName: 'TA A' },
            decisionReason: 'Bằng chứng ở dòng 2 khớp.',
          },
        },
      ],
    },
  };
  await act(() =>
    stream.send({
      type: 'mark',
      data: { labId: 'dem-tu', submissionId: appeal.submissionId },
    }),
  );
  expect(await screen.findByText('Đã từ chối')).toBeVisible();
  expect(screen.getByText('Bằng chứng ở dòng 2 khớp.')).toBeVisible();
  expect(await sidebar.findByText('8/10')).toBeVisible();
  expect(sidebarAppeal).not.toBeInTheDocument();
});

it('lab đã đóng vẫn nhận Publish và giải thích điểm 0 khi không có bài nộp', async () => {
  const stream = eventFixture();
  let marks: MyMark = { labId: lab.id, published: false };
  const fetch = signedIn({
    labResponse: () => Response.json({ lab: { ...lab, phase: 'closed' } }),
    fallback: (path) => {
      if (path.endsWith('/mine/events')) return stream.response;
      if (path.endsWith('/marks/mine')) return Response.json(marks);
      if (path.endsWith('/submissions/mine'))
        return Response.json({
          submissions: [],
          nextCursor: null,
          counted: null,
        });
      return notFound();
    },
  });
  at('/labs/dem-tu');
  await screen.findByText('Chưa có điểm');
  expect(fetch.mock.calls.some(([path]) => path.endsWith('/mine/events'))).toBe(
    true,
  );
  expect(screen.queryByText('Trực tiếp')).not.toBeInTheDocument();
  const publishedAt = '2026-12-15T17:01:08.000Z';
  marks = {
    labId: lab.id,
    published: true,
    publishedAt,
    appealDeadline: '2026-12-22T17:01:08.000Z',
    mark: {
      submissionId: null,
      judgeVerdict: null,
      score: 0,
      computedScore: 0,
      baseScore: 0,
      deductions: [],
      history: [],
    },
  };
  await act(() =>
    stream.send({
      type: 'published',
      data: { labId: lab.id, publishedAt, counted: null },
    }),
  );
  const aside = within(screen.getByRole('main'));
  expect(await aside.findByText('Bạn không nộp bài cho lab này')).toBeVisible();
  // Điểm dùng cùng ScoreFigure với bài có nộp: số lớn và "/ 10" tách span.
  expect(
    aside
      .getByText('Bạn không nộp bài cho lab này')
      .closest('[data-slot="score-summary"]'),
  ).toHaveTextContent('0 / 10');
  expect(aside.queryByText('Điểm gốc · bài được tính')).not.toBeInTheDocument();
  expect(
    aside.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
  ).toEqual(['Điểm', 'Đề bài', 'Ràng buộc', 'Bài nộp của tôi']);
});

it('sinh viên nhập mã mời và đi đến lớp được server trả về', async () => {
  const memberships: string[] = [];
  const mock = signedIn({
    memberships,
    classResponse: () =>
      Response.json({ classes: [{ id: 'lop-1', name: 'Lớp 1' }] }),
    fallback: (path) => {
      if (path === '/classes/join') {
        memberships.push('lop-1');
        return Response.json(
          { class: { id: 'lop-1', name: 'Lớp 1' } },
          { status: 201 },
        );
      }
      return notFound();
    },
  });
  at('/join');
  const user = userEvent.setup();
  await user.type(
    await screen.findByLabelText('Mã mời của lớp'),
    'LOP1ABCD{Enter}',
  );
  expect(
    await screen.findByRole('heading', { name: 'Lớp 1', level: 1 }),
  ).toBeVisible();
  expect(
    mock.mock.calls.find(([path]) => path === '/classes/join')?.[1]?.body,
  ).toBe('{"inviteCode":"LOP1ABCD"}');
});

it('Vào lớp kiểm ô trống tại chỗ, Enter gửi và giữ mã khi server từ chối', async () => {
  const mock = signedIn({
    fallback: (path) =>
      path === '/classes/join'
        ? authProblem('invite-code-invalid', 404)
        : notFound(),
  });
  at('/join');
  const user = userEvent.setup();
  const form = await screen.findByRole('form', { name: 'Vào lớp' });
  const code = within(form).getByLabelText('Mã mời của lớp');
  await user.click(within(form).getByRole('button', { name: 'Vào lớp' }));
  expect(code).toHaveAccessibleDescription(/Nhập mã mời của lớp\./);
  expect(code).toHaveFocus();
  expect(mock.mock.calls.some(([path]) => path === '/classes/join')).toBe(
    false,
  );

  await user.type(code, '00000000{Enter}');
  expect(
    await within(notices()).findByText('(invite-code-invalid)'),
  ).toBeVisible();
  expect(within(form).queryByRole('alert')).not.toBeInTheDocument();
  expect(code).toHaveValue('00000000');
  expect(
    mock.mock.calls.filter(([path]) => path === '/classes/join'),
  ).toHaveLength(1);
});

it('danh sách lớp chuyển từ tải đến lab rỗng mà không dựng bảng hay card', async () => {
  let finish!: (value: Response) => void;
  signedIn({
    labsResponse: () =>
      new Promise<Response>((done) => {
        finish = done;
      }),
  });
  at('/');
  await screen.findByLabelText('Đang tải lớp học');
  const main = screen.getByRole('main');
  const title = within(main).getByRole('heading', { name: 'Lớp học' });
  expect(main.querySelector('.surface')).toBeNull();
  expect(within(main).queryByRole('table')).not.toBeInTheDocument();
  expect(within(main).queryByText('Chưa có lab nào')).not.toBeInTheDocument();
  expect(within(main).queryByText('Đang tải lớp học…')).not.toBeInTheDocument();
  await act(async () => finish(Response.json({ labs: [] })));
  // Trạng thái rỗng dùng chung một khung card, không có bảng.
  expect(
    within(main).getByText('Chưa có lab nào').closest('.surface'),
  ).not.toBeNull();
  expect(within(main).queryByRole('table')).not.toBeInTheDocument();
  expect(within(main).getByRole('heading', { name: 'Lớp học' })).toBe(title);
});

it('admin chờ danh sách lớp và hiện trạng thái rỗng khi API trả mảng rỗng', async () => {
  let finish!: (value: Response) => void;
  signedIn({
    role: 'admin',
    classResponse: () => Response.json({ classes: [] }),
    fallback: (path) =>
      path === '/admin/classes'
        ? new Promise<Response>((done) => {
            finish = done;
          })
        : notFound(),
  });
  at('/');
  await screen.findByLabelText('Đang tải dữ liệu');
  expect(screen.queryByText('Chưa có lớp nào')).not.toBeInTheDocument();
  await act(async () => finish(Response.json({ classes: [] })));
  expect(screen.getByText('Chưa có lớp nào')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Tạo lớp' })).toBeVisible();
});

it('trang chi tiết lớp của admin hiện lỗi tải lớp và cho thử lại', async () => {
  const classDetail = vi
    .fn<() => Response>()
    .mockImplementationOnce(() =>
      Response.json(
        {
          type: 'https://leetkob.example/problems/internal',
          title: 'Database unavailable',
        },
        {
          status: 503,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      ),
    )
    .mockImplementation(() =>
      Response.json({
        class: {
          id: 'lop-1',
          name: 'Lớp 1',
          inviteCode: 'LOP1ABCD',
          taCount: 1,
          studentCount: 0,
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      }),
    );
  signedIn({
    role: 'admin',
    classResponse: () =>
      Response.json({ classes: [{ id: 'lop-1', name: 'Lớp 1' }] }),
    fallback: (path) =>
      path === '/classes/lop-1' ? classDetail() : notFound(),
  });
  at('/classes/lop-1');

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Máy chủ đang gặp lỗi (internal)',
  );
  const main = screen.getByRole('main');
  fireEvent.click(within(main).getByRole('button', { name: 'Thử lại' }));

  expect(
    await within(main).findByRole('heading', { name: 'Lớp 1', level: 1 }),
  ).toBeVisible();
  expect(classDetail).toHaveBeenCalledTimes(2);
});

it.each([
  {
    first: async () => {
      throw new Error('offline');
    },
    message: 'Không kết nối được máy chủ (network)',
  },
  {
    first: async () =>
      Response.json(
        {
          type: 'https://leetkob.example/problems/internal',
          title: 'Service unavailable',
        },
        {
          status: 503,
          headers: { 'content-type': 'application/problem+json' },
        },
      ),
    message: 'Máy chủ đang gặp lỗi (internal)',
  },
])(
  'lab hiện $message và thử lại ngay tại khung lỗi',
  async ({ first, message }) => {
    let recover!: (response: Response) => void;
    const response = vi
      .fn<() => Promise<Response>>()
      .mockImplementationOnce(first)
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            recover = done;
          }),
      );
    signedIn({ labResponse: response });
    at('/labs/dem-tu');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(message);
    expect(
      screen.getByRole('heading', { name: 'Không tải được lab' }),
    ).toBeVisible();
    expect(document.title).toBe('Không tải được lab · LeeTKOB');
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    const retrying = within(alert).getByRole('button', { name: 'Đang tải…' });
    expect(retrying).toBeDisabled();
    fireEvent.click(retrying);
    expect(response).toHaveBeenCalledTimes(2);
    await act(async () => recover(Response.json({ lab })));
    expect(screen.getByRole('heading', { name: 'Đếm từ' })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  },
);

it.each([
  { status: 403, heading: 'Không có quyền xem lab này' },
  { status: 404, heading: 'Không tìm thấy lab' },
])('lab $status chỉ cho về Lớp học', async ({ status, heading }) => {
  signedIn({ labResponse: () => new Response(null, { status }) });
  at('/labs/dem-tu');
  expect(await screen.findByRole('heading', { name: heading })).toBeVisible();
  const main = screen.getByRole('main');
  expect(within(main).getByRole('alert')).toBeVisible();
  expect(within(main).getByRole('link', { name: 'Về Lớp học' })).toBeVisible();
  expect(
    within(main).queryByRole('button', { name: 'Thử lại' }),
  ).not.toBeInTheDocument();
});

it('401 trở về đăng nhập và đăng nhập xong mở lại đúng lab', async ({
  onTestFinished,
}) => {
  // An open response just past the local deadline triggers a second lab read.
  vi.setSystemTime(Date.parse(deadline) + 1_000);
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const response = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockImplementation(async () => Response.json({ lab }));
  const fetch = signedIn({ labResponse: response });
  const from = '/labs/dem-tu?mode=reading#de-bai';
  at(from, true);
  expect(
    await screen.findByRole('heading', { name: 'Đăng nhập' }),
  ).toBeVisible();
  expect(
    await within(notices()).findByText(/Phiên đăng nhập đã hết/),
  ).toBeVisible();
  expect(screen.getByTestId('route')).toHaveAttribute('data-from', from);
  expect(readToken()).toBeNull();
  fireEvent.change(screen.getByLabelText('Tên đăng nhập'), {
    target: { value: 'sinhvien.a' },
  });
  fireEvent.change(screen.getByLabelText('Mật khẩu'), {
    target: { value: 'fixture-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
  await waitFor(() => expect(response).toHaveBeenCalledTimes(3));
  expect(await screen.findByRole('heading', { name: 'Đếm từ' })).toBeVisible();
  expect(screen.getByTestId('route')).toHaveTextContent(from);
  expect(fetch.mock.calls.filter(([url]) => url === '/auth/me')).toHaveLength(
    2,
  );
  expect(readToken()).toBe('restored');
});

it('mở thẳng URL lúc chưa đăng nhập giữ cả query và fragment', async () => {
  const path = '/labs/dem-tu?mode=reading#de-bai';
  signedIn();
  saveToken(null);
  at(path, true);
  expect(
    await screen.findByRole('heading', { name: 'Đăng nhập' }),
  ).toBeVisible();
  expect(screen.getByTestId('route')).toHaveAttribute('data-from', path);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  loginAs('sinhvien.a');
  expect(await screen.findByRole('heading', { name: 'Đếm từ' })).toBeVisible();
  expect(screen.getByTestId('route')).toHaveTextContent(path);
});

it.each([
  { status: 204, concurrentExpiry: false },
  { status: 401, concurrentExpiry: false },
  { status: 204, concurrentExpiry: true },
])(
  'đăng xuất chờ POST ($status, 401 đồng thời: $concurrentExpiry) rồi bỏ URL cũ',
  async ({ status, concurrentExpiry }) => {
    let complete!: (response: Response) => void;
    let expire!: (response: Response) => void;
    const classResponse = vi.fn<() => Response | Promise<Response>>(notFound);
    if (concurrentExpiry) {
      classResponse.mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            expire = resolve;
          }),
      );
    }
    const fetch = signedIn({
      role: 'TA',
      nextRole: 'admin',
      classResponse,
      logoutResponse: () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    });
    at('/labs/dem-tu?mode=reading#de-bai', true);
    const user = userEvent.setup();
    expect(
      await screen.findByRole('heading', { name: 'Đếm từ' }),
    ).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: 'Tài khoản Sinh viên A' }),
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Đăng xuất' }),
    );
    expect(screen.getByTestId('route')).toHaveTextContent('/labs/dem-tu');
    expect(readToken()).toBe('fixture');
    expect(
      within(notices()).queryByText('Đã đăng xuất'),
    ).not.toBeInTheDocument();
    const requests = () =>
      fetch.mock.calls.filter(([url]) => url === '/auth/logout');
    expect(requests()).toHaveLength(1);
    const options = requests()[0]?.[1];
    expect(options?.method).toBe('POST');
    expect(new Headers(options?.headers).get('Authorization')).toBe(
      'Bearer fixture',
    );
    expect(options?.signal).toBeUndefined();
    if (concurrentExpiry) {
      await act(async () => expire(new Response(null, { status: 401 })));
      expect(readToken()).toBeNull();
      expect(screen.getByTestId('route')).toHaveTextContent('/labs/dem-tu');
      expect(screen.getByLabelText('Đang đăng xuất')).toBeInTheDocument();
    }
    await act(async () => complete(new Response(null, { status })));
    expect(
      await screen.findByRole('heading', { name: 'Đăng nhập' }),
    ).toBeVisible();
    expect(screen.getByTestId('route')).not.toHaveAttribute('data-from');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(await within(notices()).findByText('Đã đăng xuất')).toBeVisible();
    loginAs('admin');
    expect(
      await screen.findByRole('link', { name: 'Quản lý người dùng' }),
    ).toBeVisible();
    expect(screen.getByTestId('route').textContent).toBe('/');
    expect(
      screen.queryByRole('heading', { name: 'Không có quyền xem trang này' }),
    ).not.toBeInTheDocument();
    expect(requests()).toHaveLength(1);
  },
);

function loginAs(username: string) {
  fireEvent.change(screen.getByLabelText('Tên đăng nhập'), {
    target: { value: username },
  });
  fireEvent.change(screen.getByLabelText('Mật khẩu'), {
    target: { value: 'fixture-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
}

function notices() {
  return screen.getByRole('region', { name: 'Thông báo' });
}

function authProblem(slug: string, status: number) {
  return Response.json(
    {
      type: `https://leetkob.example/problems/${slug}`,
      title: 'Request refused',
    },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

it('đăng nhập sai giữ dữ liệu và hiện lỗi; đăng xuất yêu cầu API xoá phiên', async () => {
  const user = userEvent.setup();
  const fetch = signedIn();
  at('/');
  await user.click(
    await screen.findByRole('button', { name: 'Tài khoản Sinh viên A' }),
  );
  await user.click(await screen.findByRole('menuitem', { name: 'Đăng xuất' }));
  expect(
    await screen.findByRole('heading', { name: 'Đăng nhập' }),
  ).toBeVisible();
  expect(readToken()).toBeNull();
  expect(fetch.mock.calls.map(([url]) => url)).toContain('/auth/logout');
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(authProblem('unauthenticated', 401)),
  );
  fireEvent.change(screen.getByLabelText('Tên đăng nhập'), {
    target: { value: 'sinhvien.a' },
  });
  fireEvent.change(screen.getByLabelText('Mật khẩu'), {
    target: { value: 'fixture-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
  expect(
    await within(notices()).findByText(/Sai tên đăng nhập hoặc mật khẩu/),
  ).toHaveTextContent('(unauthenticated)');
  expect(
    within(screen.getByRole('form', { name: 'Đăng nhập' })).queryByRole(
      'alert',
    ),
  ).not.toBeInTheDocument();
  expect(screen.getByLabelText('Tên đăng nhập')).toHaveValue('sinhvien.a');
});

it('Đăng nhập để lỗi ô trống inline và đọc slug giới hạn từ server', async () => {
  const fetch = vi.fn(async (route: string) =>
    route === '/auth/login' ? authProblem('rate-limited', 429) : notFound(),
  );
  vi.stubGlobal('fetch', fetch);
  at('/login');
  const user = userEvent.setup();
  const username = screen.getByLabelText('Tên đăng nhập');
  const password = screen.getByLabelText('Mật khẩu');
  const submit = screen.getByRole('button', { name: 'Đăng nhập' });
  await user.click(submit);
  expect(username).toHaveAccessibleDescription('Nhập tên đăng nhập.');
  expect(password).toHaveAccessibleDescription('Nhập mật khẩu.');
  expect(username).toHaveFocus();
  expect(fetch.mock.calls.some(([route]) => route === '/auth/login')).toBe(
    false,
  );
  await user.type(username, 'sinhvien.a');
  expect(username).toHaveValue('sinhvien.a');
  await user.type(password, 'fixture-password{Enter}');
  expect(await within(notices()).findByText('(rate-limited)')).toBeVisible();
  expect(
    within(screen.getByRole('form', { name: 'Đăng nhập' })).queryByRole(
      'alert',
    ),
  ).not.toBeInTheDocument();
});

it('Đăng ký chặn mật khẩu nhập lại khác, hiện lỗi server và giữ luồng thành công', async () => {
  const register = vi
    .fn()
    .mockImplementationOnce(() => authProblem('conflict', 409))
    .mockImplementationOnce(() =>
      Response.json(
        { user: { id: 'student', role: 'student' } },
        { status: 201 },
      ),
    );
  vi.stubGlobal(
    'fetch',
    vi.fn(async (route: string, init?: RequestInit) =>
      route === '/auth/register' ? register(init?.body) : notFound(),
    ),
  );
  at('/register');
  const user = userEvent.setup();
  const form = await screen.findByRole('form', { name: 'Đăng ký' });
  const submit = within(form).getByRole('button', { name: 'Đăng ký' });
  fireEvent.change(within(form).getByLabelText('Tên hiển thị'), {
    target: { value: 'Sinh viên mới' },
  });
  fireEvent.change(within(form).getByLabelText('Tên đăng nhập'), {
    target: { value: 'sinhvien.moi' },
  });
  fireEvent.change(within(form).getByLabelText('Mật khẩu', { exact: true }), {
    target: { value: 'fixture-password-dai' },
  });
  const confirmation = within(form).getByLabelText('Nhập lại mật khẩu');
  fireEvent.change(confirmation, { target: { value: 'mot-mat-khau-khac' } });
  await user.click(submit);
  expect(confirmation).toHaveAccessibleDescription(
    'Mật khẩu nhập lại không khớp.',
  );
  expect(confirmation).toHaveFocus();
  expect(register).not.toHaveBeenCalled();

  fireEvent.change(confirmation, { target: { value: 'fixture-password-dai' } });
  await user.click(submit);
  expect(
    await within(notices()).findByText(/Tên đăng nhập đã có người dùng/),
  ).toHaveTextContent('(conflict)');
  expect(within(form).queryByRole('alert')).not.toBeInTheDocument();
  expect(register).toHaveBeenCalledExactlyOnceWith(
    JSON.stringify({
      displayName: 'Sinh viên mới',
      username: 'sinhvien.moi',
      password: 'fixture-password-dai',
    }),
  );
  await user.click(submit);
  expect(
    await screen.findByRole('heading', { name: 'Đăng nhập' }),
  ).toBeVisible();
  expect(
    within(notices()).getByText('Đã tạo tài khoản sinh viên'),
  ).toBeVisible();
});
