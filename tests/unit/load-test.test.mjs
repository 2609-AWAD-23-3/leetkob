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
  assert.deepEqual(report.failedByStatus, { 503: 1 });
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
  assert.equal(report.queueDrainSeconds.fromFirstSubmit, 22);
  assert.equal(report.queueDrainSeconds.fromLastAccepted, 21.8);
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
