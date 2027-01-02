import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, expect, it, vi } from 'vitest';
import { readToken, saveToken } from '@/api';
import type {
  Appeal,
  ClassInfo,
  LabContent,
  LabContentSnapshot,
  LabDeadlineChange,
  LabMarks,
  Mark,
  OwnProfile,
  ReviewItem,
  ReviewQueue,
  Role,
  SubmissionSummary,
  TaLab,
} from '@/api';
import { App } from '@/app/app';

// PA05-T05: TA and admin screens against a fake API. Each test checks the
// request the screen sends and how it shows the server's answer.

type Handler = (init: RequestInit | undefined) => Response | Promise<Response>;
const problem = (status: number, slug: string, title: string, extra = {}) =>
  Response.json(
    {
      type: `https://leetkob.example/problems/${slug}`,
      title,
      status,
      ...extra,
    },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );

const classInfo: ClassInfo = {
  id: 'lop-1',
  name: 'Lớp 1',
  inviteCode: 'LOP1ABCD',
  taCount: 1,
  studentCount: 1,
  createdAt: '2026-12-01T01:00:00.000Z',
  tas: [{ id: 'ta-1', displayName: 'TA Lớp 1' }],
};
const lab: TaLab = {
  id: 'lab-1',
  classId: 'lop-1',
  title: 'Đếm từ',
  statement: 'Đếm số từ.',
  opensAt: '2026-11-20T01:00:00.000Z',
  deadline: '2026-12-01T16:59:00.000Z',
  phase: 'closed',
  limits: { cpuTimeMs: 1000, memoryMb: 256 },
  constraints: [{ id: 'C1', text: 'Không dùng std::map.', deduction: 3 }],
  tests: [{ id: 't1', input: 'a b\n', expectedOutput: '2\n' }],
  modelCostCapUsd: 1,
  createdAt: '2026-11-19T01:00:00.000Z',
};
const item = (patch: Partial<ReviewItem>): ReviewItem => ({
  id: 'item-1',
  labId: 'lab-1',
  submissionId: 'sub-1',
  studentId: 's1',
  constraintId: 'C1',
  constraintText: 'Không dùng std::map.',
  deduction: 3,
  verdict: 'violation',
  source: 'hard_rule',
  evidence: [{ line: 1, text: '#include <map>' }],
  unsureCause: null,
  reason: 'Dùng <map> ở dòng 1.',
  createdAt: '2026-12-01T17:00:00.000Z',
  taDecision: null,
  taEvidence: [],
  reviewedBy: null,
  reviewedAt: null,
  ...patch,
});
const queue = (published = false): ReviewQueue => ({
  labId: 'lab-1',
  classId: 'lop-1',
  published,
  publishedAt: published ? '2026-12-02T01:00:00.000Z' : null,
  beforeDeadline: false,
  blockers: [],
  state: {
    queueItemCount: 2,
    passDecisionCount: 0,
    violationDecisionCount: 0,
    pendingCount: 2,
    samplingReady: true,
  },
  items: [
    item({}),
    item({
      id: 'item-2',
      studentId: 's2',
      submissionId: 'sub-2',
      verdict: 'unsure',
      source: 'model',
      unsureCause: 'cost_cap',
      evidence: [],
    }),
  ],
});
const sheet = (published = false): LabMarks => ({
  labId: 'lab-1',
  published,
  publishedAt: published ? '2026-12-02T01:00:00.000Z' : null,
  appealDeadline: published ? '2026-12-09T01:00:00.000Z' : null,
  marks: [
    {
      studentId: 's1',
      displayName: 'Sinh viên A',
      submissionId: 'sub-1',
      score: published ? 7 : null,
      deductionCount: 1,
      deductionTotal: 3,
      pendingAppealCount: published ? 1 : 0,
      acceptedAppealCount: 0,
      rejectedAppealCount: 0,
    },
    {
      studentId: 's2',
      displayName: 'Sinh viên B',
      submissionId: 'sub-2',
      score: published ? 10 : null,
      deductionCount: 0,
      deductionTotal: 0,
      pendingAppealCount: 0,
      acceptedAppealCount: 0,
      rejectedAppealCount: 0,
    },
  ],
});
const appeal: Appeal = {
  id: 'appeal-1',
  submissionId: 'sub-1',
  labId: 'lab-1',
  constraintId: 'C1',
  explanation: 'Em dùng <map> chỉ để in.',
  status: 'pending',
  createdAt: '2026-12-02T02:00:00.000Z',
  decidedBy: null,
  decidedAt: null,
  decisionReason: null,
};
const mark: Mark = {
  submissionId: 'sub-1',
  judgeVerdict: 'AC',
  baseScore: 10,
  computedScore: 7,
  score: 7,
  deductions: [
    {
      constraintId: 'C1',
      constraintText: 'Không dùng std::map.',
      deduction: 3,
      evidence: [{ line: 1, text: '#include <map>' }],
      reason: 'Dùng <map> ở dòng 1.',
      status: 'active',
      appeal,
    },
  ],
  history: [],
};
const code = '#include <map>\nint main() {}\n';

function labStream() {
  let controller: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({
    start(value) {
      controller = value;
    },
  });
  return {
    response: () =>
      new Response(stream, {
        headers: { 'content-type': 'text/event-stream' },
      }),
    send: (
      name: string,
      data: { labId: string; submissionId?: string } = { labId: 'lab-1' },
    ) =>
      controller.enqueue(
        new TextEncoder().encode(
          `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`,
        ),
      ),
  };
}

function signedIn(role: Role, routes: Record<string, Handler> = {}) {
  const user = { id: 'u1', username: 'user', displayName: 'Người dùng', role };
  const base: Record<string, Handler> = {
    'GET /auth/me': () =>
      Response.json({
        user,
        memberships:
          role === 'admin' ? [] : [{ userId: 'u1', classId: 'lop-1', role }],
      }),
    'GET /classes': () =>
      Response.json({ classes: [{ id: 'lop-1', name: 'Lớp 1' }] }),
    'GET /classes/lop-1/labs': () => Response.json({ labs: [lab] }),
    'GET /classes/lop-1': () => Response.json({ class: classInfo }),
    'GET /classes/lop-1/students': () =>
      Response.json({
        users: [
          {
            id: 's1',
            username: 'sv.a',
            displayName: 'Sinh viên A',
            role: 'student',
          },
        ],
      }),
    'GET /labs/lab-1': () => Response.json({ lab }),
    'GET /labs/lab-1/review-queue': () => Response.json(queue()),
    'GET /labs/lab-1/deadline': () => Response.json({ history: [] }),
    'GET /labs/lab-1/content': () =>
      Response.json({
        content: {
          statement: lab.statement,
          tests: lab.tests,
          constraints: lab.constraints,
        },
        revision: 0,
        blockedBy: null,
        constraintsLimited: true,
        history: [],
      }),
    'GET /labs/lab-1/marks': () => Response.json(sheet()),
    'GET /labs/lab-1/appeals?status=pending': () =>
      Response.json({ appeals: [] }),
    ...routes,
  };
  const mock = vi.fn(async (path: string, init?: RequestInit) => {
    const handler = base[`${init?.method ?? 'GET'} ${path}`];
    return handler ? handler(init) : new Response(null, { status: 404 });
  });
  saveToken('fixture');
  vi.stubGlobal('fetch', mock);
  return {
    mock,
    sent: (method: string, path: string) =>
      mock.mock.calls.filter(
        ([url, init]) => url === path && (init?.method ?? 'GET') === method,
      ),
  };
}

function at(path: string) {
  return render(
    <MemoryRouter basename="/app/" initialEntries={[`/app${path}`]}>
      <App />
    </MemoryRouter>,
  );
}

const body = (init: RequestInit | undefined) =>
  JSON.parse(String(init?.body)) as Record<string, unknown>;

// The login page loads this animation library after a password change. Its first
// load blocks the thread and spills into the next test, so load it up front.
beforeAll(async () => {
  await import('@/features/auth/login-motion');
});

it.each(['student', 'TA'] as const)(
  'tài khoản %s: cập nhật hồ sơ',
  async (role) => {
    let profile: OwnProfile = {
      id: 'u1',
      username: 'user',
      displayName: 'Người dùng',
      role,
      email: 'old@example.test',
    };
    const { sent } = signedIn(role, {
      'GET /auth/me': () => Response.json({ user: profile, memberships: [] }),
      'PATCH /auth/me': (init) => {
        expect(body(init)).toEqual({ displayName: 'Tên mới', email: null });
        profile = {
          id: profile.id,
          username: profile.username,
          role,
          displayName: 'Tên mới',
        };
        return Response.json({ user: profile });
      },
    });
    at('/account');
    await screen.findByRole('heading', { name: 'Tài khoản của tôi' });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Sửa thông tin' }));
    const edit = await screen.findByRole('dialog', {
      name: 'Sửa thông tin cá nhân',
    });
    const name = within(edit).getByLabelText('Tên hiển thị');
    const email = within(edit).getByLabelText(/Email liên hệ/);
    fireEvent.change(name, { target: { value: 'Tên mới' } });
    fireEvent.change(email, { target: { value: '' } });
    await user.click(
      within(edit).getByRole('button', { name: 'Lưu thông tin' }),
    );
    expect(
      await screen.findByText('Tên mới', { selector: 'dd' }),
    ).toBeVisible();
    expect(screen.getByText('Chưa có')).toBeVisible();
    expect(sent('PATCH', '/auth/me')).toHaveLength(1);
  },
);

it.each(['student', 'TA'] as const)(
  'tài khoản %s: đăng nhập lại sau khi đổi mật khẩu',
  async (role) => {
    let passwordAttempts = 0;
    const { sent } = signedIn(role, {
      'POST /auth/change-password': (init) => {
        expect(body(init)).toEqual({
          currentPassword: 'current test password',
          newPassword: 'new test password 123',
        });
        return ++passwordAttempts === 1
          ? problem(403, 'forbidden', 'Current password is incorrect.')
          : new Response(null, { status: 204 });
      },
    });
    at('/account');
    await screen.findByRole('heading', { name: 'Tài khoản của tôi' });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    const change = await screen.findByRole('dialog', { name: 'Đổi mật khẩu' });
    fireEvent.change(within(change).getByLabelText('Mật khẩu hiện tại'), {
      target: { value: 'current test password' },
    });
    fireEvent.change(
      within(change).getByLabelText('Mật khẩu mới', { exact: true }),
      { target: { value: 'new test password 123' } },
    );
    const confirmation = within(change).getByLabelText('Nhập lại mật khẩu mới');
    fireEvent.change(confirmation, { target: { value: 'does not match' } });
    const save = within(change).getByRole('button', { name: 'Lưu mật khẩu' });
    await user.click(save);
    expect(
      await within(change).findByText('Mật khẩu xác nhận chưa khớp.'),
    ).toBeVisible();
    expect(sent('POST', '/auth/change-password')).toHaveLength(0);
    fireEvent.change(confirmation, {
      target: { value: 'new test password 123' },
    });
    await user.click(save);
    expect(
      await within(change).findByText('Mật khẩu hiện tại không đúng.'),
    ).toBeVisible();
    expect(readToken()).toBe('fixture');
    await user.click(save);
    expect(
      await screen.findByText('Đã đổi mật khẩu. Hãy đăng nhập lại.'),
    ).toBeVisible();
    expect(
      await screen.findByRole('button', { name: 'Đăng nhập' }),
    ).toBeVisible();
    expect(readToken()).toBeNull();
  },
);

it('TA: lọc hộp thư khiếu nại theo trạng thái và mở chi tiết từ lớp khác', async () => {
  const inboxAppeal = {
    ...appeal,
    classId: 'lop-2',
    className: 'Lớp 2',
    labTitle: 'Lab lớp 2',
    student: { id: 's1', displayName: 'Sinh viên A' },
  };
  const { sent } = signedIn('TA', {
    'GET /ta/appeals?status=pending': () =>
      Response.json({ appeals: [inboxAppeal] }),
    'GET /ta/appeals?status=accepted': () => Response.json({ appeals: [] }),
    'GET /appeals/appeal-1': () => Response.json({ appeal }),
  });
  at('/ta/appeals');
  expect(
    await screen.findByRole('row', { name: /Sinh viên A.*Lab lớp 2/ }),
  ).toBeVisible();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Đã chấp nhận' }));
  expect(
    await screen.findByText('Chưa có khiếu nại ở trạng thái này'),
  ).toBeVisible();
  expect(sent('GET', '/ta/appeals?status=accepted')).toHaveLength(1);
  await user.click(screen.getByRole('button', { name: 'Chờ quyết định' }));
  await user.click(
    await screen.findByRole('link', {
      name: 'Mở khiếu nại C1 của Sinh viên A',
    }),
  );
  await screen.findByRole('link', { name: 'Khiếu nại của lab' });
  const back = screen.getByRole('link', { name: 'Quay lại' });
  expect(back).toHaveAttribute('href', '/app/ta/appeals');
  await user.click(back);
  expect(
    await screen.findByRole('heading', { name: 'Khiếu nại các lớp' }),
  ).toBeVisible();
});

it('TA: hàng chờ nêu bài chấm lỗi, thiếu verdict và đọc lịch sử của mục đã Publish', async () => {
  let published = false;
  const { sent } = signedIn('TA', {
    'GET /labs/lab-1/review-queue': () =>
      Response.json({
        ...queue(published),
        blockers: published
          ? []
          : [
              { kind: 'failed', submissionId: 'sub-failed', studentId: 's2' },
              {
                kind: 'missing-verdict',
                submissionId: 'sub-missing',
                studentId: 's2',
                constraintId: 'C2',
              },
              {
                kind: 'pending-review',
                submissionId: 'sub-1',
                studentId: 's1',
                constraintId: 'C1',
                reviewItemId: 'item-1',
              },
            ],
      }),
    'GET /review-items/item-1': () => Response.json({ item: item({}), code }),
    'GET /review-items/item-1/history': () =>
      Response.json({
        itemId: 'item-1',
        history: [
          {
            itemId: 'item-1',
            originalVerdict: 'violation',
            previous: 'pass',
            next: 'violation',
            changedBy: 'ta-1',
            changedByDisplayName: 'TA kiểm bài',
            changedAt: appeal.createdAt,
            evidence: [{ line: 1, text: '#include <map>' }],
          },
        ],
      }),
  });
  at('/labs/lab-1');
  const user = userEvent.setup();
  await user.click(await screen.findByText('Mục đang chặn Publish (3)'));
  expect(screen.getByText(/Chấm lỗi/)).toBeVisible();
  expect(screen.getByText(/Thiếu verdict/)).toBeVisible();
  published = true;
  await user.click(
    screen.getByRole('link', { name: 'Mở review Sinh viên A C1' }),
  );
  expect(sent('GET', '/review-items/item-1/history')).toHaveLength(0);
  await user.click(await screen.findByRole('button', { name: 'Xem lịch sử' }));
  expect(await screen.findByText('TA kiểm bài')).toBeVisible();
  expect(
    within(
      screen.getByRole('list', { name: 'Bằng chứng sau thay đổi' }),
    ).getByText('Dòng 1'),
  ).toBeVisible();
});

it('đề bài: sửa nội dung lab, cập nhật bản đọc và hiện lịch sử chỉnh sửa', async () => {
  const path = '/labs/lab-1/content';
  let snapshot: LabContentSnapshot = {
    content: {
      statement: lab.statement,
      tests: lab.tests,
      constraints: lab.constraints,
    },
    revision: 0,
    blockedBy: null,
    constraintsLimited: true,
    history: [],
  };
  const { sent } = signedIn('TA', {
    'GET /labs/lab-1': () =>
      Response.json({ lab: { ...lab, ...snapshot.content } }),
    [`GET ${path}`]: () => Response.json(snapshot),
    [`PATCH ${path}`]: (init) => {
      const { revision, ...content } = body(init) as LabContent & {
        revision: number;
      };
      snapshot = {
        ...snapshot,
        content,
        revision: revision + 1,
        history: [
          {
            revision: revision + 1,
            fields: ['statement', 'tests', 'constraints'],
            changedAt: lab.createdAt,
            changedBy: { id: 'u1', displayName: 'TA phụ trách' },
          },
        ],
      };
      return Response.json({ revision: snapshot.revision });
    },
  });
  at('/labs/lab-1/statement');
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole(
      'button',
      { name: 'Sửa nội dung' },
      { timeout: 3500 },
    ),
  );
  const dialog = within(
    screen.getByRole('dialog', { name: 'Sửa nội dung lab' }),
  );
  expect(dialog.getByLabelText('Đề bài')).toHaveValue(lab.statement);
  expect(dialog.getByLabelText('Input')).toHaveValue(lab.tests[0]?.input);
  expect(dialog.getByRole('button', { name: 'Thêm ràng buộc' })).toBeDisabled();
  fireEvent.change(dialog.getByLabelText('Đề bài'), {
    target: { value: 'Đề mới' },
  });
  fireEvent.change(dialog.getByLabelText('Output mong đợi'), {
    target: { value: '3\n' },
  });
  fireEvent.change(dialog.getByLabelText('Nội dung'), {
    target: { value: 'Không dùng sort.' },
  });
  await user.click(dialog.getByRole('button', { name: 'Lưu nội dung' }));
  expect(await screen.findByText('Đề mới')).toBeVisible();
  expect(await screen.findByText('Đề bài, Test case, Ràng buộc')).toBeVisible();
  expect(screen.getByText(/TA phụ trách/)).toBeVisible();
  expect(sent('PATCH', path).map(([, init]) => body(init))).toEqual([
    {
      revision: 0,
      statement: 'Đề mới',
      tests: [{ ...lab.tests[0], expectedOutput: '3\n' }],
      constraints: [{ ...lab.constraints[0], text: 'Không dùng sort.' }],
    },
  ]);
});

it('đề bài: mức trừ cũ quá hai chữ số không chặn việc sửa ràng buộc khác', async () => {
  const path = '/labs/lab-1/content';
  const constraints = [
    { id: 'C1', text: 'Ràng buộc cũ', deduction: 0.004 },
    { id: 'C2', text: 'Ràng buộc mới', deduction: 3 },
  ];
  const { sent } = signedIn('TA', {
    [`GET ${path}`]: () =>
      Response.json({
        content: { statement: lab.statement, tests: lab.tests, constraints },
        revision: 0,
        blockedBy: 'has-submissions',
        constraintsLimited: true,
        history: [],
      }),
    [`PATCH ${path}`]: () => Response.json({ revision: 1 }),
  });
  at('/labs/lab-1/statement');
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: /^Sửa/ }, { timeout: 3500 }),
  );
  const dialog = within(screen.getByRole('dialog'));
  const [old, current] = dialog.getAllByLabelText('Mức trừ');
  const save = dialog.getByRole('button', { name: /^Lưu/ });
  fireEvent.change(old!, { target: { value: '0.003' } });
  await user.click(save);
  expect(await dialog.findByRole('alert')).toHaveTextContent(
    'tối đa hai chữ số thập phân',
  );
  expect(sent('PATCH', path)).toHaveLength(0);
  fireEvent.change(old!, { target: { value: '0.004' } });
  fireEvent.change(current!, { target: { value: '2.5' } });
  await user.click(save);
  await waitFor(() => expect(sent('PATCH', path)).toHaveLength(1));
  expect(body(sent('PATCH', path)[0]?.[1]).constraints).toEqual([
    constraints[0],
    { ...constraints[1], deduction: 2.5 },
  ]);
});

it('đề bài: bài nộp đến trong lúc sửa lab giữ bản nhập và giải thích vì sao không lưu được', async () => {
  const path = '/labs/lab-1/content';
  const tests = Array.from({ length: 12 }, (_, index) => ({
    id: `t${index + 1}`,
    input: 'a b\n',
    expectedOutput: '2\n',
  }));
  let blockedBy: LabContentSnapshot['blockedBy'] = null;
  const { sent } = signedIn('TA', {
    [`GET ${path}`]: () =>
      Response.json({
        content: {
          statement: lab.statement,
          tests,
          constraints: lab.constraints,
        },
        revision: 0,
        blockedBy,
        constraintsLimited: true,
        history: [],
      }),
    [`PATCH ${path}`]: () => {
      blockedBy = 'has-submissions';
      return problem(409, 'lab-content-has-submissions', 'Lab has submissions');
    },
  });
  at('/labs/lab-1/statement');
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole(
      'button',
      { name: 'Sửa nội dung' },
      { timeout: 3500 },
    ),
  );
  const dialog = within(
    screen.getByRole('dialog', { name: 'Sửa nội dung lab' }),
  );
  fireEvent.change(dialog.getByLabelText('Đề bài'), {
    target: { value: 'Bản nhập của TA' },
  });
  const finalOutput = within(
    dialog.getByRole('group', { name: 'Test 12' }),
  ).getByLabelText('Output mong đợi');
  fireEvent.change(finalOutput, { target: { value: 'Đáp án TA vừa nhập\n' } });
  const save = dialog.getByRole('button', { name: 'Lưu nội dung' });
  await user.click(save);
  const alert = await dialog.findByRole('alert');
  expect(alert).toHaveTextContent(
    'Lab đã có bài nộp. Đề bài và test đã khóa. Bạn vẫn có thể sửa ràng buộc theo giới hạn.',
  );
  expect(save.closest('footer')).not.toBeNull();
  expect(save.closest('footer')).toContainElement(alert);
  expect(alert).toBeVisible();
  expect(dialog.getByLabelText('Đề bài')).toHaveValue('Bản nhập của TA');
  expect(finalOutput).toHaveValue('Đáp án TA vừa nhập\n');
  await user.click(dialog.getByRole('button', { name: 'Huỷ' }));
  expect(
    await screen.findByText(
      'Lab đã có bài nộp. Đề bài và test đã khóa. Bạn vẫn có thể sửa ràng buộc theo giới hạn.',
    ),
  ).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Sửa nội dung' }));
  expect(
    within(await screen.findByRole('dialog')).getByLabelText('Đề bài'),
  ).toBeDisabled();
  expect(sent('PATCH', path)).toHaveLength(1);
  expect(body(sent('PATCH', path)[0]?.[1])).toMatchObject({
    statement: 'Bản nhập của TA',
    tests: [
      ...tests.slice(0, 11),
      { ...tests[11], expectedOutput: 'Đáp án TA vừa nhập\n' },
    ],
  });
});

it('đề bài: TA xác nhận gia hạn theo giờ Việt Nam, cập nhật hạn và thấy lịch sử', async ({
  onTestFinished,
}) => {
  vi.setSystemTime(new Date('2026-12-02T01:00:00.000Z'));
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const path = '/labs/lab-1/deadline';
  const history: LabDeadlineChange[] = [];
  let current = lab;
  const { sent } = signedIn('TA', {
    'GET /labs/lab-1': () => Response.json({ lab: current }),
    [`GET ${path}`]: () => Response.json({ history }),
    [`PATCH ${path}`]: (init) => {
      const { deadline, reason } = body(init) as {
        deadline: string;
        reason: string;
      };
      const change = {
        previousDeadline: current.deadline,
        deadline,
        reason,
        changedAt: '2026-12-02T01:00:00.000Z',
        changedBy: { id: 'u1', displayName: 'TA phụ trách' },
      };
      history.push(change);
      current = { ...current, deadline, phase: 'open' };
      return Response.json({ change });
    },
  });
  at('/labs/lab-1/statement');
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Gia hạn' }));
  const dialog = screen.getByRole('dialog');
  const confirm = within(dialog).getByRole('button', {
    name: 'Xác nhận gia hạn',
  });
  expect(dialog).toHaveTextContent('01/12/2026 23:59:00');
  await user.click(confirm);
  expect(await within(dialog).findByText(/Hạn mới phải sau/)).toBeVisible();
  fireEvent.change(within(dialog).getByLabelText('Hạn mới'), {
    target: { value: '2026-12-05T23:30' },
  });
  await user.click(confirm);
  expect(await within(dialog).findByText(/Nhập lý do/)).toBeVisible();
  expect(sent('PATCH', path)).toHaveLength(0);
  await user.type(within(dialog).getByLabelText('Lý do'), 'Bù buổi thực hành');
  await user.click(confirm);
  expect(await screen.findByText('Lịch sử gia hạn')).toBeVisible();
  expect(screen.getByText('Bù buổi thực hành')).toBeVisible();
  expect(screen.getByText(/TA phụ trách/)).toBeVisible();
  await waitFor(() => {
    expect(screen.getAllByText('05/12/2026 23:30')).toHaveLength(2);
    expect(screen.getAllByText('còn 3 ngày')).toHaveLength(2);
  });
  expect(screen.getByText('05/12/2026 23:30:00')).toBeVisible();
  expect(sent('PATCH', path).map(([, init]) => body(init))).toEqual([
    { deadline: '2026-12-05T16:30:00.000Z', reason: 'Bù buổi thực hành' },
  ]);
});

it('đề bài: sau Publish, TA xem lịch sử nhưng không có nút gia hạn', async () => {
  signedIn('TA', {
    'GET /labs/lab-1/review-queue': () => Response.json(queue(true)),
    'GET /labs/lab-1/marks': () => Response.json(sheet(true)),
    'GET /labs/lab-1/deadline': () =>
      Response.json({
        history: [
          {
            previousDeadline: lab.deadline,
            deadline: '2026-12-02T00:00:00.000Z',
            changedAt: '2026-12-01T08:00:00.000Z',
            changedBy: { id: 'u1', displayName: 'TA phụ trách' },
            reason: 'Bù buổi thực hành',
          },
        ],
      }),
  });
  at('/labs/lab-1/statement');
  expect(await screen.findByText(/Hạn nộp đã khoá/)).toBeVisible();
  expect(await screen.findByText('Bù buổi thực hành')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Gia hạn' })).toBeNull();
});

it('bảng điểm: một dòng mỗi sinh viên, điểm sửa và điểm trừ tách biệt, hiện ba trạng thái khiếu nại', async () => {
  const published = sheet(true);
  Object.assign(published.marks[0]!, {
    score: 6.75,
    deductionCount: 2,
    deductionTotal: 3.5,
    pendingAppealCount: 1,
    acceptedAppealCount: 2,
    rejectedAppealCount: 1,
  });
  published.marks.push({
    studentId: 's3',
    displayName: 'Sinh viên C',
    submissionId: null,
    score: 0,
    deductionCount: 0,
    deductionTotal: 0,
    pendingAppealCount: 0,
    acceptedAppealCount: 0,
    rejectedAppealCount: 0,
  });
  signedIn('TA', {
    'GET /labs/lab-1/review-queue': () => Response.json(queue(true)),
    'GET /labs/lab-1/marks': () => Response.json(published),
  });
  at('/labs/lab-1/marks');
  const table = within(await screen.findByRole('table', { name: 'Bảng điểm' }));
  expect(
    await table.findByRole('columnheader', { name: 'Điểm trừ' }),
  ).toBeVisible();
  const student = within(
    await table.findByRole('row', { name: /Sinh viên A/ }),
  );
  expect(student.getByRole('cell', { name: '6,75' })).toBeVisible();
  expect(student.getByRole('cell', { name: '3,5' })).toBeVisible();
  for (const status of ['1 chờ', '2 chấp nhận', '1 từ chối'])
    expect(student.getByText(status)).toBeVisible();
  expect(student.getByRole('link')).toHaveAttribute(
    'href',
    '/app/labs/lab-1/marks/sub-1',
  );
  expect(
    within(table.getByRole('row', { name: /Sinh viên C/ })).getByText(
      'Không nộp',
    ),
  ).toBeVisible();
  expect(table.getAllByRole('row')).toHaveLength(4);
});

it('bảng điểm chỉ cho tải Excel và CSV sau Publish bằng phiên TA', async () => {
  let published = false;
  let downloadedName = '';
  const createUrl = vi.fn(() => 'blob:marks-csv');
  const revokeUrl = vi.fn();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL = createUrl;
      static override revokeObjectURL = revokeUrl;
    },
  );
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function (this: HTMLAnchorElement) {
      downloadedName = this.download;
    });
  try {
    const stream = labStream();
    const path = '/labs/lab-1/marks/export';
    const { sent } = signedIn('TA', {
      'GET /labs/lab-1/events': stream.response,
      'GET /labs/lab-1/marks': () => Response.json(sheet(published)),
      [`GET ${path}.csv`]: () =>
        new Response('\uFEFFMSSV,Họ tên,Username,Điểm\r\n', {
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="bang-diem-lab-1.csv"',
          },
        }),
      [`GET ${path}.xlsx`]: () =>
        new Response(new Uint8Array([80, 75, 3, 4]), {
          headers: {
            'Content-Type':
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition':
              'attachment; filename="bang-diem-lab-1.xlsx"',
          },
        }),
    });
    at('/labs/lab-1/marks');
    await screen.findByRole('table', { name: 'Bảng điểm' });
    expect(screen.queryByRole('button', { name: 'Xuất bảng điểm' })).toBeNull();
    expect(sent('GET', `${path}.xlsx`)).toHaveLength(0);
    expect(sent('GET', `${path}.csv`)).toHaveLength(0);
    published = true;
    stream.send('published');
    const user = userEvent.setup();
    for (const [format, label] of [
      ['xlsx', 'Excel (.xlsx)'],
      ['csv', 'CSV (.csv)'],
    ] as const) {
      await user.click(
        await screen.findByRole('button', { name: 'Xuất bảng điểm' }),
      );
      expect(screen.getAllByRole('menuitem')[0]).toHaveTextContent(
        'Excel (.xlsx)',
      );
      await user.click(screen.getByRole('menuitem', { name: label }));
      await waitFor(() =>
        expect(downloadedName).toBe(`bang-diem-lab-1.${format}`),
      );
      expect(
        new Headers(sent('GET', `${path}.${format}`)[0]?.[1]?.headers).get(
          'Authorization',
        ),
      ).toBe('Bearer fixture');
    }
    expect(createUrl).toHaveBeenCalledTimes(2);
    await waitFor(() =>
      expect(revokeUrl).toHaveBeenCalledWith('blob:marks-csv'),
    );
  } finally {
    click.mockRestore();
  }
});

it.each([
  { role: 'admin', path: '/labs/lab-1/marks' },
  { role: 'admin', path: '/review-items/item-1' },
  { role: 'admin', path: '/appeals/appeal-1' },
  { role: 'admin', path: '/classes/lop-1/labs/new' },
  { role: 'student', path: '/ta-accounts' },
  { role: 'student', path: '/users' },
  { role: 'student', path: '/labs/lab-1/appeals' },
  { role: 'TA', path: '/ta-accounts' },
  { role: 'TA', path: '/users' },
] as const)(
  '$role mở $path: trang 403, không gọi API của màn đó',
  async ({ role, path }) => {
    const { mock } = signedIn(role);
    at(path);
    expect(
      await screen.findByRole('heading', {
        name: 'Không có quyền xem trang này',
      }),
    ).toBeVisible();
    const called = mock.mock.calls.map(([url]) => url);
    expect(
      called.filter((url) =>
        /^\/(labs|review-items|appeals|admin)\//.test(url),
      ),
    ).toEqual([]);
  },
);

it('admin tạo tài khoản TA: kiểm mật khẩu trước, gửi role TA, hiện lỗi conflict', async () => {
  let users: unknown[] = [];
  const { sent } = signedIn('admin', {
    'GET /admin/users': () => Response.json({ users }),
    'POST /admin/users': (init) => {
      if (body(init).username === 'ta.trung')
        return problem(409, 'conflict', 'Username already exists');
      users = [
        { id: 'ta-2', username: 'ta.moi', displayName: 'TA Mới', role: 'TA' },
      ];
      return Response.json({ user: users[0] }, { status: 201 });
    },
  });
  at('/ta-accounts');
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: 'Tạo tài khoản TA' }),
  );
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByLabelText('Tên đăng nhập'), 'ta.trung');
  await user.type(within(dialog).getByLabelText('Tên hiển thị'), 'TA Trùng');
  await user.type(within(dialog).getByLabelText('Mật khẩu'), 'ngan');
  await user.click(
    within(dialog).getByRole('button', { name: 'Tạo tài khoản TA' }),
  );
  expect(within(dialog).getByRole('alert')).toHaveTextContent(
    'Mật khẩu 15–128 ký tự.',
  );
  expect(sent('POST', '/admin/users')).toHaveLength(0);

  await user.clear(within(dialog).getByLabelText('Mật khẩu'));
  await user.type(
    within(dialog).getByLabelText('Mật khẩu'),
    'mat-khau-du-dai-15',
  );
  await user.click(
    within(dialog).getByRole('button', { name: 'Tạo tài khoản TA' }),
  );
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    '(conflict)',
  );

  await user.clear(within(dialog).getByLabelText('Tên đăng nhập'));
  await user.type(within(dialog).getByLabelText('Tên đăng nhập'), 'ta.moi');
  await user.click(
    within(dialog).getByRole('button', { name: 'Tạo tài khoản TA' }),
  );
  expect(await screen.findByText('ta.moi')).toBeVisible();
  const request = sent('POST', '/admin/users').at(-1)?.[1];
  expect(body(request)).toEqual({
    username: 'ta.moi',
    displayName: 'TA Trùng',
    password: 'mat-khau-du-dai-15',
    role: 'TA',
  });
});

it('admin lọc TA và sinh viên, rồi đặt lại mật khẩu đúng tài khoản', async () => {
  const ta = {
    id: 'ta-1',
    username: 'ta.anh',
    displayName: 'Trợ giảng Anh',
    role: 'TA',
  };
  const student = {
    id: 'sv-1',
    username: 'sv.ha',
    displayName: 'Đỗ Hà',
    role: 'student',
  };
  const admin = {
    id: 'admin-1',
    username: 'admin.root',
    displayName: 'Admin Root',
    role: 'admin',
  };
  const { sent } = signedIn('admin', {
    'GET /admin/users': () => Response.json({ users: [ta, student, admin] }),
    'POST /admin/users/ta-1/password': () =>
      new Response(null, { status: 204 }),
    'POST /admin/users/sv-1/password': () =>
      new Response(null, { status: 204 }),
  });
  at('/users');
  const user = userEvent.setup();
  const table = await screen.findByRole('table', { name: 'Người dùng' });
  expect(within(table).getByText('ta.anh')).toBeVisible();
  expect(within(table).getByText('sv.ha')).toBeVisible();
  expect(within(table).queryByText('admin.root')).not.toBeInTheDocument();

  const search = screen.getByRole('searchbox', { name: 'Tìm người dùng' });
  const role = screen.getByRole('combobox', { name: 'Vai trò' });
  await user.type(search, 'do ha');
  expect(within(table).getByText('sv.ha')).toBeVisible();
  expect(within(table).queryByText('ta.anh')).not.toBeInTheDocument();
  await user.selectOptions(role, 'TA');
  expect(screen.getByText('Không tìm thấy người dùng phù hợp')).toBeVisible();
  await user.clear(search);
  await user.type(search, 'TA.ANH');
  expect(screen.getByText('ta.anh')).toBeVisible();

  for (const account of [ta, student]) {
    await user.clear(search);
    await user.selectOptions(role, account.role);
    const other = account === ta ? student : ta;
    expect(screen.queryByText(other.username)).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', {
        name: `Đặt lại mật khẩu của ${account.displayName}`,
      }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(account.username);
    await user.type(
      within(dialog).getByLabelText('Mật khẩu'),
      'mat-khau-du-dai-15',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Đặt mật khẩu' }),
    );
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    const requests = sent('POST', `/admin/users/${account.id}/password`);
    expect(requests).toHaveLength(1);
    expect(body(requests[0]?.[1])).toEqual({ password: 'mat-khau-du-dai-15' });
  }
});

it('admin tìm theo MSSV và chỉ gửi thông tin liên hệ đã sửa', async () => {
  let profile = {
    id: 'sv-1',
    username: 'sv.ha',
    displayName: 'Đỗ Hà',
    role: 'student',
    studentNumber: '00123',
    email: null,
  };
  const { sent } = signedIn('admin', {
    'GET /admin/users': () => Response.json({ users: [profile] }),
    'GET /admin/users/sv-1': () =>
      Response.json({
        user: profile,
        classes: [{ id: 'lop-1', name: 'Lớp 1' }],
      }),
    'PATCH /admin/users/sv-1': (init) => {
      profile = { ...profile, ...body(init) };
      return Response.json({ user: profile });
    },
  });
  at('/users');
  const user = userEvent.setup();
  await user.type(
    await screen.findByRole('searchbox', { name: 'Tìm người dùng' }),
    '00123',
  );
  await user.click(await screen.findByRole('link', { name: 'Đỗ Hà' }));
  expect(await screen.findByRole('heading', { name: 'Đỗ Hà' })).toBeVisible();
  expect(screen.getByText('00123')).toBeVisible();
  expect(
    within(screen.getByRole('main')).getByRole('link', { name: 'Lớp 1' }),
  ).toHaveAttribute('href', '/app/classes/lop-1');
  await user.click(screen.getByRole('button', { name: 'Sửa thông tin' }));
  const dialog = await screen.findByRole('dialog');
  await user.type(
    within(dialog).getByLabelText(/Email liên hệ/),
    'sv@example.test',
  );
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }));
  expect(await screen.findByText('sv@example.test')).toBeVisible();
  expect(body(sent('PATCH', '/admin/users/sv-1')[0]?.[1])).toEqual({
    email: 'sv@example.test',
  });
});

it('admin gán TA, gỡ TA và đổi mã mời đều qua hộp xác nhận hoặc form', async () => {
  const existingTa = {
    id: 'ta-1',
    username: 'ta.lop1',
    displayName: 'TA Lớp 1',
    role: 'TA',
  };
  const newTa = {
    id: 'ta-2',
    username: 'ta.lop2',
    displayName: 'TA Lớp 2',
    role: 'TA',
  };
  let assignedTas = [existingTa];
  const { sent } = signedIn('admin', {
    'GET /admin/classes/lop-1/tas': () => Response.json({ users: assignedTas }),
    'GET /admin/users?role=TA': () =>
      Response.json({ users: [existingTa, newTa] }),
    'POST /admin/classes/lop-1/tas': () => {
      assignedTas = [existingTa, newTa];
      return Response.json(
        { classId: 'lop-1', userId: 'ta-2', role: 'TA' },
        { status: 201 },
      );
    },
    'DELETE /admin/classes/lop-1/tas/ta-1': () => {
      assignedTas = [newTa];
      return new Response(null, { status: 204 });
    },
    'POST /admin/classes/lop-1/invite-code': () =>
      Response.json({ class: { ...classInfo, inviteCode: 'MOIMOI23' } }),
  });
  at('/classes/lop-1');
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Gán TA' }));
  let dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: 'Gán TA' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent(
    'Chọn một tài khoản TA.',
  );
  await user.selectOptions(
    within(dialog).getByLabelText('Tài khoản TA'),
    'ta-2',
  );
  await user.click(within(dialog).getByRole('button', { name: 'Gán TA' }));
  await waitFor(() =>
    expect(sent('POST', '/admin/classes/lop-1/tas')).toHaveLength(1),
  );
  expect(body(sent('POST', '/admin/classes/lop-1/tas')[0]?.[1])).toEqual({
    userId: 'ta-2',
  });
  const taTable = await screen.findByRole('table', { name: 'TA của lớp' });
  expect(await within(taTable).findByText('TA Lớp 2')).toBeVisible();

  await user.click(
    await screen.findByRole('button', { name: 'Gỡ TA Lớp 1 khỏi lớp' }),
  );
  dialog = await screen.findByRole('alertdialog');
  expect(dialog).toHaveTextContent('Gỡ TA Lớp 1 khỏi Lớp 1?');
  await user.click(within(dialog).getByRole('button', { name: 'Gỡ khỏi lớp' }));
  await waitFor(() =>
    expect(sent('DELETE', '/admin/classes/lop-1/tas/ta-1')).toHaveLength(1),
  );
  await waitFor(() =>
    expect(within(taTable).queryByText('TA Lớp 1')).not.toBeInTheDocument(),
  );

  await user.click(screen.getByRole('button', { name: 'Đổi mã mời' }));
  dialog = await screen.findByRole('alertdialog');
  expect(dialog).toHaveTextContent('Mã LOP1ABCD hết hiệu lực ngay.');
  await user.click(within(dialog).getByRole('button', { name: 'Đổi mã' }));
  await waitFor(() =>
    expect(sent('POST', '/admin/classes/lop-1/invite-code')).toHaveLength(1),
  );
});

it('TA thấy mã mời, lab, nút Tạo lab; gỡ sinh viên đã nộp hiện tên lỗi', async () => {
  signedIn('TA', {
    'DELETE /classes/lop-1/students/s1': () =>
      problem(409, 'student-has-submissions', 'Student has submissions'),
  });
  at('/classes/lop-1');
  expect(
    await screen.findByRole('heading', { name: 'Lớp 1', level: 1 }),
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Sao chép mã mời LOP1ABCD' }),
  ).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Gán TA' }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Tạo lab' })).toHaveAttribute(
    'href',
    '/app/classes/lop-1/labs/new',
  );
  const labs = await screen.findByRole('table', { name: 'Lab của lớp' });
  expect(within(labs).getByRole('link', { name: 'Đếm từ' })).toHaveAttribute(
    'href',
    '/app/labs/lab-1',
  );
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: 'Gỡ Sinh viên A khỏi lớp' }),
  );
  const dialog = await screen.findByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name: 'Gỡ khỏi lớp' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    'Sinh viên đã nộp bài, không gỡ khỏi lớp được (student-has-submissions)',
  );
});

it('TA tạo lab: đổi giờ Việt Nam sang UTC, gửi Idempotency-Key, giữ key khi thử lại', async () => {
  let attempts = 0;
  const { sent } = signedIn('TA', {
    'POST /classes/lop-1/labs': () => {
      attempts += 1;
      if (attempts === 1)
        return problem(503, 'internal', 'Database unavailable');
      return Response.json({ lab: { ...lab, id: 'lab-new' } }, { status: 201 });
    },
    'GET /labs/lab-new': () =>
      Response.json({ lab: { ...lab, id: 'lab-new' } }),
  });
  at('/classes/lop-1/labs/new');
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Tạo lab' }));
  expect(screen.getAllByRole('alert')[0]).toHaveTextContent(
    'Kiểm tra lại các ô bị đánh dấu.',
  );
  expect(sent('POST', '/classes/lop-1/labs')).toHaveLength(0);

  fireEvent.change(screen.getByLabelText('Tên lab'), {
    target: { value: 'Lab mới' },
  });
  fireEvent.change(screen.getByLabelText('Đề bài'), {
    target: { value: 'Đề bài.' },
  });
  fireEvent.change(screen.getByLabelText('Mở nhận bài (không bắt buộc)'), {
    target: { value: '2030-01-01T07:00' },
  });
  fireEvent.change(screen.getByLabelText('Hạn nộp'), {
    target: { value: '2030-01-31T23:59' },
  });
  fireEvent.change(screen.getByLabelText('Cost cap mô hình (USD)'), {
    target: { value: '0.5' },
  });
  fireEvent.change(screen.getByLabelText('Input'), {
    target: { value: '2 3' },
  });
  fireEvent.change(screen.getByLabelText('Output mong đợi'), {
    target: { value: '5' },
  });
  await user.click(screen.getByRole('button', { name: 'Thêm ràng buộc' }));
  fireEvent.change(screen.getByLabelText('Nội dung'), {
    target: { value: 'Không dùng biến toàn cục.' },
  });
  const deduction = screen.getByLabelText('Mức trừ');
  expect(deduction).toHaveAttribute('step', '0.01');
  fireEvent.change(deduction, { target: { value: '0.004' } });
  await user.click(screen.getByRole('button', { name: 'Tạo lab' }));
  expect(sent('POST', '/classes/lop-1/labs')).toHaveLength(0);
  fireEvent.change(deduction, { target: { value: '2' } });
  await user.click(screen.getByRole('button', { name: 'Tạo lab' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('(internal)');
  await user.click(screen.getByRole('button', { name: 'Tạo lab' }));
  expect(
    await screen.findByRole('heading', { name: 'Đếm từ', level: 1 }),
  ).toBeVisible();

  const [first, second] = sent('POST', '/classes/lop-1/labs').map(
    ([, init]) => init,
  );
  const key = new Headers(first?.headers).get('Idempotency-Key');
  expect(key).toMatch(/^[0-9a-f-]{36}$/);
  expect(new Headers(second?.headers).get('Idempotency-Key')).toBe(key);
  expect(body(second)).toEqual({
    title: 'Lab mới',
    statement: 'Đề bài.',
    opensAt: '2030-01-01T00:00:00.000Z',
    deadline: '2030-01-31T16:59:00.000Z',
    limits: { cpuTimeMs: 1000, memoryMb: 256 },
    modelCostCapUsd: 0.5,
    tests: [{ id: 't1', input: '2 3', expectedOutput: '5' }],
    constraints: [
      { id: 'C1', text: 'Không dùng biến toàn cục.', deduction: 2 },
    ],
  });
});

it('TA tạo lab bằng tệp tests: gửi multipart với phần lab và testsFile', async () => {
  const { sent } = signedIn('TA', {
    'POST /classes/lop-1/labs': () =>
      Response.json({ lab: { ...lab, id: 'lab-new' } }, { status: 201 }),
    'GET /labs/lab-new': () =>
      Response.json({ lab: { ...lab, id: 'lab-new' } }),
  });
  at('/classes/lop-1/labs/new');
  const user = userEvent.setup();
  fireEvent.change(await screen.findByLabelText('Tên lab'), {
    target: { value: 'Lab tệp' },
  });
  fireEvent.change(screen.getByLabelText('Đề bài'), {
    target: { value: 'Đề.' },
  });
  fireEvent.change(screen.getByLabelText('Hạn nộp'), {
    target: { value: '2030-01-31T23:59' },
  });
  const sources = screen.getAllByRole('radio', { name: 'Tải tệp JSON' });
  await user.click(sources[0]!);
  const file = new File(
    ['{"tests":[{"id":"t1","input":"","expectedOutput":""}]}'],
    'tests.json',
    {
      type: 'application/json',
    },
  );
  await user.upload(screen.getByLabelText('Tệp tests JSON'), file);
  await user.click(screen.getByRole('button', { name: 'Tạo lab' }));
  await screen.findByRole('heading', { name: 'Đếm từ', level: 1 });
  const form = sent('POST', '/classes/lop-1/labs')[0]?.[1]?.body;
  expect(form).toBeInstanceOf(FormData);
  const parts = form as FormData;
  expect(parts.get('testsFile')).toBeInstanceOf(File);
  const labPart = JSON.parse(String(parts.get('lab'))) as Record<
    string,
    unknown
  >;
  expect(labPart.tests).toBeUndefined();
  expect(labPart.constraints).toEqual([]);
});

it('review queue: tên sinh viên, lọc, Publish bị từ chối hiện số mục còn chờ', async () => {
  const { sent } = signedIn('TA', {
    'POST /labs/lab-1/publish': () =>
      problem(409, 'pending-reviews', 'Pending reviews', { pendingCount: 2 }),
    'POST /labs/lab-1/review-queue/confirm-passes': () =>
      Response.json({ confirmedCount: 0, state: queue().state }),
  });
  at('/labs/lab-1');
  const table = await screen.findByRole('table', { name: 'Review queue' });
  expect(await within(table).findByText('Sinh viên A')).toBeVisible();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /^unsure/ }));
  expect(within(table).queryByText('Sinh viên A')).not.toBeInTheDocument();
  expect(within(table).getByText('Sinh viên B')).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Publish' }));
  const dialog = await screen.findByRole('alertdialog');
  expect(dialog).toHaveTextContent('Publish điểm lab Đếm từ?');
  expect(dialog).toHaveTextContent('2 sinh viên của lớp sẽ thấy điểm');
  await user.click(within(dialog).getByRole('button', { name: 'Publish' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    'Còn 2 mục chưa chấm hoặc chưa review, chưa thể Publish (pending-reviews)',
  );
  expect(within(dialog).getByRole('alert')).toHaveTextContent(
    'Bài chấm lỗi thì bấm “Chấm lại”',
  );
  expect(sent('POST', '/labs/lab-1/publish')).toHaveLength(1);
});

it.each([
  [
    'hết ngân sách hiện bằng tiếng Việt',
    'cost_cap',
    'Lab model cost cap reached ($0.998400 spent, $0.001600 reserved of $1.000000 cap); semantic evaluation skipped for TA review.',
    'Lab đã hết ngân sách gọi model: đã dùng 0,9984 USD, đang giữ chỗ 0,0016 USD, giới hạn 1 USD. Model chưa xét ràng buộc này, TA cần tự xem code.',
  ],
  [
    'hết ngân sách có thêm khoản lượt này cần',
    'cost_cap',
    'Lab model cost cap reached ($0.998400 spent, $0.000000 already reserved, $0.007604 needed of $1.000000 cap); semantic evaluation skipped for TA review.',
    'Lab đã hết ngân sách gọi model: đã dùng 0,9984 USD, đang giữ chỗ 0 USD, lượt này cần giữ 0,007604 USD, giới hạn 1 USD. Model chưa xét ràng buộc này, TA cần tự xem code.',
  ],
  [
    'lời của model giữ nguyên dù chép câu hệ thống',
    'model_unsure',
    'Lab model cost cap reached ($0.998400 spent, $0.001600 reserved of $1.000000 cap); semantic evaluation skipped for TA review.',
    'Lab model cost cap reached ($0.998400 spent, $0.001600 reserved of $1.000000 cap); semantic evaluation skipped for TA review.',
  ],
  [
    'câu không đúng mẫu giữ nguyên',
    'cost_cap',
    'Budget lease was lost.',
    'Budget lease was lost.',
  ],
])('lý do của pipeline: %s', async (_name, unsureCause, reason, shown) => {
  signedIn('TA', {
    'GET /review-items/item-1': () =>
      Response.json({
        item: item({
          verdict: 'unsure',
          source: 'model',
          evidence: [],
          unsureCause,
          reason,
        }),
        code,
      }),
  });
  at('/review-items/item-1');
  expect(await screen.findByText(shown)).toBeVisible();
});

it('TA realtime: cập nhật Review queue theo lô, giữ bộ lọc và dùng focus để tải lại sau lỗi', async ({
  onTestFinished,
}) => {
  const stream = labStream();
  let current = queue();
  let failRefresh = false;
  const path = '/labs/lab-1/review-queue';
  const { sent } = signedIn('TA', {
    'GET /labs/lab-1/events': stream.response,
    [`GET ${path}`]: () =>
      failRefresh
        ? new Response(null, { status: 503 })
        : Response.json(current),
  });
  at('/labs/lab-1?filter=unsure');
  const tab = await screen.findByRole(
    'link',
    { name: 'Review queue 2' },
    { timeout: 3500 },
  );
  await waitFor(() =>
    expect(sent('GET', '/labs/lab-1/events')).toHaveLength(1),
  );
  expect(screen.getByText('Đang kết nối')).toHaveAttribute('role', 'status');
  stream.send('snapshot');
  await screen.findByText('Trực tiếp');
  expect(screen.queryByText('Đang kết nối')).not.toBeInTheDocument();
  await waitFor(() => expect(sent('GET', path)).toHaveLength(2));
  stream.send('review', { labId: 'lab-other' });
  stream.send('future');
  await act(() => new Promise((resolve) => setTimeout(resolve, 350)));
  expect(sent('GET', path)).toHaveLength(2);
  current = {
    ...current,
    state: { ...current.state, pendingCount: 1, passDecisionCount: 1 },
    items: [current.items[0]!, { ...current.items[1]!, taDecision: 'pass' }],
  };
  stream.send('review');
  stream.send('submission', { labId: 'lab-1', submissionId: 'sub-2' });
  await waitFor(() => expect(tab).toHaveTextContent('Review queue 1'));
  expect(sent('GET', path)).toHaveLength(3);
  expect(sent('GET', '/labs/lab-1/events')).toHaveLength(1);
  expect(screen.getByRole('button', { name: /^unsure/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  failRefresh = true;
  stream.send('review');
  expect(
    await screen.findByText(
      'Chưa tải được dữ liệu mới. Đang hiện lần tải trước.',
    ),
  ).toBeVisible();
  expect(tab).toHaveTextContent('Review queue 1');
  failRefresh = false;
  current = {
    ...current,
    state: { ...current.state, pendingCount: 0, passDecisionCount: 2 },
  };
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('visible');
  onTestFinished(() => {
    visibility.mockRestore();
  });
  fireEvent(document, new Event('visibilitychange'));
  await waitFor(() => expect(tab).toHaveTextContent('Review queue 0'));
  expect(
    screen.queryByText('Chưa tải được dữ liệu mới. Đang hiện lần tải trước.'),
  ).toBeNull();
});

it('TA realtime: tab Bài nộp làm mới các trang đã tải khi có bài mới', async () => {
  const stream = labStream();
  const base: SubmissionSummary = {
    id: 'attempt-1',
    labId: 'lab-1',
    studentId: 's1',
    submittedAt: '2026-12-01T12:00:00.000Z',
    status: 'judged',
    verdict: 'AC',
  };
  const head = '/labs/lab-1/submissions?limit=50';
  const next = head + '&cursor=older';
  let latest: SubmissionSummary = base;
  const { sent } = signedIn('TA', {
    'GET /labs/lab-1/events': stream.response,
    [`GET ${head}`]: () =>
      Response.json({ submissions: [latest], nextCursor: 'older' }),
    [`GET ${next}`]: () =>
      Response.json({
        submissions:
          latest === base
            ? [{ ...base, id: 'attempt-older' }]
            : [base, { ...base, id: 'attempt-older' }],
        nextCursor: null,
      }),
  });
  at('/labs/lab-1/submissions');
  const user = userEvent.setup();
  const table = await screen.findByRole(
    'table',
    { name: 'Mọi bài nộp của lab' },
    { timeout: 3500 },
  );
  await user.click(screen.getByRole('button', { name: 'Tải thêm' }));
  await waitFor(() =>
    expect(within(table).getAllByRole('row')).toHaveLength(3),
  );
  expect(sent('GET', head)).toHaveLength(1);
  latest = { ...base, id: 'attempt-new', status: 'queued', verdict: null };
  stream.send('submission', { labId: 'lab-1', submissionId: latest.id });
  await waitFor(() =>
    expect(within(table).getAllByRole('row')).toHaveLength(4),
  );
  expect(sent('GET', head)).toHaveLength(2);
  expect(sent('GET', next)).toHaveLength(2);
});

it('TA realtime: vẫn cập nhật Bài nộp và Review queue khi SSE đến nhanh hơn API', async ({
  onTestFinished,
}) => {
  const stream = labStream();
  const submissionsPath = '/labs/lab-1/submissions?limit=50';
  const queuePath = '/labs/lab-1/review-queue';
  const row: SubmissionSummary = {
    id: 'attempt-1',
    labId: 'lab-1',
    studentId: 's1',
    submittedAt: '2026-12-01T12:00:00.000Z',
    status: 'queued',
    verdict: null,
  };
  const initialQueue = queue();
  let visibleRows = 1;
  type Pending = { signal: AbortSignal; finish: () => void };
  const submissionLoads: Pending[] = [];
  const queueLoads: Pending[] = [];
  const marksLoads: Pending[] = [];
  const loads = [submissionLoads, queueLoads, marksLoads];
  function respond(
    response: Response,
    requests: Pending[],
    init: RequestInit | undefined,
  ) {
    if (visibleRows === 1) return response;
    return new Promise<Response>((resolve) => {
      requests.push({ signal: init!.signal!, finish: () => resolve(response) });
    });
  }
  const { sent } = signedIn('TA', {
    'GET /labs/lab-1/events': stream.response,
    [`GET ${submissionsPath}`]: (init) =>
      respond(
        Response.json({
          submissions: Array.from({ length: visibleRows }, (_, index) => ({
            ...row,
            id: `attempt-${index + 1}`,
          })),
          nextCursor: null,
        }),
        submissionLoads,
        init,
      ),
    [`GET ${queuePath}`]: (init) =>
      respond(
        Response.json({
          ...initialQueue,
          state: { ...initialQueue.state, queueItemCount: visibleRows + 1 },
        }),
        queueLoads,
        init,
      ),
    'GET /labs/lab-1/marks': (init) => {
      const current = sheet(false);
      current.marks[0]!.displayName = `Sinh viên ${visibleRows}`;
      return respond(Response.json(current), marksLoads, init);
    },
  });
  at('/labs/lab-1/submissions');
  const table = await screen.findByRole(
    'table',
    { name: 'Mọi bài nộp của lab' },
    { timeout: 3500 },
  );
  await within(table).findByText('Sinh viên 1');
  expect(within(table).getAllByRole('row')).toHaveLength(2);

  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  async function nextSubmission(count: number) {
    visibleRows = count;
    await act(async () => {
      stream.send('submission', {
        labId: 'lab-1',
        submissionId: `attempt-${count}`,
      });
      await vi.advanceTimersByTimeAsync(400);
    });
  }
  async function finishLoad(index: number) {
    await act(async () => {
      for (const requests of loads) requests[index]!.finish();
    });
  }

  await nextSubmission(2);
  await nextSubmission(3);
  await nextSubmission(4);
  // Two further batches arrive before the first load finishes.
  await finishLoad(0);
  expect(within(table).getAllByRole('row')).toHaveLength(3);
  expect(within(table).getAllByText('Sinh viên 2')).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'Review queue 3' })).toBeVisible();
  for (const requests of loads) {
    expect(requests).toHaveLength(2);
    expect(requests.every(({ signal }) => !signal.aborted)).toBe(true);
  }

  await nextSubmission(5);
  await finishLoad(1);
  expect(within(table).getAllByRole('row')).toHaveLength(5);
  expect(screen.getByRole('link', { name: 'Review queue 5' })).toBeVisible();
  await finishLoad(2);
  expect(within(table).getAllByRole('row')).toHaveLength(6);
  expect(screen.getByRole('link', { name: 'Review queue 6' })).toBeVisible();
  expect(table).not.toHaveAttribute('aria-busy');
  expect(sent('GET', submissionsPath)).toHaveLength(4);
  expect(sent('GET', queuePath)).toHaveLength(4);
  expect(sent('GET', '/labs/lab-1/marks')).toHaveLength(4);
});

it('TA realtime: khiếu nại đến và quyết định mới hiện trong đúng bộ lọc', async () => {
  const stream = labStream();
  let list: Appeal[] = [];
  let appealCount = 0;
  const { sent } = signedIn('TA', {
    'GET /labs/lab-1/events': stream.response,
    'GET /labs/lab-1/review-queue': () => Response.json(queue(true)),
    'GET /labs/lab-1/marks': () => {
      const current = sheet(true);
      current.marks[0]!.pendingAppealCount = appealCount;
      return Response.json(current);
    },
    'GET /labs/lab-1/appeals?status=pending': () =>
      Response.json({
        appeals: list.filter(({ status }) => status === 'pending'),
      }),
    'GET /labs/lab-1/appeals': () => Response.json({ appeals: list }),
  });
  at('/labs/lab-1/appeals?filter=all');
  await screen.findByText('Chưa có khiếu nại', {}, { timeout: 3500 });
  const marksPath = '/labs/lab-1/marks';
  await waitFor(() => expect(sent('GET', marksPath)).toHaveLength(1));
  list = [appeal];
  appealCount = 1;
  stream.send('appeal');
  const table = await screen.findByRole('table', { name: 'Khiếu nại của lab' });
  expect(await within(table).findByText('Chờ quyết định')).toBeVisible();
  await screen.findByRole('link', { name: 'Khiếu nại 1' });
  list = [{ ...appeal, status: 'accepted' }];
  appealCount = 0;
  stream.send('mark', { labId: 'lab-1', submissionId: appeal.submissionId });
  expect(await within(table).findByText('Đã chấp nhận')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Tất cả' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(sent('GET', marksPath)).toHaveLength(3);
});

it('TA realtime: Publish ở phiên khác khóa chỉnh sửa và gia hạn ngay trên Đề bài', async () => {
  const stream = labStream();
  let published = false;
  signedIn('TA', {
    'GET /labs/lab-1/events': stream.response,
    'GET /labs/lab-1/marks': () => Response.json(sheet(published)),
    'GET /labs/lab-1/review-queue': () => Response.json(queue(published)),
    'GET /labs/lab-1/content': () =>
      Response.json({
        content: {
          statement: lab.statement,
          tests: lab.tests,
          constraints: lab.constraints,
        },
        revision: 0,
        blockedBy: published ? 'published' : null,
        constraintsLimited: true,
        history: [],
      }),
  });
  at('/labs/lab-1/statement');
  const edit = await screen.findByRole(
    'button',
    { name: 'Sửa nội dung' },
    { timeout: 3500 },
  );
  expect(edit).toBeEnabled();
  expect(await screen.findByRole('button', { name: 'Gia hạn' })).toBeEnabled();
  published = true;
  stream.send('published');
  expect(
    await screen.findByText('Lab đã công bố điểm. Nội dung đã khoá.'),
  ).toBeVisible();
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Gia hạn' })).toBeNull(),
  );
  expect(edit).toBeDisabled();
});

it('mở một bài theo sinh viên và quay lại đúng tab gốc', async () => {
  const base = queue();
  const extraPass = item({
    id: 'item-3',
    constraintId: 'C2',
    verdict: 'pass',
    evidence: [],
  });
  const sampledPass = { ...extraPass, id: 'item-4', constraintId: 'C3' };
  const { sent } = signedIn('TA', {
    'GET /labs/lab-1/review-queue': () =>
      Response.json({
        ...base,
        state: { ...base.state, queueItemCount: 3, pendingCount: 3 },
        items: [...base.items, sampledPass],
      }),
    'GET /labs/lab-1/review-items': () =>
      Response.json({ items: [...base.items, extraPass, sampledPass] }),
    'GET /review-items/item-1': () => Response.json({ item: item({}), code }),
    'POST /review-items/item-3/decision': () =>
      Response.json({ item: { ...extraPass, taDecision: 'pass' } }),
  });
  at('/labs/lab-1');
  const reviewTable = await screen.findByRole('table', {
    name: 'Review queue',
  });
  const studentRow = await within(reviewTable).findByRole('row', {
    name: /Sinh viên A/,
  });
  expect(within(reviewTable).getAllByRole('row')).toHaveLength(3);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /^violation / }));
  expect(within(studentRow).getAllByRole('link')).toHaveLength(1);
  await user.click(
    within(studentRow).getByRole('link', { name: 'Mở bài của Sinh viên A' }),
  );
  const queueChecks = await screen.findByRole('group', {
    name: 'Chọn kiểm tra',
  });
  await within(queueChecks).findByRole('button', { name: /^C3 / });
  expect(within(queueChecks).getAllByRole('button')).toHaveLength(2);
  expect(
    within(queueChecks).queryByRole('button', { name: /^C2 / }),
  ).toBeNull();
  await user.click(screen.getByRole('link', { name: 'Quay lại' }));
  await screen.findByRole('table', { name: 'Review queue' });
  expect(screen.getByRole('button', { name: /^violation / })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await user.click(screen.getByRole('link', { name: 'Mọi verdict' }));
  const allTable = await screen.findByRole('table', { name: 'Mọi verdict' });
  const allStudentChecks = within(allTable).getByRole('row', {
    name: /Sinh viên A/,
  });
  expect(within(allTable).getAllByRole('row')).toHaveLength(3);
  expect(within(allStudentChecks).getAllByRole('link')).toHaveLength(1);
  expect(within(allStudentChecks).getByRole('progressbar')).toHaveAttribute(
    'max',
    '2',
  );
  await user.click(screen.getByRole('button', { name: /^violation / }));
  await user.click(
    within(allStudentChecks).getByRole('link', {
      name: 'Mở bài của Sinh viên A',
    }),
  );
  const allChecks = await screen.findByRole('group', { name: 'Chọn kiểm tra' });
  const extraCheck = await within(allChecks).findByRole('button', {
    name: /^C2 /,
  });
  expect(within(allChecks).getAllByRole('button')).toHaveLength(3);
  expect(screen.getAllByRole('region', { name: 'Mã nguồn' })).toHaveLength(1);
  await user.click(extraCheck);
  expect(extraCheck).toHaveAttribute('aria-pressed', 'true');
  expect(
    screen.getByRole('heading', { name: 'Quyết định · C2' }),
  ).toBeVisible();
  expect(sent('GET', '/review-items/item-3')).toHaveLength(0);
  await user.click(screen.getByRole('radio', { name: 'pass' }));
  await user.click(screen.getByRole('button', { name: 'Lưu quyết định' }));
  await waitFor(() =>
    expect(sent('POST', '/review-items/item-3/decision')).toHaveLength(1),
  );
  expect(sent('POST', '/review-items/item-1/decision')).toHaveLength(0);
  await user.click(screen.getByRole('link', { name: 'Quay lại' }));
  expect(
    await screen.findByRole('table', { name: 'Mọi verdict' }),
  ).toBeVisible();
  expect(screen.getByRole('button', { name: /^violation / })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

it('quay lại từ lịch sử review khi trang chi tiết được mở mà không có mục trước trong lịch sử duyệt', async () => {
  const reviewed = item({ taDecision: 'pass', reviewedAt: appeal.createdAt });
  signedIn('TA', {
    'GET /review-items/item-1': () => Response.json({ item: reviewed, code }),
    'GET /review-items/item-1/history': () =>
      Response.json({
        history: [
          {
            itemId: reviewed.id,
            originalVerdict: reviewed.verdict,
            previous: null,
            next: 'pass',
            changedBy: 'ta-1',
            changedByDisplayName: 'TA kiểm bài',
            changedAt: appeal.createdAt,
            evidence: [],
          },
        ],
      }),
  });
  render(
    <MemoryRouter
      basename="/app/"
      initialEntries={[
        {
          pathname: '/app/review-items/item-1',
          search: '?lab=lab-1&filter=violation',
          state: { taDetail: true },
        },
      ]}
    >
      <App />
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Xem lịch sử' }));
  expect(await screen.findByText('TA kiểm bài')).toBeVisible();
  await user.click(screen.getByText('Quay lại', { selector: 'button, a' }));
  expect(
    await screen.findByRole('table', { name: 'Review queue' }),
  ).toBeVisible();
  expect(screen.getByRole('button', { name: /^violation / })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

it('quay lại từng bước từ khiếu nại trong chi tiết điểm đến bảng điểm', async () => {
  signedIn('TA', {
    'GET /labs/lab-1/marks': () => Response.json(sheet(true)),
    'GET /submissions/sub-1/mark': () => Response.json({ mark }),
    'GET /appeals/appeal-1': () => Response.json({ appeal }),
  });
  at('/labs/lab-1/marks');
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('link', { name: 'Mở điểm của Sinh viên A' }),
  );
  await user.click(await screen.findByRole('link', { name: 'Chờ quyết định' }));
  expect(
    await screen.findByRole('heading', { name: 'Sinh viên A · C1' }),
  ).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Quay lại' }));
  expect(
    await screen.findByRole('heading', { name: /^Sinh viên A$/ }),
  ).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Quay lại' }));
  expect(await screen.findByRole('table', { name: 'Bảng điểm' })).toBeVisible();
});

it('quay lại danh sách khiếu nại giữ bộ lọc và mở trực tiếp có đường về lab', async () => {
  const accepted = { ...appeal, status: 'accepted' as const };
  signedIn('TA', {
    'GET /labs/lab-1/marks': () => Response.json(sheet(true)),
    'GET /labs/lab-1/appeals': () => Response.json({ appeals: [accepted] }),
    'GET /appeals/appeal-1': () => Response.json({ appeal: accepted }),
    'GET /submissions/sub-1/mark': () => Response.json({ mark }),
  });
  const view = at('/labs/lab-1/appeals');
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Tất cả' }));
  await user.click(
    await screen.findByRole('link', {
      name: 'Mở khiếu nại C1 của Sinh viên A',
    }),
  );
  await screen.findByRole('heading', { name: 'Sinh viên A · C1' });
  await user.click(screen.getByRole('button', { name: 'Quay lại' }));
  expect(await screen.findByRole('button', { name: 'Tất cả' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(
    await screen.findByRole('link', {
      name: 'Mở khiếu nại C1 của Sinh viên A',
    }),
  ).toBeVisible();
  view.unmount();
  at('/appeals/appeal-1');
  await screen.findByRole('heading', { name: 'Sinh viên A · C1' });
  expect(screen.getByRole('link', { name: 'Quay lại' })).toHaveAttribute(
    'href',
    '/app/labs/lab-1/appeals',
  );
});

it('kết quả TA cập nhật tiến độ riêng và giữ verdict gốc khi lọc', async () => {
  const base = queue();
  const sampled = item({ id: 'item-3', constraintId: 'C2', verdict: 'pass' });
  let confirmed = false;
  const state = () => ({
    ...base.state,
    queueItemCount: 3,
    pendingCount: confirmed ? 1 : 2,
    passDecisionCount: confirmed ? 2 : 1,
  });
  signedIn('TA', {
    'GET /labs/lab-1/review-queue': () =>
      Response.json({
        ...base,
        state: state(),
        items: [
          { ...base.items[0], taDecision: 'pass' },
          base.items[1],
          { ...sampled, taDecision: confirmed ? 'pass' : null },
        ],
      }),
    'POST /labs/lab-1/review-queue/confirm-passes': () => {
      confirmed = true;
      return Response.json({ confirmedCount: 1, state: state() });
    },
  });
  at('/labs/lab-1');
  const progress = await screen.findByRole('progressbar', {
    name: 'Tiến độ review của Sinh viên A',
  });
  expect(progress).toHaveAttribute('value', '1');
  expect(progress).toHaveAttribute('max', '2');
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Xác nhận các pass' }));
  const dialog = await screen.findByRole('alertdialog');
  await user.click(
    within(dialog).getByRole('button', { name: 'Xác nhận các pass' }),
  );
  await waitFor(() => expect(progress).toHaveAttribute('value', '2'));

  await user.click(screen.getByRole('button', { name: /^violation/ }));
  const studentRow = screen.getByRole('row', { name: /Sinh viên A/ });
  const status = within(studentRow).getByRole('cell', {
    name: /2\/2 đã quyết định/,
  });
  expect(within(status).queryByText('pass', { exact: true })).toBeNull();
  expect(
    within(studentRow).getByText('violation', { exact: true }),
  ).toBeVisible();
});

it('TA qua hạn thấy nhãn và gợi ý cùng đóng ngay khi server xác nhận', async ({
  onTestFinished,
}) => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const end = Date.parse(lab.deadline);
  vi.setSystemTime(end - 30_000);
  signedIn('TA', {
    'GET /labs/lab-1/events': labStream().response,
    'GET /labs/lab-1': () =>
      Response.json({
        lab: { ...lab, phase: Date.now() >= end ? 'closed' : 'open' },
      }),
  });
  at('/labs/lab-1');
  const hint = () =>
    screen.getByRole('main').querySelector('[data-slot="deadline-hint"]');
  await vi.waitFor(() => expect(hint()).toHaveTextContent('còn dưới 1 phút'));
  await act(() => vi.advanceTimersByTimeAsync(end - Date.now()));
  expect(within(screen.getByRole('main')).getByText('Đã đóng')).toBeVisible();
  expect(hint()).toHaveTextContent('vừa đóng');
  expect(hint()).not.toHaveTextContent('còn');
});

it.for([
  { scenario: 'hai đồng hồ đồng bộ', skew: 0, extension: 0, afterDeadline: 0 },
  {
    scenario: 'đồng hồ TA nhanh hơn 2 giây',
    skew: 2_000,
    extension: 0,
    afterDeadline: 2_000,
  },
  {
    scenario: 'hạn được gia hạn ở phiên khác',
    skew: 0,
    extension: 60_000,
    afterDeadline: 60_000,
  },
  {
    scenario: 'server vẫn báo lab mở sau giới hạn thử lại',
    skew: 120_000,
    extension: 0,
    afterDeadline: null,
  },
])(
  'Review queue khi giữ tab mở qua hạn: $scenario',
  async ({ skew, extension, afterDeadline }, { onTestFinished }) => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const deadline = Date.parse(lab.deadline);
    let serverDeadline = deadline;
    const readyToSample = () => Date.now() - skew >= serverDeadline;
    vi.setSystemTime(deadline - 30_000);
    const stream = labStream();
    const path = '/labs/lab-1/review-queue';
    const base = queue();
    const sampled = item({ id: 'sampled-pass', verdict: 'pass', evidence: [] });
    const { sent } = signedIn('TA', {
      'GET /labs/lab-1/events': stream.response,
      'GET /labs/lab-1': () =>
        Response.json({
          lab: {
            ...lab,
            deadline: new Date(serverDeadline).toISOString(),
            phase: readyToSample() ? 'closed' : 'open',
          },
        }),
      [`GET ${path}`]: () => {
        const samplingReady = readyToSample();
        return Response.json({
          ...base,
          state: {
            ...base.state,
            queueItemCount: samplingReady ? 1 : 0,
            pendingCount: samplingReady ? 1 : 0,
            samplingReady,
          },
          items: samplingReady ? [sampled] : [],
        });
      },
    });
    at('/labs/lab-1');
    const confirmPasses = () =>
      screen.getByRole('button', { name: 'Xác nhận các pass' });
    await vi.waitFor(() => expect(confirmPasses()).toBeDisabled());
    expect(sent('GET', path)).toHaveLength(1);
    serverDeadline += extension;

    await act(() => vi.advanceTimersByTimeAsync(deadline - Date.now() - 1));
    expect(confirmPasses()).toBeDisabled();
    expect(sent('GET', path)).toHaveLength(1);

    await act(() => vi.advanceTimersByTimeAsync(1));
    if (afterDeadline === null) {
      for (const delay of [2_000, 4_000, 8_000, 16_000]) {
        await act(() => vi.advanceTimersByTimeAsync(delay));
      }
      expect(sent('GET', '/labs/lab-1')).toHaveLength(6);
      await act(() => vi.advanceTimersByTimeAsync(120_000));
      expect(sent('GET', '/labs/lab-1')).toHaveLength(6);
      expect(sent('GET', path)).toHaveLength(1);
      expect(confirmPasses()).toBeDisabled();
      return;
    }
    if (afterDeadline) {
      expect(confirmPasses()).toBeDisabled();
      await act(() => vi.advanceTimersByTimeAsync(afterDeadline - 1));
      expect(confirmPasses()).toBeDisabled();
      await act(() => vi.advanceTimersByTimeAsync(1));
    }
    expect(confirmPasses()).toBeEnabled();
    const table = screen.getByRole('table', { name: 'Review queue' });
    const sampledRow = within(table).getByRole('row', { name: /Sinh viên A/ });
    expect(within(sampledRow).getByText('pass', { exact: true })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Review queue 1' })).toBeVisible();
    expect(sent('GET', path)).toHaveLength(2);

    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(sent('GET', path)).toHaveLength(2);
  },
);

it('review queue rỗng khi bài còn đang chấm: badge không đếm bài chưa chấm', async () => {
  signedIn('TA', {
    'GET /labs/lab-1/review-queue': () =>
      Response.json({
        ...queue(),
        state: {
          queueItemCount: 0,
          passDecisionCount: 0,
          violationDecisionCount: 0,
          pendingCount: 1,
          samplingReady: false,
        },
        items: [],
      }),
  });
  at('/labs/lab-1');
  const tab = await screen.findByRole('link', { name: /^Review queue/ });
  await waitFor(() => expect(tab).toHaveTextContent(/^Review queue 0$/));
  const header = screen.getByRole('button', { name: 'Publish' }).parentElement;
  expect(header).toHaveTextContent('chưa chấm 1');
  expect(header).toHaveTextContent('chưa review 0');
  expect(await screen.findByText(/^1 bài chưa chấm xong./)).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Xác nhận các pass' }),
  ).toBeDisabled();
});

it('mục review: violation không có dòng thì không gửi; chọn dòng rồi lưu', async () => {
  const { sent } = signedIn('TA', {
    'GET /review-items/item-1': () => Response.json({ item: item({}), code }),
    'POST /review-items/item-1/decision': () =>
      Response.json({ item: item({ taDecision: 'violation' }) }),
  });
  at('/review-items/item-1');
  expect(
    await screen.findByRole('heading', { name: 'Sinh viên A', level: 1 }),
  ).toBeVisible();
  expect(
    screen.getByRole('heading', { name: 'Quyết định · C1' }),
  ).toBeVisible();
  expect(screen.getByText('Dùng <map> ở dòng 1.')).toBeVisible();
  const user = userEvent.setup();
  await user.click(screen.getByRole('radio', { name: 'violation' }));
  await user.click(screen.getByRole('button', { name: 'Lưu quyết định' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Chọn ít nhất một dòng làm bằng chứng.',
  );
  expect(sent('POST', '/review-items/item-1/decision')).toHaveLength(0);

  await user.click(
    screen.getByRole('button', { name: 'Chọn dòng 2 làm bằng chứng' }),
  );
  await user.click(screen.getByRole('button', { name: 'Lưu quyết định' }));
  await waitFor(() =>
    expect(sent('POST', '/review-items/item-1/decision')).toHaveLength(1),
  );
  expect(body(sent('POST', '/review-items/item-1/decision')[0]?.[1])).toEqual({
    decision: 'violation',
    evidenceLines: [2],
  });
});

it('mục review: kéo số dòng để thêm và bỏ chọn cả khoảng bằng chứng', async () => {
  const source = ['// 1', '// 2', '// 3', '// 4', '// 5'].join('\n');
  const { sent } = signedIn('TA', {
    'GET /review-items/item-1': () =>
      Response.json({ item: item({ taDecision: 'violation' }), code: source }),
    'POST /review-items/item-1/decision': () =>
      Response.json({ item: item({ taDecision: 'violation' }) }),
  });
  at('/review-items/item-1');
  const user = userEvent.setup();
  const line = (number: number) =>
    screen.getByRole('button', { name: `Chọn dòng ${number} làm bằng chứng` });
  await screen.findByRole('region', { name: 'Mã nguồn' });
  await user.click(line(1));

  const mouse = { pointerId: 7, pointerType: 'mouse', button: 0 };
  fireEvent.pointerDown(line(2), mouse);
  fireEvent.pointerMove(line(5), mouse);
  expect(screen.getByRole('button', { name: 'Bỏ dòng 5' })).toBeVisible();
  fireEvent.pointerMove(screen.getByText('// 4'), mouse);
  fireEvent.pointerUp(line(4), mouse);
  fireEvent.click(line(2), { detail: 1 });
  for (const number of [1, 2, 3, 4]) {
    expect(line(number)).toHaveAttribute('aria-pressed', 'true');
  }
  expect(line(5)).toHaveAttribute('aria-pressed', 'false');

  fireEvent.pointerDown(line(4), mouse);
  fireEvent.pointerMove(line(2), mouse);
  fireEvent.pointerUp(line(2), mouse);
  fireEvent.click(line(4), { detail: 1 });
  for (const number of [2, 3, 4]) {
    expect(line(number)).toHaveAttribute('aria-pressed', 'false');
  }
  expect(screen.getByRole('button', { name: 'Bỏ dòng 1' })).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Lưu quyết định' }));
  await waitFor(() =>
    expect(sent('POST', '/review-items/item-1/decision')).toHaveLength(1),
  );
  expect(body(sent('POST', '/review-items/item-1/decision')[0]?.[1])).toEqual({
    decision: 'violation',
    evidenceLines: [1],
  });
});

it('mục review: Shift + click chọn khoảng và bàn phím vẫn bật tắt từng dòng', async () => {
  const source = ['// 1', '// 2', '// 3', '// 4', '// 5'].join('\n');
  signedIn('TA', {
    'GET /review-items/item-1': () =>
      Response.json({ item: item({ taDecision: 'violation' }), code: source }),
  });
  at('/review-items/item-1');
  const user = userEvent.setup();
  await screen.findByRole('region', { name: 'Mã nguồn' });
  const line = (number: number) =>
    screen.getByRole('button', { name: `Chọn dòng ${number} làm bằng chứng` });
  await user.click(line(4));
  await user.keyboard('[ShiftLeft>]');
  await user.click(line(2));
  await user.keyboard('[/ShiftLeft]');
  for (const number of [2, 3, 4]) {
    expect(line(number)).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: `Bỏ dòng ${number}` }),
    ).toBeVisible();
  }
  expect(line(1)).toHaveAttribute('aria-pressed', 'false');
  expect(line(5)).toHaveAttribute('aria-pressed', 'false');
  expect(line(2)).toHaveFocus();
  await user.keyboard('[Space]');
  expect(line(2)).toHaveAttribute('aria-pressed', 'false');
  expect(screen.queryByRole('button', { name: 'Bỏ dòng 2' })).toBeNull();
});

it.each(['click', 'Shift + click', 'kéo'] as const)(
  'mục review: %s vượt 50 dòng báo ngay và vẫn lưu đúng 50 dòng đã chọn',
  async (gesture) => {
    const source = Array.from(
      { length: 52 },
      (_, index) => `// ${index + 1}`,
    ).join('\n');
    const { sent } = signedIn('TA', {
      'GET /review-items/item-1': () =>
        Response.json({
          item: item({ taDecision: 'violation' }),
          code: source,
        }),
      'POST /review-items/item-1/decision': () =>
        Response.json({ item: item({ taDecision: 'violation' }) }),
    });
    at('/review-items/item-1');
    const user = userEvent.setup();
    const line = (number: number) =>
      screen.getByRole('button', {
        name: `Chọn dòng ${number} làm bằng chứng`,
      });
    const shiftClick = async (number: number) => {
      await user.keyboard('[ShiftLeft>]');
      await user.click(line(number));
      await user.keyboard('[/ShiftLeft]');
    };
    await screen.findByRole('region', { name: 'Mã nguồn' });
    await user.click(line(1));
    await shiftClick(50);
    expect(
      screen.getAllByRole('button', { name: /^Bỏ dòng \d+$/ }),
    ).toHaveLength(50);

    if (gesture === 'kéo') {
      const mouse = { pointerId: 7, pointerType: 'mouse', button: 0 };
      // Drag from an unselected line to try to add the next two lines.
      fireEvent.pointerDown(line(51), mouse);
      fireEvent.pointerMove(line(52), mouse);
      fireEvent.pointerUp(line(52), mouse);
      fireEvent.click(line(51), { detail: 1 });
    } else if (gesture === 'Shift + click') {
      await shiftClick(51);
    } else {
      await user.click(line(51));
    }
    const warning = screen.getByText('Chỉ chọn tối đa 50 dòng bằng chứng.');
    expect(warning).toBeVisible();
    expect(warning.closest('[role="status"]')).not.toBeNull();
    expect(
      screen.getByRole('complementary', { name: 'Quyết định' }),
    ).not.toContainElement(warning);
    expect(line(51)).toHaveAttribute('aria-pressed', 'false');
    expect(line(52)).toHaveAttribute('aria-pressed', 'false');
    expect(
      screen.getAllByRole('button', { name: /^Bỏ dòng \d+$/ }),
    ).toHaveLength(50);

    await user.click(screen.getByRole('button', { name: 'Lưu quyết định' }));
    await waitFor(() =>
      expect(sent('POST', '/review-items/item-1/decision')).toHaveLength(1),
    );
    expect(body(sent('POST', '/review-items/item-1/decision')[0]?.[1])).toEqual(
      {
        decision: 'violation',
        evidenceLines: Array.from({ length: 50 }, (_, index) => index + 1),
      },
    );
  },
);

it('mục review sau Publish: nút lưu bị khoá, server trả conflict vẫn hiện tên lỗi', async () => {
  signedIn('TA', {
    'GET /labs/lab-1/review-queue': () => Response.json(queue(true)),
    'GET /review-items/item-1': () => Response.json({ item: item({}), code }),
  });
  at('/review-items/item-1');
  expect(
    await screen.findByText('Lab đã công bố, quyết định review đã khoá'),
  ).toBeVisible();
  expect(screen.getByRole('button', { name: 'Lưu quyết định' })).toBeDisabled();
  expect(
    screen.queryByRole('button', { name: /Chọn dòng.*bằng chứng/ }),
  ).toBeNull();
});

it('khiếu nại: thiếu lý do thì không mở hộp; từ chối có lý do qua hộp xác nhận', async () => {
  let decided = false;
  const { sent } = signedIn('TA', {
    'GET /labs/lab-1/marks': () => Response.json(sheet(true)),
    'GET /appeals/appeal-1': () =>
      Response.json({
        appeal: decided
          ? {
              ...appeal,
              status: 'rejected',
              decisionReason: 'Vẫn dùng map.',
              decidedBy: { id: 'u1', displayName: 'Người dùng' },
              decidedAt: '2026-12-03T01:00:00.000Z',
            }
          : appeal,
      }),
    'GET /submissions/sub-1': () =>
      Response.json({
        submission: {
          id: 'sub-1',
          labId: 'lab-1',
          studentId: 's1',
          code,
          submittedAt: '2026-12-01T10:00:00.000Z',
          status: 'judged',
          judgeResult: null,
        },
      }),
    'GET /submissions/sub-1/mark': () => Response.json({ mark }),
    'POST /appeals/appeal-1/decision': () => {
      decided = true;
      return Response.json({ appeal, mark });
    },
  });
  at('/appeals/appeal-1');
  expect(
    await screen.findByRole('heading', { name: 'Sinh viên A · C1' }),
  ).toBeVisible();
  expect(screen.getByText('Em dùng <map> chỉ để in.')).toBeVisible();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Lưu quyết định' }));
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(screen.getByText('Nhập lý do từ 1–2000 ký tự.')).toBeVisible();

  await user.click(screen.getByRole('radio', { name: /Từ chối/ }));
  await user.type(screen.getByLabelText('Lý do'), 'Vẫn dùng map.');
  await user.click(screen.getByRole('button', { name: 'Lưu quyết định' }));
  const dialog = await screen.findByRole('alertdialog');
  expect(dialog).toHaveTextContent('Từ chối khiếu nại C1 của Sinh viên A?');
  await user.click(
    within(dialog).getByRole('button', { name: 'Từ chối khiếu nại' }),
  );
  await waitFor(() =>
    expect(sent('POST', '/appeals/appeal-1/decision')).toHaveLength(1),
  );
  expect(body(sent('POST', '/appeals/appeal-1/decision')[0]?.[1])).toEqual({
    decision: 'rejected',
    reason: 'Vẫn dùng map.',
  });
  expect(
    await screen.findByText('Vẫn dùng map.', { selector: 'p' }),
  ).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Lưu quyết định' }),
  ).not.toBeInTheDocument();
});

it('khiếu nại đã có TA khác quyết định: hộp xác nhận hiện appeal-already-decided', async () => {
  signedIn('TA', {
    'GET /labs/lab-1/marks': () => Response.json(sheet(true)),
    'GET /appeals/appeal-1': () => Response.json({ appeal }),
    'GET /submissions/sub-1/mark': () => Response.json({ mark }),
    'POST /appeals/appeal-1/decision': () =>
      problem(409, 'appeal-already-decided', 'Already decided', {
        appealStatus: 'accepted',
      }),
  });
  at('/appeals/appeal-1');
  const user = userEvent.setup();
  await user.click(await screen.findByRole('radio', { name: /Chấp nhận/ }));
  await user.type(screen.getByLabelText('Lý do'), 'Đúng.');
  await user.click(screen.getByRole('button', { name: 'Lưu quyết định' }));
  const dialog = await screen.findByRole('alertdialog');
  await user.click(
    within(dialog).getByRole('button', { name: 'Chấp nhận khiếu nại' }),
  );
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    'Khiếu nại này đã được quyết định trước đó (appeal-already-decided)',
  );
});

it.each([
  ['8.2', '8,2', 8.2],
  ['1.15', '1,15', 1.15],
])(
  'chỉnh điểm %s: xác nhận ghi điểm cũ → mới, gửi score và reason',
  async (input, formatted, score) => {
    const { sent } = signedIn('TA', {
      'GET /labs/lab-1/marks': () => Response.json(sheet(true)),
      'GET /submissions/sub-1/mark': () => Response.json({ mark }),
      'POST /submissions/sub-1/mark-adjustments': () =>
        Response.json({ mark }, { status: 201 }),
    });
    at('/labs/lab-1/marks/sub-1');
    expect(
      await screen.findByRole('heading', { name: 'Sinh viên A' }),
    ).toBeVisible();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Điểm mới'), input);
    await user.click(screen.getByRole('button', { name: 'Chỉnh điểm' }));
    expect(screen.getByText('Nhập lý do từ 1–2000 ký tự.')).toBeVisible();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Lý do'), 'Chấm lại test 2.');
    await user.click(screen.getByRole('button', { name: 'Chỉnh điểm' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(
      within(dialog).getByRole('button', { name: `Lưu điểm 7 → ${formatted}` }),
    );
    await waitFor(() =>
      expect(sent('POST', '/submissions/sub-1/mark-adjustments')).toHaveLength(
        1,
      ),
    );
    expect(
      body(sent('POST', '/submissions/sub-1/mark-adjustments')[0]?.[1]),
    ).toEqual({
      score,
      reason: 'Chấm lại test 2.',
    });
  },
);

it('chỉnh điểm trước Publish: không có nút, báo chỉnh được sau Publish', async () => {
  signedIn('TA', {
    'GET /submissions/sub-1/mark': () => Response.json({ mark }),
  });
  at('/labs/lab-1/marks/sub-1');
  expect(
    await screen.findByText('Chỉnh điểm được sau khi Publish'),
  ).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Chỉnh điểm' }),
  ).not.toBeInTheDocument();
});

it('TA chỉ chấm lại bài failed, khóa gửi trùng và tải lại hàng chờ', async () => {
  const path = '/submissions/sub-failed/requeue';
  let finish!: () => void;
  let queued = false;
  const { sent } = signedIn('TA', {
    'GET /labs/lab-1/review-queue': () =>
      Response.json({
        ...queue(),
        blockers: [
          {
            kind: queued ? 'queued' : 'failed',
            submissionId: 'sub-failed',
            studentId: 's1',
          },
          { kind: 'judging', submissionId: 'sub-busy', studentId: 's2' },
          {
            kind: 'missing-verdict',
            submissionId: 'sub-missing',
            studentId: 's2',
            constraintId: 'C1',
          },
        ],
      }),
    ['POST ' + path]: () =>
      new Promise<Response>((resolve) => {
        finish = () => {
          queued = true;
          resolve(
            Response.json(
              { submissionId: 'sub-failed', status: 'queued' },
              { status: 202 },
            ),
          );
        };
      }),
  });
  at('/labs/lab-1');
  const user = userEvent.setup();
  await user.click(await screen.findByText('Mục đang chặn Publish (3)'));
  const retry = screen.getByRole('button', { name: /Chấm lại bài của/ });
  await user.click(retry);
  expect(screen.getByText(/thời điểm nộp được giữ nguyên/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Huỷ' }));
  expect(sent('POST', path)).toHaveLength(0);
  await user.click(retry);
  await user.click(screen.getByRole('button', { name: 'Xác nhận chấm lại' }));
  expect(
    screen.getByRole('button', { name: /Đang đưa vào hàng đợi/ }),
  ).toBeDisabled();
  expect(sent('POST', path)).toHaveLength(1);
  expect(sent('POST', path)[0]?.[1]?.body).toBeUndefined();
  await act(async () => finish());
  expect(await screen.findByText(/Đang chờ chấm/)).toBeVisible();
  expect(
    screen.queryByRole('button', { name: /Chấm lại bài của/ }),
  ).not.toBeInTheDocument();
});
it('TA chấm lại mọi bài lỗi một lượt và xem lịch sử chấm lại', async () => {
  const bulk = '/labs/lab-1/submissions/requeue-failed';
  const list = '/labs/lab-1/submissions/requeues';
  let queued = false;
  const { sent } = signedIn('TA', {
    'GET /labs/lab-1/review-queue': () =>
      Response.json({
        ...queue(),
        blockers: ['s1', 's2'].map((studentId) => ({
          kind: queued ? 'queued' : 'failed',
          submissionId: 'failed-' + studentId,
          studentId,
        })),
      }),
    ['GET ' + list]: () =>
      Response.json({
        requeues: queued
          ? [
              {
                submissionId: 'failed-s2',
                studentId: 's2',
                requestedBy: 'u1',
                requestedByDisplayName: 'Trợ giảng Mai',
                requestedAt: '2026-12-02T01:00:00.000Z',
              },
            ]
          : [],
      }),
    ['POST ' + bulk]: () => {
      queued = true;
      return Response.json(
        { submissionIds: ['failed-s1', 'failed-s2'], status: 'queued' },
        { status: 202 },
      );
    },
  });
  at('/labs/lab-1');
  const user = userEvent.setup();
  await user.click(await screen.findByText('Mục đang chặn Publish (2)'));
  expect(sent('GET', list)).toHaveLength(0);
  await user.click(
    screen.getByRole('button', { name: 'Xem lịch sử chấm lại' }),
  );
  expect(
    await screen.findByText('Chưa có bài nào được TA cho chấm lại.'),
  ).toBeVisible();

  await user.click(
    screen.getByRole('button', { name: 'Chấm lại tất cả bài lỗi (2)' }),
  );
  await user.click(
    screen.getByRole('button', { name: 'Xác nhận chấm lại tất cả' }),
  );
  expect(sent('POST', bulk)).toHaveLength(1);
  expect(sent('POST', bulk)[0]?.[1]?.body).toBeUndefined();
  const history = await screen.findByRole('list', { name: 'Các lần chấm lại' });
  expect(history).toHaveTextContent('Trợ giảng Mai');
  expect(history).toHaveTextContent('cho chấm lại bài của Sinh viên B');
  expect(
    screen.queryByRole('button', { name: /Chấm lại tất cả/ }),
  ).not.toBeInTheDocument();
});
it('TA nhận 409 khi một phiên khác đã xử lý bài chấm lỗi', async () => {
  const path = '/submissions/sub-failed/requeue';
  const { sent } = signedIn('TA', {
    'GET /labs/lab-1/review-queue': () =>
      Response.json({
        ...queue(),
        blockers: [
          { kind: 'failed', submissionId: 'sub-failed', studentId: 's1' },
        ],
      }),
    ['POST ' + path]: () =>
      problem(409, 'submission-not-requeueable', 'Conflict'),
  });
  at('/labs/lab-1');
  const user = userEvent.setup();
  await user.click(await screen.findByText('Mục đang chặn Publish (1)'));
  await user.click(screen.getByRole('button', { name: /Chấm lại bài của/ }));
  await user.click(screen.getByRole('button', { name: 'Xác nhận chấm lại' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Bài không còn ở trạng thái chấm lỗi',
  );
  expect(sent('POST', path)).toHaveLength(1);
});
