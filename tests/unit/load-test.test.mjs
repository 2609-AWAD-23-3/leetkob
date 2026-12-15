import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildReport,
  countDuplicates,
  formatReport,
  modelReach,
  parseRetryAfter,
  parseSse,
  percentile,
  retryDecision,
  summarizeReplays,
} from '../../load/lib.mjs';

test('load percentile: nearest rank, ignores non-numbers, null when empty', () => {
  const values = [10, 1, 9, 2, 8, 3, 7, 4, 6, 5];
  assert.equal(percentile(values, 50), 5);
  assert.equal(percentile(values, 95), 10);
  assert.equal(percentile(values, 100), 10);
  assert.equal(percentile(values, 0), 1);
  assert.equal(percentile([42], 95), 42);
  assert.equal(percentile([3, NaN, 1, Infinity, 2], 50), 2);
  assert.equal(percentile([], 50), null);
  // 80 latencies 1..80 s: p95 is the 76th value, not an interpolated guess.
  const eighty = Array.from({ length: 80 }, (_, i) => 80 - i);
  assert.equal(percentile(eighty, 95), 76);
  assert.equal(percentile(eighty, 50), 40);
  assert.throws(() => percentile(values, 101), RangeError);
  // The input array is not reordered.
  assert.deepEqual(values.slice(0, 3), [10, 1, 9]);
});

test('load retry: 429, 502-504 and network errors retry; others do not', () => {
  for (const status of [0, 429, 502, 503, 504])
    assert.equal(retryDecision({ status, attempt: 1 }).retry, true, status);
  for (const status of [200, 201, 400, 401, 403, 404, 409, 413, 415, 500])
    assert.equal(retryDecision({ status, attempt: 1 }).retry, false, status);
});

test('load retry: Retry-After wins over backoff; backoff grows and is capped', () => {
  assert.equal(
    retryDecision({ status: 429, attempt: 1, retryAfter: '7', random: 0 })
      .delayMs,
    7000,
  );
  const d1 = retryDecision({ status: 503, attempt: 1, random: 0.5 }).delayMs;
  const d3 = retryDecision({ status: 503, attempt: 3, random: 0.5 }).delayMs;
  assert.equal(d1, 500);
  assert.equal(d3, 2000);
  assert.equal(
    retryDecision({ status: 503, attempt: 7, random: 0.5, maxAttempts: 99 })
      .delayMs,
    15_000,
  );
  // Jitter stays within 0.5x..1.5x of the backoff.
  assert.equal(
    retryDecision({ status: 0, attempt: 2, random: 0 }).delayMs,
    500,
  );
  assert.equal(
    retryDecision({ status: 0, attempt: 2, random: 0.999 }).delayMs,
    1499,
  );
});

test('load retry: stops at maxAttempts', () => {
  assert.equal(
    retryDecision({ status: 429, attempt: 7, maxAttempts: 8 }).retry,
    true,
  );
  assert.deepEqual(retryDecision({ status: 429, attempt: 8, maxAttempts: 8 }), {
    retry: false,
    delayMs: 0,
  });
});

test('load retry: Retry-After accepts delta-seconds only', () => {
  assert.equal(parseRetryAfter('12'), 12);
  assert.equal(parseRetryAfter(' 3 '), 3);
  assert.equal(parseRetryAfter('Wed, 21 Oct 2026 07:28:00 GMT'), null);
  assert.equal(parseRetryAfter('-1'), null);
  assert.equal(parseRetryAfter(null), null);
});

test('load duplicates: counts students, not rows, from both sources', () => {
  const listed = new Map([
    ['s01', ['a']],
    ['s02', ['b', 'c', 'd']],
    ['s03', ['e']],
  ]);
  const returned = new Map([
    ['s01', ['a']],
    ['s02', ['b']],
    ['s03', ['e', 'f']],
    ['s04', []],
  ]);
  assert.deepEqual(countDuplicates(listed, returned), {
    students: 2,
    extraRows: 3,
    duplicated: ['s02', 's03'],
  });
  // A replay that returns the same id is not a duplicate.
  assert.equal(
    countDuplicates(new Map([['s01', ['a']]]), new Map([['s01', ['a', 'a']]]))
      .students,
    0,
  );
  assert.equal(countDuplicates(new Map()).students, 0);
});

test('load SSE: splits events, drops pings, keeps the unfinished tail', () => {
  const { events, rest } = parseSse(
    ': ping\n\nevent: snapshot\ndata: {"a":1}\n\nevent: submission\r\ndata: {"b":\r\ndata: 2}\r\n\r\nevent: subm',
  );
  assert.deepEqual(events, [
    { event: 'snapshot', data: '{"a":1}' },
    { event: 'submission', data: '{"b":\n2}' },
  ]);
  assert.equal(rest, 'event: subm');
});

test('load model reach: model verdicts count unless never sent', () => {
  const items = [
    { submissionId: 'x', source: 'hard_rule', unsureCause: null },
    { submissionId: 'x', source: 'model', unsureCause: null },
    { submissionId: 'y', source: 'model', unsureCause: 'timeout' },
    { submissionId: 'z', source: 'model', unsureCause: 'model_off' },
    { submissionId: 'w', source: 'model', unsureCause: 'cost_cap' },
    { submissionId: 'v', source: 'hard_rule', unsureCause: null },
  ];
  assert.deepEqual(modelReach(items), {
    submissions: 2,
    modelVerdicts: 4,
    hardRuleVerdicts: 2,
    notSent: { model_off: 1, cost_cap: 1 },
  });
});

function record(student, overrides = {}) {
  return {
    student,
    firstSentAt: 1_000,
    lastSentAt: 1_000,
    acceptedAt: 1_200,
    finalAt: 11_000,
    finalStatus: 'judged',
    verdict: 'AC',
    attempts: 1,
    statuses: [201],
    failureStatus: null,
    submissionIds: [`${student}-id`],
    replayed: 0,
    ...overrides,
  };
}

test('load report: counts, failures by status, latency and drain', () => {
  const records = [
    record('s01'),
    record('s02', {
      firstSentAt: 3_000,
      attempts: 2,
      statuses: [429, 201],
      replayed: 1,
      finalAt: 23_000,
    }),
    record('s03', {
      acceptedAt: null,
      finalAt: null,
      finalStatus: null,
      verdict: null,
      statuses: [503, 503],
      attempts: 2,
      failureStatus: 503,
      submissionIds: [],
    }),
    record('s04', { finalAt: null, finalStatus: null, verdict: null }),
  ];
  const listed = new Map([
    ['s01', ['s01-id']],
    ['s02', ['s02-id']],
    ['s04', ['s04-id', 'extra']],
  ]);
  const report = buildReport({
    records,
    listed,
    model: { available: false, reason: 'test' },
    cost: { available: false, reason: 'test' },
    meta: { label: 't', baseUrl: 'http://x', labId: 'L', labProfile: 'model' },
    startedAt: 0,
    timedOut: true,
  });
  assert.equal(report.accepted, 3);
  assert.equal(report.withFinalResult, 2);
  assert.equal(report.notFinalAtTimeout, 1);
  assert.deepEqual(report.failedByStatus, { 503: 1, timeout: 1 });
  assert.deepEqual(report.responsesByStatus, { 201: 3, 429: 1, 503: 2 });
  assert.equal(report.responses5xx, 2);
  assert.equal(report.retries, 2);
  assert.equal(report.replayedResponses, 1);
  assert.equal(report.duplicates.studentsWithMoreThanOne, 1);
  assert.equal(report.duplicates.serverRowsListed, 4);
  assert.equal(report.sendWindowSeconds, 2);
  // Latencies 10 s and 20 s, measured from the first attempt.
  assert.equal(report.latencySeconds.p50, 10);
  assert.equal(report.latencySeconds.p95, 20);
  // A timeout leaves the drain unknown, even though two results arrived.
  assert.equal(report.queueDrainSeconds.fromFirstSubmit, null);
  assert.equal(report.queueDrainSeconds.fromLastAccepted, null);
  const complete = buildReport({
    records: records.slice(0, 2),
    listed,
    startedAt: 0,
    timedOut: false,
  });
  assert.equal(complete.queueDrainSeconds.fromFirstSubmit, 22);
  assert.equal(complete.queueDrainSeconds.fromLastAccepted, 21.8);
  const text = formatReport(report);
  assert.match(text, /accepted\s+3\/4/);
  assert.match(text, /TIMED OUT/);
  assert.match(text, /model cost\s+unavailable: test/);
});

test('load replay check: a different id or status is not counted as same', () => {
  assert.deepEqual(
    summarizeReplays([
      { status: 201, replayed: true, id: 'a', expected: 'a' },
      { status: 201, replayed: false, id: 'x', expected: 'b' },
      { status: 409, replayed: false, id: null, expected: 'c' },
    ]),
    {
      sent: 3,
      sameSubmission: 1,
      markedReplayed: 1,
      differentSubmission: 1,
      otherStatus: 1,
    },
  );
});

test('load window: 10 seconds is inclusive, missing attempts and 10001 ms fail', () => {
  for (const [last, ok] of [
    [11000, true],
    [11001, false],
    [null, false],
  ]) {
    const report = buildReport({
      records: [record('a'), record('b', { firstSentAt: last })],
      startedAt: 0,
      timedOut: false,
    });
    assert.equal(report.sendWindowOk, ok);
  }
});

// Run the actual CLI in a separate process so neither fetch nor exitCode leaks
// into other tests. All URLs, accounts and responses belong to this fixture.
function fakeApi(scenario) {
  const rows = new Map();
  const keys = new Map();
  const finalMs = 1_800_000_000_123;
  let now = finalMs - 1_000;
  Date.now = () => now;
  let costReads = 0;
  globalThis.fetch = async (url, init) => {
    const { pathname, searchParams } = new URL(url);
    const reply = (data, status = 200, headers) =>
      Response.json(data, { status, headers });
    if (pathname === '/version') return reply({ commit: 'test' });
    if (pathname === '/auth/login') {
      const id = JSON.parse(init.body).username;
      return reply({ accessToken: id, user: { id } });
    }
    if (pathname.endsWith('/events'))
      return new Response('event: snapshot\ndata: {"submissions":[]}\n\n');
    if (pathname.endsWith('/review-items')) return reply({ items: [] });
    if (pathname === '/api/v1/query') {
      costReads++;
      const query = searchParams.get('query');
      const stale =
        scenario === 'always-stale' ||
        (scenario === 'stale' && costReads === 1);
      // Instant results carry the evaluation time even for an old gauge.
      // Apply the query's timestamp filter to the underlying worker samples.
      const evaluatedAt = finalMs / 1000 + 20 * costReads;
      const sampledAt = stale ? finalMs / 1000 - 0.001 : evaluatedAt;
      const cutoff = query.match(/timestamp\([^)]+\) >= ([\d.]+)/)?.[1];
      const usd = stale ? 0.006268 : 0.012536;
      const values = [usd, usd];
      const cost = query.includes('sum(')
        ? values[0] + values[1]
        : Math.max(...values);
      const empty =
        scenario === 'empty' ||
        (scenario === 'cost' && costReads === 1) ||
        (cutoff !== undefined && sampledAt < Number(cutoff));
      return reply({
        data: { result: empty ? [] : [{ value: [evaluatedAt, String(cost)] }] },
      });
    }
    if (pathname !== '/labs/L/submissions')
      throw new Error('unexpected request');
    if (init.method === 'GET')
      return scenario === 'list'
        ? reply({}, 403)
        : reply({ submissions: [...rows.values()] });
    const studentId = init.headers.authorization.slice(7);
    const key = init.headers['idempotency-key'];
    const first = !keys.has(studentId);
    if (!first && keys.get(studentId) !== key) return reply({}, 409);
    keys.set(studentId, key);
    if (first && studentId === 'pa5.load01')
      return reply({}, 429, { 'retry-after': '0' });
    const replay = rows.has(studentId);
    if (replay && scenario === 'replay') return reply({}, 500);
    const submission = {
      studentId,
      id: 'submission-' + studentId,
      status: scenario === 'failed' ? 'failed' : 'judged',
    };
    rows.set(studentId, submission);
    if (rows.size === 80) now = finalMs;
    return reply({ submission }, 201, {
      'idempotent-replayed': String(replay),
    });
  };
}

function runFixture(scenario) {
  const entry = new URL('../../load/run.mjs', import.meta.url).href;
  const child = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      `
    import timers from 'node:timers/promises';
    import { syncBuiltinESMExports } from 'node:module';
    // Skip the 20s wait between Prometheus reads.
    const delay = timers.setTimeout;
    timers.setTimeout = (ms,...args) => delay(ms===20000?0:ms,...args);
    syncBuiltinESMExports();
    (${fakeApi.toString()})(${JSON.stringify(scenario)});
    await import(${JSON.stringify(entry)});
  `,
    ],
    {
      encoding: 'utf8',
      timeout: 15000,
      env: {
        MODEL_OFF: '1',
        LOAD_BASE_URL: 'http://fixture.invalid',
        LOAD_PASSWORD: 'fixture',
        LOAD_LAB_ID: 'L',
        LOAD_POLL_MS: '1000',
        LOAD_SPREAD_MS: '0',
        LOAD_PROMETHEUS_URL: 'http://metrics.invalid',
      },
    },
  );
  assert.ifError(child.error);
  const [text, json] = child.stdout.split('--- JSON ---');
  assert.ok(json, child.stderr);
  const report = JSON.parse(json);
  assert.equal(report.accepted, 80);
  assert.equal(report.retries, 1);
  return { exit: child.status, report, text };
}

test('load CLI: 80 failed submissions are not judge results', () => {
  const { exit, report } = runFixture('failed');
  assert.equal(exit, 1);
  assert.equal(report.withFinalResult, 0);
  assert.equal(report.judged, 0);
  assert.equal(report.failed, 80);
  assert.deepEqual(report.failedByStatus, { failed: 80 });
  assert.equal(report.latencySeconds.p95, null);
});

test('load CLI: replay 500 counts towards all 5xx and fails', () => {
  const { exit, report } = runFixture('replay');
  assert.equal(exit, 1);
  assert.equal(report.responses5xx, 80);
  assert.equal(report.responsesByPhase.replay[500], 80);
  assert.equal(report.responsesByStatus[500], 80);
  assert.equal(report.replayCheck.otherStatus, 80);
});

test('load CLI: TA 403 leaves duplicates unknown and fails', () => {
  const { exit, report, text } = runFixture('list');
  assert.equal(exit, 1);
  assert.equal(report.duplicates.studentsWithMoreThanOne, null);
  assert.equal(report.duplicates.extraSubmissions, null);
  assert.equal(report.responsesByPhase.list[403], 1);
  assert.match(text, /created twice\s+unknown/);
});

test('load cost: filter both gauges after the last result plus one worker refresh', () => {
  const { report } = runFixture('query');
  const primary = 'leetkob_lab_model_spend_usd_USD{lab_id="L"}';
  const fallback = 'leetkob_lab_model_spend_usd{lab_id="L"}';
  assert.equal(
    report.cost.query,
    `max by (lab_id) (${primary} and timestamp(${primary}) >= 1800000015.123) or ` +
      `max by (lab_id) (${fallback} and timestamp(${fallback}) >= 1800000015.123)`,
  );
});

test('load cost: two worker gauges count once', () => {
  const { report } = runFixture('workers');
  assert.equal(report.cost.usd, 0.012536);
});

test('load cost: an empty query is retried before reporting spend', () => {
  const { exit, report } = runFixture('cost');
  assert.equal(exit, 0);
  assert.equal(report.cost.usd, 0.012536);
  assert.equal(report.judged, 80);
  assert.equal(report.responsesByPhase.cost[200], 2);
  assert.equal(report.responsesByPhase.login[200], 81);
  assert.equal(report.responsesByPhase.sse[200], 80);
  assert.equal(report.responsesByPhase.submit[429], 1);
  assert.equal(report.duplicates.serverRowsListed, 80);
  assert.equal(report.replayCheck.sameSubmission, 80);
});

test('load cost: three empty responses leave spend unavailable', () => {
  const { report } = runFixture('empty');
  assert.equal(report.cost.available, false);
  assert.match(report.cost.reason, /no series after 3/);
  assert.equal(report.responsesByPhase.cost[200], 3);
});

test('load cost: retry a pre-completion gauge even at a fresh query time', () => {
  const { exit, report, text } = runFixture('stale');
  assert.equal(exit, 0);
  assert.equal(report.cost.available, true);
  assert.equal(report.cost.usd, 0.012536);
  assert.equal(report.responsesByPhase.cost[200], 2);
  assert.match(text, /model cost\s+0\.012536 USD/);
  assert.doesNotMatch(text, /0\.006268/);
});

test('load cost: three stale samples leave spend unavailable', () => {
  const { report, text } = runFixture('always-stale');
  assert.equal(report.cost.available, false);
  assert.equal(report.cost.usd, undefined);
  assert.equal(report.responsesByPhase.cost[200], 3);
  assert.match(text, /model cost\s+unavailable/);
});
