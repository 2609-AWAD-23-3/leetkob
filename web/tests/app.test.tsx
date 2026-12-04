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
import { readToken, saveToken } from '@/api';
import type { Lab, Role } from '@/api';
import { App } from '@/app/app';
import { CommandPalette, usePaletteItems } from '@/app/command-palette';

vi.mock('@/app/route-config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/app/route-config')>();
  return {
    ...actual,
    appRoutes: [
      {
        path: '/review-items/:itemId',
        breadcrumb: 'Chi tiết review',
        page: () => <h1>Mục review</h1>,
      },
      ...actual.appRoutes,
    ],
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
function signedIn({
  role = 'student',
  version = notFound,
  labResponse = () => Response.json({ lab }),
  classResponse = notFound,
  labsResponse = () => Response.json({ labs: [lab] }),
  memberships = ['lop-1'],
  logoutResponse = () => new Response(null, { status: 204 }),
  nextRole = role,
}: {
  role?: Role;
  version?: () => Response;
  labResponse?: () => Response | Promise<Response>;
  classResponse?: () => Response | Promise<Response>;
  labsResponse?: () => Response | Promise<Response>;
  memberships?: string[];
  logoutResponse?: () => Response | Promise<Response>;
  nextRole?: Role;
} = {}) {
  let user = {
    id: 'u1',
    username: 'sinhvien.a',
    displayName: 'Sinh viên A',
    role,
  };
  const mock = vi.fn(async (path: string, _options?: RequestInit) => {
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
        return notFound();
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
  expect(screen.getByRole('link', { name: 'Tài khoản TA' })).toBeVisible();
  expect(
    screen.queryByRole('link', { name: 'Vào lớp' }),
  ).not.toBeInTheDocument();
  expect(fetch.mock.calls.map(([url]) => url)).not.toContain('/labs/dem-tu');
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
  expect(
    screen.queryByRole('navigation', { name: 'Đường dẫn' }),
  ).not.toBeInTheDocument();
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

it('theme và Aa giữ lựa chọn sau khi dựng lại app', async () => {
  signedIn();
  const first = at('/');
  const theme = await screen.findByRole('button', {
    name: 'Bật giao diện tối',
  });
  const aa = (font: string) =>
    screen.getByRole('button', { name: 'Đổi font (hiện tại: ' + font + ')' });
  expect(document.documentElement.dataset.font).toBe('mono');
  fireEvent.click(theme);
  fireEvent.click(aa('IBM Plex Mono'));
  expect(document.documentElement.dataset.font).toBe('sans');
  fireEvent.click(aa('Plus Jakarta Sans'));
  expect(document.documentElement.dataset.font).toBe('serif');
  expect(localStorage.getItem('leetkob.theme')).toBe('dark');
  expect(localStorage.getItem('leetkob.font')).toBe('serif');
  first.unmount();
  at('/labs/dem-tu');
  expect(await screen.findByRole('heading', { name: 'Đếm từ' })).toBeVisible();
  expect(document.documentElement).toHaveClass('dark');
  expect(document.documentElement.dataset.font).toBe('serif');
  fireEvent.click(aa('Source Serif 4'));
  expect(document.documentElement.dataset.font).toBe('mono');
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
  const display = screen.getByRole('button', { name: 'Hiển thị' });
  expect(display).toHaveTextContent('Hiển thị');
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(
    await within(sidebar).findByRole('link', { name: 'Đếm từ' }),
  ).toHaveAttribute('aria-current', 'page');
  expect(
    within(sidebar).queryByRole('link', { name: 'Vào lớp' }),
  ).not.toBeInTheDocument();
  expect(
    within(sidebar).queryByRole('link', { name: 'Tài khoản TA' }),
  ).not.toBeInTheDocument();
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(display).toHaveAccessibleName('Hiển thị');
  expect(display).toHaveTextContent(/^$/);
  expect(
    within(sidebar).queryByRole('link', { name: 'Đếm từ' }),
  ).not.toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(display).toHaveTextContent('Hiển thị');
  const classButton = within(sidebar).getByRole('button', {
    name: 'Thu gọn hoặc mở lab của lop-1',
  });
  fireEvent.click(classButton);
  expect(classButton).toHaveAttribute('aria-expanded', 'false');
});

it('đổi cỡ và khoảng cách chữ bằng bàn phím rồi khôi phục sau khi dựng lại app', async () => {
  const user = userEvent.setup();
  signedIn();
  const first = at('/');
  const display = await screen.findByRole('button', { name: 'Hiển thị' });
  const root = document.documentElement;
  expect(root.dataset.textSize).toBe('normal');
  expect(root.dataset.textSpacing).toBe('normal');

  for (const name of ['Cỡ chữ: Rất lớn', 'Khoảng cách chữ: Rất rộng']) {
    display.focus();
    await user.keyboard('{Enter}');
    const item = await screen.findByRole('menuitemradio', { name });
    item.focus();
    await user.keyboard('{Enter}');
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
  await screen.findByRole('heading', { name: 'Lớp học' });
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

it('lab giữ khung, chỉ hiện panel khi DTO đã về', async () => {
  let resolve!: (response: Response) => void;
  signedIn({
    labResponse: () =>
      new Promise<Response>((done) => {
        resolve = done;
      }),
  });
  at('/labs/dem-tu');
  expect(await screen.findByLabelText('Đang tải lab')).toHaveAttribute(
    'aria-busy',
    'true',
  );
  const appShell = screen.getByRole('navigation', { name: 'Điều hướng chính' });
  const main = screen.getByRole('main');
  expect(main.querySelector('.skeleton')).toBeNull();
  expect(
    within(main).queryByRole('heading', { name: 'Đề bài' }),
  ).not.toBeInTheDocument();
  expect(within(main).queryByText('Đang tải lab…')).not.toBeInTheDocument();
  await act(async () =>
    resolve(Response.json({ lab: { ...lab, constraints: [] } })),
  );
  expect(screen.getByRole('heading', { name: 'Đếm từ' })).toBeVisible();
  expect(screen.getByText('Đọc <đầu vào> và in từ.')).toBeVisible();
  expect(screen.getByText('15/12/2026 23:59:00')).toBeVisible();
  expect(screen.getByText('Chưa có ràng buộc')).toBeVisible();
  expect(screen.getByText('Chưa có bài nộp')).toBeVisible();
  expect(screen.queryByText('0 bài')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Nộp bài' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  expect(screen.getByRole('navigation', { name: 'Điều hướng chính' })).toBe(
    appShell,
  );
  expect(screen.getByRole('main')).toBe(main);
});

it.each([
  { role: 'admin', path: '/ta-accounts', action: 'Tạo tài khoản TA' },
  { role: 'student', path: '/join', action: 'Vào lớp' },
] as const)(
  'action $action đọc được lý do khi focus và không kích hoạt',
  async ({ role, path, action }) => {
    signedIn({ role });
    at(path);
    const user = userEvent.setup();
    const button = await screen.findByRole('button', { name: action });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAccessibleDescription('Tính năng chưa khả dụng.');
    button.focus();
    await user.keyboard('{Enter}');
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-disabled', 'true');
  },
);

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
  expect(within(main).getByText('Chưa có lab nào')).toBeVisible();
  expect(main.querySelector('.surface')).toBeNull();
  expect(within(main).queryByRole('table')).not.toBeInTheDocument();
  expect(within(main).getByRole('heading', { name: 'Lớp học' })).toBe(title);
});

it('admin chờ danh sách lớp và hiện trạng thái rỗng khi API trả mảng rỗng', async () => {
  let finish!: (value: Response) => void;
  signedIn({
    role: 'admin',
    classResponse: () =>
      new Promise<Response>((done) => {
        finish = done;
      }),
  });
  at('/');
  await screen.findByLabelText('Đang tải lớp học');
  expect(screen.queryByText('Chưa có lớp nào')).not.toBeInTheDocument();
  await act(async () => finish(Response.json({ classes: [] })));
  expect(screen.getByText('Chưa có lớp nào')).toBeVisible();
  expect(screen.getByRole('main').querySelector('.surface')).toBeNull();
});

it('trang chi tiết lớp của admin hiện lỗi tải danh sách lớp và cho thử lại', async () => {
  const classResponse = vi
    .fn<() => Response>()
    .mockReturnValueOnce(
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
    .mockReturnValue(
      Response.json({ classes: [{ id: 'lop-1', name: 'Lớp 1' }] }),
    );
  signedIn({ role: 'admin', classResponse });
  at('/classes/lop-1');

  const pageTitle = await screen.findByRole('heading', { name: 'Lớp học' });
  const main = screen.getByRole('main');
  expect(main).toContainElement(pageTitle);
  expect(within(main).getByRole('alert')).toHaveTextContent(
    'Máy chủ đang gặp lỗi (internal)',
  );
  fireEvent.click(
    within(main).getByRole('button', { name: 'Thử tải lại tên lớp' }),
  );

  expect(
    await within(main).findByRole('heading', { name: 'Lớp 1' }),
  ).toBeVisible();
  expect(within(main).queryByRole('alert')).not.toBeInTheDocument();
  expect(classResponse).toHaveBeenCalledTimes(2);
});

it('lab hiện lỗi tại trang, Thử lại lấy dữ liệu mới', async () => {
  const response = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue(Response.json({ lab }));
  signedIn({ labResponse: response });
  at('/labs/dem-tu');
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Không kết nối được máy chủ (network)',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
  expect(await screen.findByRole('heading', { name: 'Đếm từ' })).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('401 trở về đăng nhập và đăng nhập xong mở lại đúng lab', async () => {
  const response = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValue(Response.json({ lab }));
  const fetch = signedIn({ labResponse: response });
  const from = '/labs/dem-tu?mode=reading#de-bai';
  at(from, true);
  expect(
    await screen.findByRole('heading', { name: 'Đăng nhập' }),
  ).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent('Phiên đăng nhập đã hết');
  expect(screen.getByTestId('route')).toHaveAttribute('data-from', from);
  expect(readToken()).toBeNull();
  fireEvent.change(screen.getByLabelText('Tên đăng nhập'), {
    target: { value: 'sinhvien.a' },
  });
  fireEvent.change(screen.getByLabelText('Mật khẩu'), {
    target: { value: 'fixture-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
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
    loginAs('admin');
    expect(
      await screen.findByRole('link', { name: 'Tài khoản TA' }),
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
    vi.fn().mockResolvedValue(new Response(null, { status: 401 })),
  );
  fireEvent.change(screen.getByLabelText('Tên đăng nhập'), {
    target: { value: 'sinhvien.a' },
  });
  fireEvent.change(screen.getByLabelText('Mật khẩu'), {
    target: { value: 'fixture-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Sai tên đăng nhập hoặc mật khẩu',
    ),
  );
  expect(screen.getByLabelText('Tên đăng nhập')).toHaveValue('sinhvien.a');
});
