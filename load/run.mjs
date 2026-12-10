#!/usr/bin/env node
// PA05-T08 load test: 80 student accounts each submit once to the same lab,
// all first attempts within 10 seconds, then follow every submission to its
// final result through the public API and SSE, the way the web client does.
// Needs only a base URL and credentials; never reads the database or the repo.
// Usage: see load/README.md.
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import {
  FINAL_STATUSES,
  buildReport,
  formatReport,
  modelReach,
  parseSse,
  retryDecision,
} from './lib.mjs';

const { values: args } = parseArgs({
  options: {
    'base-url': { type: 'string' },
    'lab-id': { type: 'string' },
    'class-id': { type: 'string' },
    profile: { type: 'string' },
    students: { type: 'string' },
    'spread-ms': { type: 'string' },
    'timeout-ms': { type: 'string' },
    'json-out': { type: 'string' },
    label: { type: 'string' },
  },
});

function setting(arg, env, fallback) {
  const value = args[arg] ?? process.env[env];
  return value === undefined || value === '' ? fallback : value;
}
function intSetting(arg, env, fallback, min, max) {
  const raw = setting(arg, env, String(fallback));
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max)
    throw new Error(`${env} must be an integer between ${min} and ${max}`);
  return n;
}

const config = {
  baseUrl: setting('base-url', 'LOAD_BASE_URL', '').replace(/\/+$/, ''),
  // Credentials come only from the environment so they never show in `ps`.
  password: process.env.LOAD_PASSWORD ?? '',
  taPassword: process.env.LOAD_TA_PASSWORD || process.env.LOAD_PASSWORD || '',
  taUsername: process.env.LOAD_TA_USERNAME || 'pa5.load.ta',
  studentPrefix: process.env.LOAD_STUDENT_PREFIX || 'pa5.load',
  classId: setting('class-id', 'LOAD_CLASS_ID', 'pa5-load-class'),
  labId: setting('lab-id', 'LOAD_LAB_ID', ''),
  profile: setting('profile', 'LOAD_LAB_PROFILE', 'model'),
  students: intSetting('students', 'LOAD_STUDENTS', 80, 1, 99),
  spreadMs: intSetting('spread-ms', 'LOAD_SPREAD_MS', 2_000, 0, 9_000),
  timeoutMs: intSetting(
    'timeout-ms',
    'LOAD_TIMEOUT_MS',
    900_000,
    10_000,
    3_600_000,
  ),
  pollMs: intSetting('', 'LOAD_POLL_MS', 30_000, 1_000, 600_000),
  modelCostCapUsd: process.env.LOAD_MODEL_COST_CAP_USD,
  prometheusUrl: (process.env.LOAD_PROMETHEUS_URL ?? '').replace(/\/+$/, ''),
  prometheusAuth: process.env.LOAD_PROMETHEUS_AUTHORIZATION ?? '',
  costMetric: process.env.LOAD_COST_METRIC || 'leetkob_lab_model_spend_usd',
  jsonOut: setting('json-out', 'LOAD_JSON_OUT', ''),
  replayCheck: process.env.LOAD_REPLAY_CHECK !== '0',
  label: setting('label', 'LOAD_LABEL', 'load run'),
};

if (!/^https?:\/\/[^/]+/.test(config.baseUrl))
  fail('LOAD_BASE_URL (or --base-url) must be an http(s) URL');
if (!config.password) fail('LOAD_PASSWORD must be set (student password)');
if (!['model', 'hard-rules'].includes(config.profile))
  fail('LOAD_LAB_PROFILE must be "model" or "hard-rules"');

function fail(message) {
  console.error(`load: ${message}`);
  process.exit(2);
}
const started = Date.now();
function log(message) {
  const t = ((Date.now() - started) / 1000).toFixed(1).padStart(7);
  console.error(`[${t}s] ${message}`);
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---- HTTP ----------------------------------------------------------------

/** One request; status 0 means the request never got a response. */
async function request(method, path, { token, body, headers = {} } = {}) {
  const init = {
    method,
    headers: {
      accept: 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  };
  try {
    const response = await fetch(config.baseUrl + path, init);
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: response.status, headers: response.headers, json };
  } catch (error) {
    return { status: 0, headers: new Headers(), json: null, error };
  }
}

/** Retries 429/502/503/504/network with backoff; same headers every time. */
async function withRetry(label, send) {
  for (let attempt = 1; ; attempt++) {
    const res = await send(attempt);
    const decision = retryDecision({
      status: res.status,
      attempt,
      retryAfter: res.headers.get('retry-after'),
      random: Math.random(),
    });
    if (!decision.retry) return res;
    log(
      `${label}: ${res.status || 'network error'}, retry in ${decision.delayMs}ms`,
    );
    await sleep(decision.delayMs);
  }
}

async function login(username, password) {
  const res = await withRetry(`login ${username}`, () =>
    request('POST', '/auth/login', { body: { username, password } }),
  );
  if (res.status !== 200 || !res.json?.accessToken)
    throw new Error(
      `login ${username} failed with ${res.status || 'network error'}`,
    );
  return { token: res.json.accessToken, userId: res.json.user?.id };
}

// ---- lab -----------------------------------------------------------------

// A lab written for this test, not taken from any dev or eval set.
const SOLUTION = `#include <iostream>

long long add(long long a, long long b) { return a + b; }

int main() {
  long long a = 0, b = 0;
  std::cin >> a >> b;
  std::cout << add(a, b) << "\\n";
  return 0;
}
`;

function labPayload() {
  const constraints = [
    { id: 'no-goto', text: 'Do not use `goto`.', deduction: 1 },
  ];
  if (config.profile === 'model')
    constraints.push({
      id: 'helper-fn',
      text: 'Compute the sum in a separate helper function, not inside main.',
      deduction: 1,
    });
  const deadline = new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString();
  return {
    title: `PA05 load test ${new Date().toISOString().slice(0, 16)}Z`,
    statement: 'Read two integers a and b and print a + b.\n',
    deadline,
    tests: [
      { id: 't1', input: '2 3\n', expectedOutput: '5\n' },
      { id: 't2', input: '-7 7\n', expectedOutput: '0\n' },
      {
        id: 't3',
        input: '1000000000000 2345678901\n',
        expectedOutput: '1002345678901\n',
      },
    ],
    constraints,
    ...(config.modelCostCapUsd
      ? { modelCostCapUsd: Number(config.modelCostCapUsd) }
      : {}),
  };
}

async function createLab(taToken) {
  const key = randomUUID();
  const body = labPayload();
  const res = await withRetry('create lab', () =>
    request('POST', `/classes/${encodeURIComponent(config.classId)}/labs`, {
      token: taToken,
      body,
      headers: { 'idempotency-key': key },
    }),
  );
  if (res.status !== 201 || !res.json?.lab?.id)
    throw new Error(`create lab failed with ${res.status || 'network error'}`);
  return res.json.lab.id;
}

// ---- SSE -----------------------------------------------------------------

/**
 * Opens the student's own event stream for the lab and calls onSummary for
 * every submission summary it carries (snapshot and submission events).
 */
function openStream(record, labId, onSummary) {
  const controller = new AbortController();
  let resolveReady;
  const ready = new Promise((resolve) => (resolveReady = resolve));
  const run = async () => {
    try {
      const response = await fetch(
        `${config.baseUrl}/labs/${encodeURIComponent(labId)}/submissions/mine/events`,
        {
          headers: {
            accept: 'text/event-stream',
            authorization: `Bearer ${record.token}`,
          },
          signal: controller.signal,
        },
      );
      if (response.status !== 200 || !response.body) {
        record.sseStatus = response.status;
        resolveReady(false);
        return;
      }
      const decoder = new TextDecoder();
      let buffer = '';
      for await (const chunk of response.body) {
        buffer += decoder.decode(chunk, { stream: true });
        const { events, rest } = parseSse(buffer);
        buffer = rest;
        for (const { event, data } of events) {
          let payload;
          try {
            payload = JSON.parse(data);
          } catch {
            continue;
          }
          if (event === 'snapshot') {
            resolveReady(true);
            for (const s of payload.submissions ?? []) onSummary(s, 'sse');
          } else if (event === 'submission') onSummary(payload, 'sse');
        }
      }
      record.sseClosed = true;
    } catch {
      if (!controller.signal.aborted) record.sseClosed = true;
    } finally {
      resolveReady(false);
    }
  };
  void run();
  return { ready, close: () => controller.abort() };
}

// ---- metrics (optional) --------------------------------------------------

async function readCost(labId) {
  if (!config.prometheusUrl)
    return {
      available: false,
      reason:
        'the public API does not expose model spend; set LOAD_PROMETHEUS_URL (read-only metrics) to read it',
    };
  const query = `sum(${config.costMetric}{lab_id="${labId}"})`;
  try {
    const res = await fetch(
      `${config.prometheusUrl}/api/v1/query?query=${encodeURIComponent(query)}`,
      {
        headers: config.prometheusAuth
          ? { authorization: config.prometheusAuth }
          : {},
        signal: AbortSignal.timeout(20_000),
      },
    );
    const json = await res.json().catch(() => null);
    const value = json?.data?.result?.[0]?.value?.[1];
    if (res.status !== 200 || value === undefined)
      return {
        available: false,
        reason: `metrics query returned ${res.status}${value === undefined ? ' with no series' : ''}`,
        query,
      };
    return {
      available: true,
      usd: Number(value),
      source: `Prometheus ${config.costMetric}`,
      query,
    };
  } catch (error) {
    return {
      available: false,
      reason: `metrics query failed: ${error?.name ?? 'error'}`,
      query,
    };
  }
}

// ---- run -----------------------------------------------------------------

async function main() {
  const version = await request('GET', '/version');
  const versionText =
    version.status === 200 && version.json
      ? [version.json.commit, version.json.tag].filter(Boolean).join(' ')
      : null;
  log(`server version: ${versionText ?? `unavailable (${version.status})`}`);

  const ta = await login(config.taUsername, config.taPassword);
  const labId = config.labId || (await createLab(ta.token));
  log(`${config.labId ? 'using' : 'created'} lab ${labId} (${config.profile})`);

  const records = Array.from({ length: config.students }, (_, i) => ({
    student: `${config.studentPrefix}${String(i + 1).padStart(2, '0')}`,
    token: null,
    userId: null,
    firstSentAt: null,
    lastSentAt: null,
    acceptedAt: null,
    finalAt: null,
    finalStatus: null,
    finalSource: null,
    verdict: null,
    attempts: 0,
    statuses: [],
    failureStatus: null,
    submissionIds: [],
    replayed: 0,
    sseStatus: null,
    sseClosed: false,
    key: null,
  }));

  // Log in before the burst: the 10-second window covers submits only.
  log(`logging in ${records.length} students`);
  for (let i = 0; i < records.length; i += 10)
    await Promise.all(
      records.slice(i, i + 10).map(async (r) => {
        const session = await login(r.student, config.password);
        r.token = session.token;
        r.userId = session.userId;
      }),
    );

  let finished = 0;
  // Set once every submit has its final answer; until then "all accepted are
  // final" would be judged against a partial count.
  let burstDone = false;
  let resolveAll;
  const allFinal = new Promise((resolve) => (resolveAll = resolve));
  const onSummary = (record) => (summary, source) => {
    if (
      record.finalAt !== null ||
      !record.submissionIds.includes(summary.id) ||
      !FINAL_STATUSES.has(summary.status)
    )
      return;
    record.finalAt = Date.now();
    record.finalStatus = summary.status;
    record.finalSource = source;
    record.verdict = summary.verdict ?? summary.judgeResult?.verdict ?? null;
    finished++;
    if (
      burstDone &&
      finished === records.filter((r) => r.acceptedAt !== null).length
    )
      resolveAll();
  };

  const streams = records.map((r) => openStream(r, labId, onSummary(r)));
  let readyTimer;
  const ready = await Promise.race([
    Promise.all(streams.map((s) => s.ready)),
    new Promise((resolve) => {
      readyTimer = setTimeout(() => resolve(null), 30_000);
    }),
  ]);
  clearTimeout(readyTimer);
  const open = ready ? ready.filter(Boolean).length : 0;
  log(`SSE streams open: ${open}/${records.length}`);

  // The burst: first attempts spread evenly over spreadMs (< 10 s).
  const t0 = Date.now() + 500;
  const step = records.length > 1 ? config.spreadMs / (records.length - 1) : 0;
  log(`sending ${records.length} submissions over ${config.spreadMs}ms`);
  await Promise.all(
    records.map(async (r, i) => {
      await sleep(Math.max(0, t0 + i * step - Date.now()));
      const key = randomUUID();
      r.key = key;
      const res = await withRetry(`submit ${r.student}`, async (attempt) => {
        r.attempts = attempt;
        const now = Date.now();
        if (r.firstSentAt === null) r.firstSentAt = now;
        r.lastSentAt = now;
        const response = await request(
          'POST',
          `/labs/${encodeURIComponent(labId)}/submissions`,
          {
            token: r.token,
            body: { code: SOLUTION },
            headers: { 'idempotency-key': key },
          },
        );
        r.statuses.push(response.status);
        const id = response.json?.submission?.id;
        if (response.status === 201 && id && !r.submissionIds.includes(id))
          r.submissionIds.push(id);
        if (response.headers.get('idempotent-replayed') === 'true')
          r.replayed++;
        return response;
      });
      if (res.status === 201 && res.json?.submission?.id) {
        r.acceptedAt = Date.now();
        // The submission may already be final when the response arrives.
        onSummary(r)(res.json.submission, 'response');
      } else r.failureStatus = res.status;
    }),
  );
  const accepted = records.filter((r) => r.acceptedAt !== null).length;
  const sentTimes = records.map((r) => r.firstSentAt);
  log(
    `accepted ${accepted}/${records.length}; first attempts spanned ${((Math.max(...sentTimes) - Math.min(...sentTimes)) / 1000).toFixed(2)}s`,
  );
  burstDone = true;
  if (finished === accepted) resolveAll();

  // Safety net for dropped streams: read the submission like a reload would.
  let polling = true;
  const poller = (async () => {
    while (polling) {
      await sleep(config.pollMs);
      if (!polling) break;
      const pending = records.filter(
        (r) => r.acceptedAt !== null && r.finalAt === null,
      );
      log(`waiting: ${finished}/${accepted} final, ${pending.length} pending`);
      for (const r of pending) {
        // Stop once every result is in: do not wait on the remaining reads.
        if (!polling) break;
        const res = await request(
          'GET',
          `/submissions/${encodeURIComponent(r.submissionIds[0])}`,
          { token: r.token },
        );
        if (res.status === 200 && res.json?.submission)
          onSummary(r)(res.json.submission, 'poll');
      }
    }
  })();

  let deadline;
  const timedOut = await Promise.race([
    allFinal.then(() => false),
    new Promise((resolve) => {
      deadline = setTimeout(() => resolve(true), config.timeoutMs);
    }),
  ]);
  // A pending timer would keep the process alive after the report.
  clearTimeout(deadline);
  polling = false;
  for (const s of streams) s.close();
  log(
    timedOut
      ? 'timed out waiting for final results'
      : 'all accepted submissions are final',
  );
  await poller.catch(() => {});

  // Replay check: send each accepted request once more with the same key, as
  // a client would after a lost response. The server must answer with the
  // same submission; the row count below shows whether it made a new one.
  const replays = [];
  if (config.replayCheck)
    await Promise.all(
      records
        .filter((r) => r.acceptedAt !== null)
        .map(async (r) => {
          const res = await withRetry(`replay ${r.student}`, () =>
            request('POST', `/labs/${encodeURIComponent(labId)}/submissions`, {
              token: r.token,
              body: { code: SOLUTION },
              headers: { 'idempotency-key': r.key },
            }),
          );
          replays.push({
            status: res.status,
            replayed: res.headers.get('idempotent-replayed') === 'true',
            id: res.json?.submission?.id ?? null,
            expected: r.submissionIds[0],
          });
        }),
    );

  // Duplicates: ask the server, as the TA, for every row in the lab.
  const listed = new Map();
  let cursor = null;
  let listOk = true;
  do {
    const res = await withRetry('list submissions', () =>
      request(
        'GET',
        `/labs/${encodeURIComponent(labId)}/submissions?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
        { token: ta.token },
      ),
    );
    if (res.status !== 200) {
      listOk = false;
      log(`TA submission list failed with ${res.status}`);
      break;
    }
    for (const s of res.json.submissions ?? []) {
      const student =
        records.find((r) => r.userId === s.studentId)?.student ?? s.studentId;
      listed.set(student, [...(listed.get(student) ?? []), s.id]);
    }
    cursor = res.json.nextCursor ?? null;
  } while (cursor);

  const items = await request(
    'GET',
    `/labs/${encodeURIComponent(labId)}/review-items`,
    { token: ta.token },
  );
  const model =
    items.status === 200 && Array.isArray(items.json?.items)
      ? {
          available: true,
          source: 'TA GET /labs/:labId/review-items (verdict source)',
          ...modelReach(items.json.items),
        }
      : {
          available: false,
          reason: `review items returned ${items.status}`,
        };
  const cost = await readCost(labId);

  const report = buildReport({
    records,
    listed: listOk ? listed : null,
    model,
    cost,
    replays: config.replayCheck ? replays : null,
    startedAt: started,
    timedOut,
    meta: {
      label: config.label,
      baseUrl: config.baseUrl,
      version: versionText,
      labId,
      labProfile: config.profile,
      spreadMs: config.spreadMs,
      sseStreamsOpen: open,
      finalSeenVia: records.reduce((acc, r) => {
        if (r.finalSource) acc[r.finalSource] = (acc[r.finalSource] ?? 0) + 1;
        return acc;
      }, {}),
    },
  });
  console.log(formatReport(report));
  console.log('--- JSON ---');
  console.log(JSON.stringify(report, null, 2));
  if (config.jsonOut)
    await writeFile(config.jsonOut, `${JSON.stringify(report, null, 2)}\n`);

  const ok =
    report.accepted === report.students &&
    report.withFinalResult === report.accepted &&
    report.duplicates.studentsWithMoreThanOne === 0 &&
    report.responses5xx === 0 &&
    !timedOut;
  process.exitCode = ok ? 0 : 1;
}

main().catch((error) => {
  console.error(`load: ${error instanceof Error ? error.message : 'failed'}`);
  process.exitCode = 1;
});
