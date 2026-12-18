// Fixture HTTP cho kiểm tra thủ công. Chỉ nghe trên loopback.
// Dán mã có comment // fixture-wa để mô phỏng một bài WA sau bài AC.
import { createServer } from 'node:http';
import { createStudentFixture } from './preview-student.mjs';

const accounts = {
  'sinhvien.a': {
    id: 'student-a',
    username: 'sinhvien.a',
    displayName: 'Sinh viên A',
    role: 'student',
  },
  'sinhvien.b': {
    id: 'student-b',
    username: 'sinhvien.b',
    displayName: 'Sinh viên B',
    role: 'student',
  },
  'ta.lop1': {
    id: 'ta-a',
    username: 'ta.lop1',
    displayName: 'TA Lớp 1',
    role: 'TA',
  },
  admin: {
    id: 'admin-a',
    username: 'admin',
    displayName: 'Admin',
    role: 'admin',
  },
};
const classes = [
  {
    id: 'lop-1',
    name: 'Lớp 1',
    createdAt: '2026-12-01T01:00:00.000Z',
    tas: [
      { id: 'ta-a', displayName: 'TA Lớp 1' },
      { id: 'ta-b', displayName: 'Nguyễn Minh Phương' },
    ],
  },
  {
    id: 'lop-2',
    name: 'Lớp 2',
    createdAt: '2026-12-01T01:00:00.000Z',
    tas: [],
  },
];
const inviteCodes = ['ABCD2345', 'EFGH6789'];
const open = '2026-12-01T01:00:00.000Z';
const createdAt = '2026-12-01T01:00:00.000Z';
const deadline = '2026-12-15T16:59:00.000Z';
const labs = [
  {
    id: 'dem-tu',
    classId: 'lop-1',
    title: 'Đếm từ',
    opensAt: open,
    deadline,
    createdAt,
    phase: 'open',
  },
  {
    id: 'ngan-xep',
    classId: 'lop-1',
    title: 'Ngăn xếp',
    opensAt: open,
    deadline: '2026-12-08T16:59:00.000Z',
    createdAt,
    phase: 'closed',
  },
  {
    id: 'hang-doi',
    classId: 'lop-2',
    title: 'Hàng đợi ưu tiên',
    opensAt: open,
    deadline: '2026-12-18T16:59:00.000Z',
    createdAt,
    phase: 'open',
  },
  {
    id: 'tim-kiem',
    classId: 'lop-1',
    title: 'Tìm kiếm nhị phân',
    opensAt: open,
    deadline,
    createdAt,
    phase: 'open',
  },
  {
    id: 'duyet-do-thi',
    classId: 'lop-1',
    title: 'Duyệt đồ thị',
    opensAt: open,
    deadline,
    createdAt,
    phase: 'open',
  },
  {
    id: 'mang-cong-bo',
    classId: 'lop-1',
    title: 'Mảng một chiều',
    opensAt: open,
    deadline: '2026-12-09T16:59:00.000Z',
    createdAt,
    phase: 'closed',
  },
];
const full = {
  statement:
    'Đọc một văn bản tiếng Anh từ đầu vào chuẩn, gồm các từ cách nhau bởi khoảng trắng. In ra mỗi từ khác nhau cùng số lần xuất hiện, theo thứ tự từ điển, mỗi dòng một từ.\n\nVí dụ: với đầu vào "to be or not to be", dòng đầu tiên là "be 2".',
  limits: { cpuTimeMs: 1000, memoryMb: 256 },
  constraints: [
    {
      id: 'C1',
      text: 'Không dùng std::map, std::unordered_map hay std::set.',
      deduction: 3,
    },
    {
      id: 'C2',
      text: 'Tự cài đặt bảng băm, xử lý va chạm bằng danh sách liên kết.',
      deduction: 4,
    },
  ],
};
const sessions = new Map();
const enrollments = new Map([
  ['student-a', new Set(['lop-1', 'lop-2'])],
  ['student-b', new Set(['lop-1'])],
]);
const passwords = new Map();
const joinAttempts = new Map();
let versionUnknown = false;

function json(out, status, body) {
  out
    .writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    })
    .end(JSON.stringify(body));
}

function problem(out, status, slug, title, extensions = {}) {
  out
    .writeHead(status, {
      'Content-Type': 'application/problem+json',
      'Cache-Control': 'no-store',
      ...(status === 401 && { 'WWW-Authenticate': 'Bearer' }),
    })
    .end(
      JSON.stringify({
        type: `https://leetkob.example/problems/${slug}`,
        title,
        status,
        detail: title,
        ...extensions,
      }),
    );
}

const student = createStudentFixture({
  json,
  problem,
  readJson,
  constraints: full.constraints,
  sessionActive: (token) => sessions.has(token),
});

const sampleAttempt = (labId, status, verdict, code = 'int main() {}') => ({
  id: `submission-${labId}`,
  labId,
  studentId: 'student-a',
  code,
  submittedAt: '2026-12-04T10:30:00.000Z',
  status,
  judgeResult: verdict && { verdict, tests: [{ testId: 't1', verdict }] },
});
student.seed({
  submissions: [
    sampleAttempt('hang-doi', 'judged', 'AC'),
    sampleAttempt('tim-kiem', 'judged', 'WA'),
    sampleAttempt('duyet-do-thi', 'judging', null),
    sampleAttempt('mang-cong-bo', 'judged', 'AC', 'std::map<int, int> counts;'),
  ],
  publish: ['mang-cong-bo'],
  appeals: [
    {
      id: 'appeal-mang-cong-bo',
      submissionId: 'submission-mang-cong-bo',
      labId: 'mang-cong-bo',
      constraintId: 'C1',
      explanation: 'Em chỉ dùng cấu trúc này để in kết quả.',
      status: 'pending',
      createdAt: '2026-12-16T10:00:00.000Z',
      decidedBy: null,
      decidedAt: null,
      decisionReason: null,
    },
  ],
});

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 16_384) throw new Error('Fixture request too large');
  }
  return JSON.parse(raw);
}

async function handle(req, out) {
  const { pathname: path, searchParams } = new URL(
    req.url ?? '/',
    'http://127.0.0.1',
  );
  if (
    path.startsWith('/fixture/') &&
    req.method === 'POST' &&
    !path.startsWith('/fixture/version/')
  ) {
    student.control(req, out, path);
    if (!out.headersSent) problem(out, 404, 'not-found', 'Not found');
    return;
  }
  if (
    path === '/fixture/version/unknown' ||
    path === '/fixture/version/known'
  ) {
    versionUnknown = path.endsWith('/unknown');
    return out.writeHead(204).end();
  }
  if (path === '/version') {
    return versionUnknown
      ? problem(out, 404, 'not-found', 'Not found')
      : json(out, 200, {
          commit: '745610d7cca892fb09f3420628e27d616f264a88',
          shortCommit: '745610d',
          tag: 'pa5',
          builtAt: createdAt,
        });
  }
  if (path === '/auth/login' && req.method === 'POST') {
    const { username, password } = await readJson(req);
    if (
      !Object.hasOwn(accounts, username) ||
      password !== (passwords.get(username) ?? 'fixture-password')
    )
      return problem(
        out,
        401,
        'unauthenticated',
        'Invalid username or password.',
      );
    const user = accounts[username];
    const accessToken = crypto.randomUUID();
    sessions.set(accessToken, user);
    return json(out, 200, {
      user,
      accessToken,
      tokenType: 'Bearer',
      expiresAt: '2027-01-01T00:00:00.000Z',
    });
  }
  if (path === '/auth/register' && req.method === 'POST') {
    const { username, password, displayName, ...extra } = await readJson(req);
    if (
      typeof username !== 'string' ||
      !/^[a-z0-9_.-]{3,32}$/.test(username) ||
      typeof password !== 'string' ||
      password.length < 15 ||
      password.length > 128 ||
      typeof displayName !== 'string' ||
      !displayName.trim() ||
      Object.keys(extra).length
    )
      return problem(out, 400, 'validation', 'Registration fields are invalid');
    if (Object.hasOwn(accounts, username))
      return problem(out, 409, 'conflict', 'Username already exists');
    const user = {
      id: crypto.randomUUID(),
      username,
      displayName: displayName.trim(),
      role: 'student',
    };
    Object.defineProperty(accounts, username, { value: user });
    passwords.set(username, password);
    enrollments.set(user.id, new Set());
    return json(out, 201, { user });
  }

  const token = req.headers.authorization?.replace(/^Bearer /, '');
  const user = sessions.get(token);
  if (!user)
    return problem(out, 401, 'unauthenticated', 'Authentication required');

  const visibleClasses =
    user.role === 'TA'
      ? classes.slice(0, 1)
      : user.role === 'student'
        ? classes.filter(({ id }) => enrollments.get(user.id)?.has(id))
        : classes;
  if (path === '/auth/me') {
    return json(out, 200, {
      user,
      memberships:
        user.role === 'admin'
          ? []
          : visibleClasses.map(({ id }) => ({
              userId: user.id,
              classId: id,
              role: user.role,
            })),
    });
  }
  if (path === '/auth/logout' && req.method === 'POST') {
    sessions.delete(token);
    return out.writeHead(204).end();
  }
  if (path === '/classes') return json(out, 200, { classes: visibleClasses });
  if (path === '/classes/join' && req.method === 'POST') {
    if (user.role !== 'student')
      return problem(out, 403, 'forbidden', 'Student role required');
    const body = await readJson(req);
    if (
      !body ||
      typeof body.inviteCode !== 'string' ||
      Object.keys(body).length !== 1
    )
      return problem(out, 400, 'validation', 'Invalid invite request', {
        errors: [
          {
            pointer: '/inviteCode',
            detail: 'Expected only an invite code string.',
          },
        ],
      });

    const now = Date.now();
    const expiry = (Math.floor(now / 60_000) + 1) * 60_000;
    const previous = joinAttempts.get(user.id);
    const count = previous?.expiry === expiry ? previous.count : 0;
    if (count >= 10) {
      out.setHeader('Retry-After', Math.ceil((expiry - now) / 1000));
      return problem(out, 429, 'rate-limited', 'Too many attempts');
    }
    joinAttempts.set(user.id, { count: count + 1, expiry });
    const result =
      classes[inviteCodes.indexOf(body.inviteCode.trim().toUpperCase())];
    if (!result)
      return problem(out, 404, 'invite-code-invalid', 'Unknown invite code');
    const memberships = enrollments.get(user.id);
    const existing = memberships.has(result.id);
    memberships.add(result.id);
    return json(out, existing ? 200 : 201, { class: result });
  }
  const classDetails = /^\/classes\/([^/]+)$/.exec(path)?.[1];
  if (classDetails && req.method === 'GET') {
    const item = visibleClasses.find(({ id }) => id === classDetails);
    return item
      ? json(out, 200, { class: item })
      : problem(out, 404, 'not-found', 'Class not found');
  }
  const classId = /^\/classes\/([^/]+)\/labs$/.exec(path)?.[1];
  if (classId && visibleClasses.some(({ id }) => id === classId))
    return json(out, 200, {
      labs: labs
        .filter(
          (lab) =>
            lab.classId === classId &&
            (user.role !== 'student' || lab.phase !== 'draft'),
        )
        .map((lab) => student.labSummary(lab, user)),
    });
  if (path.startsWith('/labs/')) {
    const [, , id, ...parts] = path.split('/');
    if (user.role === 'admin')
      return problem(out, 403, 'forbidden', 'Forbidden');
    if (id === 'loading' && parts.length === 0)
      await new Promise((resolve) => setTimeout(resolve, 4500));
    if (id === 'error')
      return problem(out, 503, 'internal', 'Service unavailable');
    if (id === 'expired') {
      sessions.delete(token);
      return problem(out, 401, 'unauthenticated', 'Authentication required');
    }
    const match = labs.find(
      (lab) => lab.id === (['loading', 'empty'].includes(id) ? 'dem-tu' : id),
    );
    if (match && visibleClasses.some(({ id: cid }) => cid === match.classId)) {
      if (parts.length)
        return student.lab(
          req,
          out,
          searchParams,
          { ...match, id },
          parts.join('/'),
          user,
          token,
        );
      const { createdAt: _createdAt, ...lab } = match;
      return json(out, 200, {
        lab: {
          ...lab,
          ...full,
          id,
          phase: student.isPublished(id) ? 'closed' : lab.phase,
          constraints: id === 'empty' ? [] : full.constraints,
        },
      });
    }
  }
  const [, submissionId, operation] =
    /^\/submissions\/([^/]+)(?:\/([^/]+))?$/.exec(path) ?? [];
  if (submissionId)
    return student.submission(req, out, submissionId, operation, user);
  const appealId = /^\/appeals\/([^/]+)$/.exec(path)?.[1];
  if (appealId) return student.readAppeal(out, appealId, user);
  return problem(out, 404, 'not-found', 'Not found');
}

createServer((req, out) => {
  void handle(req, out).catch(() => {
    if (out.headersSent) out.destroy();
    else problem(out, 400, 'invalid-json', 'Invalid request');
  });
}).listen(
  Number(process.env.PREVIEW_FIXTURE_PORT ?? 3000),
  '127.0.0.1',
  function () {
    console.log(`Fixture API: http://127.0.0.1:${this.address().port}`);
  },
);
