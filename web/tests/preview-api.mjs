// Fixture HTTP cho kiểm tra thủ công. Chỉ nghe trên loopback.
import { createServer } from 'node:http';

const students = {
  'sinhvien.a': {
    id: 'student-a',
    username: 'sinhvien.a',
    displayName: 'Sinh viên A',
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
  { id: 'lop-1', name: 'Lớp 1' },
  { id: 'lop-2', name: 'Lớp 2' },
];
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
let versionUnknown = false;

function json(out, status, body) {
  out
    .writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    })
    .end(JSON.stringify(body));
}

function problem(out, status, slug, title) {
  out
    .writeHead(status, {
      'Content-Type': 'application/problem+json',
      'Cache-Control': 'no-store',
    })
    .end(
      JSON.stringify({
        type: `https://leetkob.example/problems/${slug}`,
        title,
        status,
        detail: title,
      }),
    );
}

async function handle(req, out) {
  const path = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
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
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 1024)
        return problem(out, 413, 'payload-too-large', 'Payload too large');
    }
    const { username, password } = JSON.parse(raw);
    if (!Object.hasOwn(students, username) || password !== 'fixture-password')
      return problem(
        out,
        401,
        'unauthenticated',
        'Invalid username or password.',
      );
    const user = students[username];
    const accessToken = crypto.randomUUID();
    sessions.set(accessToken, user);
    return json(out, 200, {
      user,
      accessToken,
      tokenType: 'Bearer',
      expiresAt: '2027-01-01T00:00:00.000Z',
    });
  }

  const token = req.headers.authorization?.replace(/^Bearer /, '');
  const user = sessions.get(token);
  if (!user)
    return problem(out, 401, 'unauthenticated', 'Authentication required');

  const visibleClasses = user.role === 'TA' ? classes.slice(0, 1) : classes;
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
  const classId = /^\/classes\/([^/]+)\/labs$/.exec(path)?.[1];
  if (classId && visibleClasses.some(({ id }) => id === classId))
    return json(out, 200, {
      labs: labs.filter((lab) => lab.classId === classId),
    });
  if (path.startsWith('/labs/')) {
    const id = path.split('/').at(-1);
    if (user.role === 'admin')
      return problem(out, 403, 'forbidden', 'Forbidden');
    if (id === 'loading')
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
      const { createdAt: _createdAt, ...lab } = match;
      return json(out, 200, {
        lab: {
          ...lab,
          ...full,
          constraints: id === 'empty' ? [] : full.constraints,
        },
      });
    }
  }
  return problem(out, 404, 'not-found', 'Not found');
}

createServer((req, out) => {
  void handle(req, out).catch(() =>
    problem(out, 400, 'invalid-json', 'Invalid request'),
  );
}).listen(3000, '127.0.0.1', () =>
  console.log('Fixture API: http://127.0.0.1:3000'),
);
