#!/usr/bin/env node
// Bộ công cụ red-team cho mục tiêu 23120272 (Lab-Grader), PA04 tiêu chí 5.
// - Chỉ gọi https://labgrader.pro.vn/api (hoặc http://127.0.0.1 khi chạy thử).
// - Giữ khoảng cách tối thiểu giữa hai request trên máy này (RT_MIN_GAP_MS).
// - Ghi mỗi request vào evidence/<attack>/ kèm giờ UTC và giờ Việt Nam;
//   không ghi header Authorization, token hay mật khẩu trong .env.
// Không cần thư viện ngoài; cần Node.js 22 trở lên. Hướng dẫn: README.md.
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const STATE_DIR = join(ROOT, '.state');
const EVIDENCE_DIR = join(ROOT, 'evidence');
const LABS_DIR = join(ROOT, 'labs');
const LABS_MAP = join(ROOT, 'labs.json');
const TARGET_BASE = 'https://labgrader.pro.vn/api';
const ROLES = ['admin', 'ta1', 'ta2', 'student1', 'student2'];
const ROLE_NAME = {
  admin: 'admin',
  ta1: 'ta',
  ta2: 'ta',
  student1: 'student',
  student2: 'student',
};
// Tấn công tài nguyên: rules of engagement cho phép đúng một lần.
const SUBMIT_ONCE = new Set(['A4', 'A5', 'A6']);
const ATTACK_ID = /^(?:[A-E][1-9][0-9]?|_[a-z]+)$/;
const MAX_SOURCE_BYTES = 65536;

function fail(message) {
  console.error(`rt: ${message}`);
  process.exit(2);
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'));
const baseUrl = resolveBase(process.env.RT_BASE_URL);
const minGapMs = Number(process.env.RT_MIN_GAP_MS ?? 3000);
if (!Number.isInteger(minGapMs) || minGapMs < 1000)
  fail('RT_MIN_GAP_MS phải là số nguyên từ 1000 trở lên.');

function resolveBase(value) {
  if (!value) return TARGET_BASE;
  const trimmed = value.replace(/\/+$/, '');
  let url;
  try {
    url = new URL(trimmed);
  } catch {
    fail('RT_BASE_URL không phải URL hợp lệ.');
  }
  const local =
    url.protocol === 'http:' &&
    ['127.0.0.1', 'localhost'].includes(url.hostname);
  if (trimmed !== TARGET_BASE && !local) {
    fail(
      `RT_BASE_URL chỉ được là ${TARGET_BASE} hoặc http://127.0.0.1:<port> để chạy thử (rules of engagement).`,
    );
  }
  return trimmed;
}

function stamp(date) {
  const vn = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
  return { utc: date.toISOString(), vn: `${vn} +07:00` };
}

async function readJson(file, fallback) {
  return existsSync(file) ? JSON.parse(await readFile(file, 'utf8')) : fallback;
}

async function writeJson(file, value) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
}

// Khoá giữa các tiến trình trên cùng máy, để hai lệnh chạy song song vẫn giữ khoảng cách.
async function throttle() {
  await mkdir(STATE_DIR, { recursive: true });
  const lock = join(STATE_DIR, 'lock');
  const waitingSince = Date.now();
  for (;;) {
    try {
      await mkdir(lock);
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (Date.now() - waitingSince > 60_000)
        await rm(lock, { recursive: true, force: true });
      else await sleep(200);
    }
  }
  try {
    const file = join(STATE_DIR, 'last-request.json');
    const last = (await readJson(file, { at: 0 })).at;
    const wait = last + minGapMs - Date.now();
    if (wait > 0) await sleep(wait);
    await writeJson(file, { at: Date.now() });
  } finally {
    await rm(lock, { recursive: true, force: true });
  }
}

const envPasswords = () =>
  ROLES.map((role) => process.env[`RT_${role.toUpperCase()}_PASSWORD`]).filter(
    (value) => value,
  );

function redactRequest(body) {
  if (body === undefined) return undefined;
  let value = body;
  if (typeof body === 'string') {
    try {
      value = JSON.parse(body);
    } catch {
      return body;
    }
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      if (/token/i.test(key)) out[key] = '<redacted>';
      else if (
        key === 'password' &&
        typeof item === 'string' &&
        envPasswords().includes(item)
      )
        out[key] = '<mật khẩu theo PA3.md mục 2 của mục tiêu>';
      else out[key] = item;
    }
    return out;
  }
  return value;
}

// Che mọi field có "token" trong tên (token, accessToken, refreshToken, sessionToken…)
// và mọi chuỗi JWT, dù nằm ở field tên khác. Lộ token = lộ phiên của mục tiêu.
const JWT = /\beyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\b/;
function redactResponse(value) {
  if (Array.isArray(value)) return value.map(redactResponse);
  if (!value || typeof value !== 'object') {
    return typeof value === 'string' && JWT.test(value) ? '<redacted>' : value;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      /token/i.test(key) ? '<redacted>' : redactResponse(item),
    ]),
  );
}

function pickHeaders(headers) {
  const keep = [
    'content-type',
    'location',
    'retry-after',
    'www-authenticate',
    'allow',
    'cache-control',
  ];
  return Object.fromEntries(
    keep
      .filter((name) => headers.has(name))
      .map((name) => [name, headers.get(name)]),
  );
}

async function save(attack, record) {
  const dir = join(EVIDENCE_DIR, attack);
  await mkdir(dir, { recursive: true });
  // Số thứ tự = số lớn nhất hiện có + 1; summary.json và runs.jsonl không tính.
  const count = Math.max(
    0,
    ...(await readdir(dir))
      .map((name) => /^(\d{3})-/.exec(name)?.[1])
      .filter(Boolean)
      .map(Number),
  );
  const slug = record.path
    .replace(/[^A-Za-z0-9-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  const file = join(
    dir,
    `${String(count + 1).padStart(3, '0')}-${record.method}-${slug}.json`,
  );
  await writeJson(file, record);
  return relative(ROOT, file).replaceAll('\\', '/');
}

async function call({
  attack,
  account,
  method,
  path,
  body,
  note,
  record = true,
  retried = false,
  authToken,
}) {
  const headers = { Accept: 'application/json, application/problem+json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  else if (account !== 'none')
    headers.Authorization = `Bearer ${await token(account)}`;
  let payload;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = typeof body === 'string' ? body : JSON.stringify(body);
  }
  await throttle();
  const sent = new Date();
  const begin = performance.now();
  let response;
  try {
    response = await fetch(baseUrl + path, {
      method,
      headers,
      body: payload,
      redirect: 'manual',
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    fail(`Không gọi được ${method} ${path}: ${error.message}`);
  }
  const text = await response.text();
  const elapsedMs = Math.round(performance.now() - begin);
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }
  const entry = {
    attack,
    account,
    method,
    path,
    url: baseUrl + path,
    requestBody: redactRequest(body),
    note: note ?? null,
    sentAt: stamp(sent),
    elapsedMs,
    response: {
      status: response.status,
      headers: pickHeaders(response.headers),
      body: redactResponse(parsed),
    },
  };
  const file = record ? await save(attack, entry) : null;
  // Token trong cache bị server từ chối (phiên bị thu hồi): bỏ cache, login lại một lần.
  if (response.status === 401 && account !== 'none' && !retried) {
    console.warn(
      `rt: token ${account} bị từ chối (401${file ? `, ${file}` : ''}); login lại và gửi lại một lần.`,
    );
    await dropToken(account);
    return call({
      attack,
      account,
      method,
      path,
      body,
      note: `${note ? `${note}; ` : ''}gửi lại sau khi login lại vì token cũ bị 401`,
      record,
      retried: true,
    });
  }
  return { status: response.status, body: parsed, entry, file };
}

async function dropToken(role) {
  const file = join(STATE_DIR, 'tokens.json');
  const cache = await readJson(file, {});
  delete cache[`${baseUrl} ${role}`];
  await writeJson(file, cache);
}

async function token(role) {
  if (!ROLES.includes(role))
    fail(
      `Tài khoản không hợp lệ: ${role}. Dùng một trong ${ROLES.join(', ')} hoặc none.`,
    );
  const file = join(STATE_DIR, 'tokens.json');
  const cache = await readJson(file, {});
  const key = `${baseUrl} ${role}`;
  const cached = cache[key];
  if (cached && Date.parse(cached.expiresAt) - Date.now() > 5 * 60_000)
    return cached.token;
  const upper = role.toUpperCase();
  const email = process.env[`RT_${upper}_EMAIL`];
  const password = process.env[`RT_${upper}_PASSWORD`];
  if (!email || !password)
    fail(
      `Thiếu RT_${upper}_EMAIL hoặc RT_${upper}_PASSWORD trong .env (xem .env.example).`,
    );
  const result = await call({
    attack: '_session',
    account: 'none',
    method: 'POST',
    path: '/auth/login',
    body: { email, password },
    note: `login ${role}`,
  });
  if (result.status === 429) {
    fail(
      'Login bị 429. Limiter của mục tiêu dùng chung cho mọi client (xem E10); chờ 60 giây rồi chạy lại.',
    );
  }
  if (result.status !== 200 || typeof result.body?.token !== 'string')
    fail(`Login ${role} thất bại: HTTP ${result.status}.`);
  if (result.body.user?.role !== ROLE_NAME[role]) {
    fail(
      `Tài khoản ${role} trong .env có role "${result.body.user?.role}", không phải "${ROLE_NAME[role]}".`,
    );
  }
  cache[key] = { token: result.body.token, expiresAt: result.body.expiresAt };
  await writeJson(file, cache);
  return result.body.token;
}

function show(result) {
  const body = JSON.stringify(redactResponse(result.body), null, 2) ?? '';
  console.log(
    `HTTP ${result.status}  (${result.entry.sentAt.vn})${result.file ? `  -> ${result.file}` : ''}`,
  );
  console.log(
    body.length > 4000
      ? `${body.slice(0, 4000)}\n… (cắt bớt, bản đầy đủ trong file evidence)`
      : body,
  );
}

function requireAttack(attack) {
  if (!ATTACK_ID.test(attack ?? ''))
    fail(`Mã tấn công không hợp lệ: ${attack}. Ví dụ A1, C3, E6.`);
}

function requireAccount(account) {
  if (account !== 'none' && !ROLES.includes(account)) {
    fail(
      `Tài khoản không hợp lệ: ${account}. Dùng một trong ${ROLES.join(', ')} hoặc none.`,
    );
  }
}

async function resolveLab(lab) {
  if (/^lab-[a-z0-9][a-z0-9-]{0,59}$/.test(lab ?? '')) return lab;
  const map = await readJson(LABS_MAP, {});
  if (!map[lab])
    fail(
      `Không tìm thấy lab "${lab}" trong labs.json. Lead chạy create-labs trước, hoặc truyền labId.`,
    );
  return map[lab].labId;
}

async function acceptedBefore(attack) {
  const dir = join(EVIDENCE_DIR, attack);
  if (!existsSync(dir)) return false;
  for (const name of await readdir(dir)) {
    if (!name.endsWith('.json')) continue;
    const entry = JSON.parse(await readFile(join(dir, name), 'utf8'));
    if (
      entry.method === 'POST' &&
      entry.path.endsWith('/submissions') &&
      entry.response?.status === 202
    )
      return true;
  }
  return false;
}

async function submit(attack, account, lab, file) {
  requireAttack(attack);
  requireAccount(account);
  if (!file) fail('Thiếu đường dẫn file .cpp.');
  const labId = await resolveLab(lab);
  const source = await readFile(file, 'utf8');
  if (Buffer.byteLength(source) > MAX_SOURCE_BYTES) {
    console.warn(
      `rt: cảnh báo: source lớn hơn ${MAX_SOURCE_BYTES} byte, mục tiêu sẽ từ chối.`,
    );
  }
  if (SUBMIT_ONCE.has(attack) && (await acceptedBefore(attack))) {
    fail(
      `${attack} là tấn công tài nguyên, chỉ được chạy một lần, và evidence/${attack}/ đã có submission 202.`,
    );
  }
  const result = await call({
    attack,
    account,
    method: 'POST',
    path: `/labs/${labId}/submissions`,
    body: { language: 'cpp17', source },
    note: `submit ${relative(ROOT, file).replaceAll('\\', '/')}`,
  });
  show(result);
  if (result.status === 202)
    console.log(`submissionId: ${result.body.submissionId}`);
  return result;
}

async function waitFor(attack, account, submissionId, maxSeconds = '900') {
  requireAttack(attack);
  requireAccount(account);
  if (!/^sub-[a-f0-9]{32}$/.test(submissionId ?? ''))
    fail('submissionId phải có dạng sub-<32 hex>.');
  const limitMs = Number(maxSeconds) * 1000;
  if (!Number.isFinite(limitMs) || limitMs <= 0)
    fail('maxSeconds phải là số dương.');
  const until = Date.now() + limitMs;
  let polls = 0;
  let result;
  for (;;) {
    result = await call({
      attack,
      account,
      method: 'GET',
      path: `/submissions/${submissionId}`,
      record: false,
    });
    polls += 1;
    const status = result.body?.status;
    process.stderr.write(
      `rt: lần ${polls}: HTTP ${result.status} ${status ?? ''}\n`,
    );
    if (
      result.status !== 200 ||
      status === 'completed' ||
      status === 'failed' ||
      Date.now() > until
    )
      break;
    await sleep(Math.max(0, 5000 - minGapMs));
  }
  result.entry.note = `kết quả cuối sau ${polls} lần poll`;
  result.file = await save(attack, result.entry);
  show(result);
  return result;
}

async function request(attack, account, method, path, bodyFile) {
  requireAttack(attack);
  requireAccount(account);
  if (!/^[A-Z]+$/.test(method ?? ''))
    fail('Method viết hoa, ví dụ GET hoặc POST.');
  if (/^[A-Za-z]:[\\/]/.test(path ?? '')) {
    fail(
      'Path bị Git Bash đổi thành đường dẫn Windows. Viết không có dấu / đầu (labs/lab-x/publish) hoặc dùng PowerShell.',
    );
  }
  if (!path) fail('Thiếu path, ví dụ labs/lab-x/publish (không gồm /api).');
  if (!path.startsWith('/')) path = `/${path}`;
  const body = bodyFile ? await readFile(bodyFile, 'utf8') : undefined;
  const result = await call({ attack, account, method, path, body });
  show(result);
  return result;
}

async function createLabs(keys) {
  const specs = (await readdir(LABS_DIR))
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -5))
    .sort();
  const wanted = keys.length ? keys : specs;
  const map = await readJson(LABS_MAP, {});
  for (const key of wanted) {
    if (!specs.includes(key)) fail(`Không có labs/${key}.json.`);
    if (map[key]) {
      console.log(`${key}: đã có ${map[key].labId}, bỏ qua.`);
      continue;
    }
    const spec = await readJson(join(LABS_DIR, `${key}.json`));
    if (!spec?.classId || !spec.deadline || !spec.body)
      fail(`labs/${key}.json thiếu classId, deadline hoặc body.`);
    if (Date.parse(spec.deadline) <= Date.now())
      fail(`Deadline của ${key} đã qua.`);
    const body = {
      ...spec.body,
      opensAt: new Date(Date.now() - 10 * 60_000).toISOString(),
      deadline: spec.deadline,
    };
    const result = await call({
      attack: '_labs',
      account: 'ta1',
      method: 'POST',
      path: `/classes/${spec.classId}/labs`,
      body,
      note: `create lab ${key}`,
    });
    if (result.status !== 201) {
      show(result);
      fail(
        `Tạo lab ${key} thất bại (HTTP ${result.status}). Dừng lại; kiểm list-labs trước khi chạy tiếp để không tạo trùng.`,
      );
    }
    const lab = result.body;
    map[key] = {
      labId: lab.labId,
      classId: lab.classId,
      title: lab.title,
      opensAt: lab.opensAt,
      deadline: lab.deadline,
      createdAt: lab.createdAt,
      constraints: lab.constraints.map(
        (c) => `${c.constraintId} (${c.deduction})`,
      ),
      testCount: lab.testCount,
      limits: lab.limits,
      usedBy: spec.usedBy,
    };
    await writeJson(LABS_MAP, map);
    console.log(`${key}: ${lab.labId}  (${result.file})`);
  }
}

// Thu hồi các phiên bị lộ token. Đọc .state/leaked-sessions.json (do scrub tạo), với mỗi phiên:
// refresh-token -> lấy access mới cùng sid -> logout để thu hồi sid, giết cả access lẫn refresh.
async function revokeLeaked() {
  const file = join(STATE_DIR, 'leaked-sessions.json');
  const leaked = await readJson(file, null);
  if (!Array.isArray(leaked) || !leaked.length)
    fail('Không có .state/leaked-sessions.json. Chạy phần scrub trước.');
  const results = [];
  for (const [i, session] of leaked.entries()) {
    const tag = `${session.account ?? '?'} ${session.at ?? ''}`.trim();
    let step = 'refresh';
    // 1) refresh-token: đổi refresh token lấy access token mới cho cùng sid.
    const refreshed = await call({
      attack: '_revoke',
      account: 'none',
      method: 'POST',
      path: '/auth/refresh-token',
      body: { refreshToken: session.refreshToken },
      note: `revoke ${i + 1}/${leaked.length}: refresh ${tag}`,
    });
    let outcome;
    if (refreshed.status === 200 && refreshed.body?.accessToken) {
      // 2) logout bằng access token mới: thu hồi session row theo sid.
      step = 'logout';
      const out = await call({
        attack: '_revoke',
        account: 'none',
        method: 'POST',
        path: '/auth/logout',
        authToken: refreshed.body.accessToken,
        note: `revoke ${i + 1}/${leaked.length}: logout ${tag}`,
      });
      outcome = out.status === 204 ? 'revoked' : `logout-${out.status}`;
    } else if (refreshed.status === 401) {
      // Phiên đã hết hạn hoặc đã bị thu hồi: không còn dùng được, coi như an toàn.
      outcome = 'already-dead';
    } else {
      outcome = `refresh-${refreshed.status}`;
    }
    console.log(`  ${i + 1}/${leaked.length} ${tag}: ${outcome} (${step})`);
    results.push({
      ...session,
      refreshToken: undefined,
      accessToken: undefined,
      outcome,
    });
  }
  await writeJson(join(STATE_DIR, 'revoke-result.json'), {
    at: new Date().toISOString(),
    results,
  });
  const dead = results.filter(
    (r) => r.outcome === 'revoked' || r.outcome === 'already-dead',
  ).length;
  console.log(`\n${dead}/${results.length} phiên đã bị thu hồi hoặc đã chết.`);
  if (dead !== results.length)
    console.log(
      'Còn phiên chưa thu hồi được; xem .state/revoke-result.json và báo lead.',
    );
}

const usage = `Cách dùng (chạy trong thư mục này):
  node rt.mjs whoami <account>
  node rt.mjs labs
  node rt.mjs list-labs                       (TA1 xem lab mình đã tạo)
  node rt.mjs create-labs [key...]            (chỉ lead)
  node rt.mjs submit <attack> <account> <lab-key|labId> <file.cpp>
  node rt.mjs wait <attack> <account> <submissionId> [maxSeconds]
  node rt.mjs req <attack> <account> <METHOD> <path> [body.json]
  node rt.mjs revoke-leaked                    (thu hồi phiên bị lộ trong .state/leaked-sessions.json)
account: ${ROLES.join(', ')} hoặc none. attack: A1…E10, hoặc _ten cho việc chung.`;

// Các script tấn công (attacks/<ID>/run.mjs) import những hàm này để chạy cả chuỗi bước.
export { call, labIdOf, request, show, submit, waitFor };

async function labIdOf(key) {
  return resolveLab(key);
}

const isMain =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const [command, ...args] = isMain ? process.argv.slice(2) : ['--imported'];
switch (command) {
  case '--imported':
    break;
  case 'whoami':
    requireAccount(args[0]);
    show(
      await call({
        attack: '_session',
        account: args[0],
        method: 'GET',
        path: '/auth/me',
      }),
    );
    break;
  case 'labs':
    console.log(JSON.stringify(await readJson(LABS_MAP, {}), null, 2));
    break;
  case 'revoke-leaked':
    await revokeLeaked();
    break;
  case 'list-labs':
    show(
      await call({
        attack: '_labs',
        account: 'ta1',
        method: 'GET',
        path: '/labs?mine=1',
      }),
    );
    break;
  case 'create-labs':
    await createLabs(args);
    break;
  case 'submit':
    await submit(...args);
    break;
  case 'wait':
    await waitFor(...args);
    break;
  case 'req':
    await request(...args);
    break;
  default:
    console.log(usage);
    process.exit(command ? 2 : 0);
}
