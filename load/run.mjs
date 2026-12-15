#!/usr/bin/env node
// PA05-T08 load test: 80 student accounts each submit once to the same lab,
// all first attempts within 10 seconds, then follow every submission to its
// final result through the public API and SSE, the way the web client does.
// Needs only a base URL and credentials; never reads the database or the repo.
// Usage: see load/README.md.
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import {
  DEFAULT_COST_METRIC,
  FINAL_STATUSES,
  countStatus,
  costQuery,
  passed,
  buildReport,
  formatReport,
  modelReach,
  parseSse,
  retryDecision,
} from './lib.mjs';

const started = Date.now();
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
    900_000,
  ),
  pollMs: intSetting('', 'LOAD_POLL_MS', 30_000, 1_000, 600_000),
  modelCostCapUsd: process.env.LOAD_MODEL_COST_CAP_USD,
  prometheusUrl: (process.env.LOAD_PROMETHEUS_URL ?? '').replace(/\/+$/, ''),
  prometheusAuth: process.env.LOAD_PROMETHEUS_AUTHORIZATION ?? '',
  costMetric: process.env.LOAD_COST_METRIC || DEFAULT_COST_METRIC,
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
function log(message) {
  const t = ((Date.now() - started) / 1000).toFixed(1).padStart(7);
  console.error(`[${t}s] ${message}`);
}
const budget = new AbortController();
const { signal } = budget;
const responsesByPhase = {};
const sleep = (ms, until = signal) => delay(ms, undefined, { signal: until });

// Record each HTTP attempt, including recovered errors, before reading the body.
async function trackedFetch(phase, url, options) {
  signal.throwIfAborted();
  const counts = (responsesByPhase[phase] ??= {});
  try {
    const response = await fetch(url, options);
    countStatus(counts, response.status);
    return response;
  } catch (error) {
    if (
      !options.signal.aborted ||
      options.signal.reason?.name === 'TimeoutError'
    )
      countStatus(counts, 0);
    throw error;
  }
}

// ---- HTTP ----------------------------------------------------------------

/** One request; status 0 means the request never got a response. */
async function request(
  phase,
  method,
  path,
  { token, body, headers = {}, until = signal, timeoutMs = 60_000 } = {},
) {
  const init = {
    method,
    headers: {
      accept: 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.any([until, AbortSignal.timeout(timeoutMs)]),
  };
  try {
    const response = await trackedFetch(
      phase,
      phase === 'cost' ? path : config.baseUrl + path,
      init,
    );
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: response.status, headers: response.headers, json };
  } catch (error) {
    signal.throwIfAborted();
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
    request('login', 'POST', '/auth/login', { body: { username, password } }),
  );
  if (res.status !== 200 || !res.json?.accessToken)
    return { failureStatus: res.status };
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
    request(
      'createLab',
      'POST',
      `/classes/${encodeURIComponent(config.classId)}/labs`,
      {
        token: taToken,
        body,
        headers: { 'idempotency-key': key },
      },
    ),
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
      const response = await trackedFetch(
        'sse',
        `${config.baseUrl}/labs/${encodeURIComponent(labId)}/submissions/mine/events`,
        {
          headers: {
            accept: 'text/event-stream',
            authorization: `Bearer ${record.token}`,
          },
          signal: AbortSignal.any([signal, controller.signal]),
        },
      );
      if (response.status !== 200 || !response.body) {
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
    } catch {
      // Polling recovers dropped streams.
    } finally {
      resolveReady(false);
    }
  };
  void run();
  return { ready, close: () => controller.abort() };
}

// ---- metrics (optional) --------------------------------------------------

async function readCost(labId, lastFinalAt) {
  if (!config.prometheusUrl)
    return {
      available: false,
      reason:
        'the public API does not expose model spend; set LOAD_PROMETHEUS_URL (read-only metrics) to read it',
    };
  if (lastFinalAt === null)
    return { available: false, reason: 'no final submission observed' };
  // The worker polls lab spend every 15s (src/worker/cli.ts). An export
  // immediately after judging can still contain the previous snapshot.
  const query = costQuery(labId, lastFinalAt + 15_000, config.costMetric);
  const url = `${config.prometheusUrl}/api/v1/query?query=${encodeURIComponent(query)}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const { status, json } = await request('cost', 'GET', url, {
      headers: config.prometheusAuth
        ? { authorization: config.prometheusAuth }
        : {},
      timeoutMs: 20_000,
    });
    if (status !== 200 || !Array.isArray(json?.data?.result))
      return {
        available: false,
        reason: `metrics query failed (status ${status || 'network error'})`,
        query,
      };
    const series = json.data.result;
    if (series.length) {
      const value = series[0]?.value?.[1];
      if (
        typeof value !== 'string' ||
        !value.trim() ||
        !Number.isFinite(Number(value)) ||
        Number(value) < 0
      )
        return { available: false, reason: 'invalid metrics sample', query };
      return {
        available: true,
        usd: Number(value),
        source: 'Prometheus',
        query,
      };
    }
    if (attempt < 3) await sleep(20_000);
  }
  return {
    available: false,
    reason: 'no series after 3 metrics queries (missing or stale samples)',
    query,
  };
}

// ---- run -----------------------------------------------------------------

async function run(state) {
  const { records, meta, streams, replays } = state;
  const version = await request('version', 'GET', '/version');
  meta.version =
    version.status === 200 && version.json
      ? [version.json.commit, version.json.tag].filter(Boolean).join(' ')
      : null;
  log(`server version: ${meta.version ?? `unavailable (${version.status})`}`);

  const ta = await login(config.taUsername, config.taPassword);
  if (!ta.token)
    throw new Error(
      `TA login failed with ${ta.failureStatus || 'network error'}`,
    );
  const labId = config.labId || (await createLab(ta.token));
  meta.labId = labId;
  log(`${config.labId ? 'using' : 'created'} lab ${labId} (${config.profile})`);

  // Log in before the burst: the 10-second window covers submits only.
  log(`logging in ${records.length} students`);
  for (let i = 0; i < records.length; i += 10)
    await Promise.all(
      records.slice(i, i + 10).map(async (r) => {
        const session = await login(r.student, config.password);
        Object.assign(r, session);
      }),
    );

  const signedIn = records.filter((r) => r.token);
  let finished = 0;
  let lastFinalAt = null;
  // Set once every submit has its final answer; until then "all accepted are
  // final" would be judged against a partial count.
  let burstDone = false;
  const polling = new AbortController();
  const onSummary = (record) => (summary, source) => {
    if (
      record.finalAt !== null ||
      !record.submissionIds.includes(summary.id) ||
      !FINAL_STATUSES.has(summary.status)
    )
      return;
    record.finalAt = Date.now();
    lastFinalAt = record.finalAt;
    record.finalStatus = summary.status;
    record.finalSource = source;
    record.verdict = summary.verdict ?? summary.judgeResult?.verdict ?? null;
    finished++;
    if (
      burstDone &&
      finished === records.filter((r) => r.acceptedAt !== null).length
    )
      polling.abort();
  };

  for (const r of signedIn) streams.push(openStream(r, labId, onSummary(r)));
  const readyTimeout = new AbortController();
  const ready = await Promise.race([
    Promise.all(streams.map((s) => s.ready)),
    sleep(30_000, AbortSignal.any([signal, readyTimeout.signal])).then(
      () => null,
    ),
  ]);
  readyTimeout.abort();
  const open = ready ? ready.filter(Boolean).length : 0;
  meta.sseStreamsOpen = open;
  log(`SSE streams open: ${open}/${records.length}`);

  // The burst: first attempts spread evenly over spreadMs (< 10 s).
  const t0 = Date.now() + 500;
  const step = records.length > 1 ? config.spreadMs / (records.length - 1) : 0;
  log(`sending ${records.length} submissions over ${config.spreadMs}ms`);
  await Promise.all(
    signedIn.map(async (r, i) => {
      await sleep(Math.max(0, t0 + i * step - Date.now()));
      const key = randomUUID();
      r.key = key;
      const res = await withRetry(`submit ${r.student}`, async (attempt) => {
        r.attempts = attempt;
        const now = Date.now();
        if (r.firstSentAt === null) r.firstSentAt = now;
        r.lastSentAt = now;
        const response = await request(
          'submit',
          'POST',
          `/labs/${encodeURIComponent(labId)}/submissions`,
          {
            token: r.token,
            body: { code: SOLUTION },
            headers: { 'idempotency-key': key },
          },
        );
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
  burstDone = true;
  const untilFinal = AbortSignal.any([signal, polling.signal]);
  if (finished === accepted) polling.abort();
  try {
    while (!untilFinal.aborted) {
      await sleep(config.pollMs, untilFinal);
      const pending = records.filter(
        (r) => r.acceptedAt !== null && r.finalAt === null,
      );
      log(`waiting: ${finished}/${accepted} final, ${pending.length} pending`);
      for (const r of pending) {
        if (untilFinal.aborted) break;
        const res = await request(
          'poll',
          'GET',
          `/submissions/${encodeURIComponent(r.submissionIds[0])}`,
          { token: r.token, until: untilFinal },
        );
        if (res.status === 200 && res.json?.submission)
          onSummary(r)(res.json.submission, 'poll');
      }
    }
  } catch (error) {
    if (!polling.signal.aborted) throw error;
  } finally {
    for (const stream of streams) stream.close();
  }
  signal.throwIfAborted();

  // Replay check: send each accepted request once more with the same key, as
  // a client would after a lost response. The server must answer with the
  // same submission; the row count below shows whether it made a new one.
  if (replays)
    await Promise.all(
      records
        .filter((r) => r.acceptedAt !== null)
        .map(async (r) => {
          const res = await withRetry(`replay ${r.student}`, () =>
            request(
              'replay',
              'POST',
              `/labs/${encodeURIComponent(labId)}/submissions`,
              {
                token: r.token,
                body: { code: SOLUTION },
                headers: { 'idempotency-key': r.key },
              },
            ),
          );
          const id = res.json?.submission?.id;
          if (res.status === 201 && id && !r.submissionIds.includes(id))
            r.submissionIds.push(id);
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
        'list',
        'GET',
        `/labs/${encodeURIComponent(labId)}/submissions?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
        { token: ta.token },
      ),
    );
    if (res.status !== 200 || !Array.isArray(res.json?.submissions)) {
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

  if (
    listOk &&
    records.every(
      (r) =>
        r.acceptedAt === null ||
        listed.get(r.student)?.includes(r.submissionIds[0]),
    )
  )
    state.listed = listed;
  const items = await request(
    'review',
    'GET',
    `/labs/${encodeURIComponent(labId)}/review-items`,
    { token: ta.token },
  );
  state.model =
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
  state.cost = await readCost(labId, lastFinalAt);
}

async function main() {
  // One budget from startup through all verification, including waits and retries.
  // Leave five seconds for the report before the grader's 15-minute cutoff.
  const timer = setTimeout(
    () => budget.abort(),
    Math.max(0, started + config.timeoutMs - 5_000 - Date.now()),
  );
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
    failureStatus: null,
    submissionIds: [],
    replayed: 0,
    key: null,
  }));
  const state = {
    records,
    streams: [],
    responsesByPhase,
    listed: null,
    model: { available: false, reason: 'review items not read' },
    cost: { available: false, reason: 'cost not read' },
    replays: config.replayCheck ? [] : null,
    startedAt: started,
    meta: {
      label: config.label,
      baseUrl: config.baseUrl,
      labId: config.labId || null,
      labProfile: config.profile,
      spreadMs: config.spreadMs,
      sseStreamsOpen: 0,
    },
  };
  try {
    await run(state);
  } catch (error) {
    state.error = signal.aborted ? 'time budget exhausted' : error.message;
  } finally {
    clearTimeout(timer);
    for (const stream of state.streams) stream.close();
  }
  state.meta.finalSeenVia = records.reduce((acc, r) => {
    if (r.finalSource) acc[r.finalSource] = (acc[r.finalSource] ?? 0) + 1;
    return acc;
  }, {});
  const report = buildReport({ ...state, timedOut: signal.aborted });
  console.log(formatReport(report));
  console.log('--- JSON ---');
  console.log(JSON.stringify(report, null, 2));
  if (config.jsonOut)
    await writeFile(config.jsonOut, `${JSON.stringify(report, null, 2)}\n`);

  process.exitCode = passed(report) ? 0 : 1;
}

main().catch((error) => {
  console.error(`load: ${error instanceof Error ? error.message : 'failed'}`);
  process.exitCode = 1;
});
