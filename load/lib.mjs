// PA05-T08: pure helpers for the load test. No network, no clock, no I/O,
// so tests/unit/load-test.test.mjs can cover them directly.

/** Submission statuses after which the worker never changes the row again. */
export const FINAL_STATUSES = new Set(['judged', 'failed']);

export const DEFAULT_COST_METRIC = 'leetkob_lab_model_spend_usd_USD';

// Each replica exposes the same lab total. Match the dashboard's preference
// for the Cloud metric, with the unsuffixed name for other OTLP exporters.
export function costQuery(labId, minSampleMs, metric = DEFAULT_COST_METRIC) {
  const alternate = metric.endsWith('_USD')
    ? metric.slice(0, -4)
    : metric + '_USD';
  return [metric, alternate]
    .map((name) => {
      const gauge = `${name}{lab_id=${JSON.stringify(labId)}}`;
      // An instant query returns its evaluation time. Filter each raw sample
      // before aggregation and keep the gauge value on the left of 'and'.
      return `max by (lab_id) (${gauge} and timestamp(${gauge}) >= ${minSampleMs / 1000})`;
    })
    .join(' or ');
}

export function countStatus(counts, status) {
  const key = status === 0 ? 'network-error' : String(status);
  counts[key] = (counts[key] ?? 0) + 1;
}

/** Unsure causes that mean the model was never asked (no provider request). */
const NOT_SENT_CAUSES = new Set(['model_off', 'cost_cap']);

/**
 * Nearest-rank percentile (p in 0..100) of a list of numbers. Returns null
 * for an empty list so a report never shows a made-up 0.
 */
export function percentile(values, p) {
  if (!Number.isFinite(p) || p < 0 || p > 100)
    throw new RangeError('percentile must be between 0 and 100');
  const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[rank - 1];
}

/**
 * Decides whether one submit attempt is retried. A retry always reuses the
 * same Idempotency-Key, so the server replays the first submission instead of
 * creating a second one. Retried: 429, 502, 503, 504 and network errors
 * (status 0). Everything else is final for that student.
 *
 * @param {{ status: number, attempt: number, retryAfter?: string | null,
 *   maxAttempts?: number, baseDelayMs?: number, maxDelayMs?: number,
 *   random?: number }} input  attempt counts from 1.
 * @returns {{ retry: boolean, delayMs: number }}
 */
export function retryDecision({
  status,
  attempt,
  retryAfter = null,
  maxAttempts = 8,
  baseDelayMs = 500,
  maxDelayMs = 15_000,
  random = 0.5,
}) {
  const retryable =
    status === 0 ||
    status === 429 ||
    status === 502 ||
    status === 503 ||
    status === 504;
  if (!retryable || attempt >= maxAttempts) return { retry: false, delayMs: 0 };
  const seconds = parseRetryAfter(retryAfter);
  const backoff = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
  // Jitter (0.5x–1.5x) spreads 80 clients that were all told to wait.
  const jittered = Math.round(backoff * (0.5 + random));
  const delayMs =
    seconds === null
      ? jittered
      : Math.min(maxDelayMs * 4, seconds * 1000 + Math.round(random * 250));
  return { retry: true, delayMs };
}

/** Retry-After as delta-seconds; HTTP dates and junk count as absent. */
export function parseRetryAfter(value) {
  if (typeof value !== 'string' || !/^\s*\d{1,6}\s*$/.test(value)) return null;
  return Number(value.trim());
}

/**
 * Counts students the server holds more than one submission for in this lab.
 * `listed` is what the API returned after the run (student -> submission ids);
 * `returned` is every submission id a submit response gave each student.
 * A student counts once even with three rows. Both sources are checked: the
 * server list catches rows the client never saw, the responses catch a
 * replay that answered with a different id.
 *
 * @param {Map<string, string[]>} listed
 * @param {Map<string, string[]>} returned
 */
export function countDuplicates(listed, returned = new Map()) {
  const students = new Set([...listed.keys(), ...returned.keys()]);
  const duplicated = [];
  let extraRows = 0;
  for (const student of students) {
    const ids = new Set([
      ...(listed.get(student) ?? []),
      ...(returned.get(student) ?? []),
    ]);
    if (ids.size > 1) {
      duplicated.push(student);
      extraRows += ids.size - 1;
    }
  }
  return { students: duplicated.length, extraRows, duplicated };
}

/**
 * Splits one SSE text buffer into complete events and the unfinished tail.
 * Comment lines (": ping") are dropped; `data` lines are joined with "\n".
 */
export function parseSse(buffer) {
  const normalized = buffer.replace(/\r\n?/g, '\n');
  const blocks = normalized.split('\n\n');
  const rest = blocks.pop() ?? '';
  const events = [];
  for (const block of blocks) {
    let event = 'message';
    const data = [];
    for (const line of block.split('\n')) {
      if (line === '' || line.startsWith(':')) continue;
      const colon = line.indexOf(':');
      const field = colon === -1 ? line : line.slice(0, colon);
      let value = colon === -1 ? '' : line.slice(colon + 1);
      if (value.startsWith(' ')) value = value.slice(1);
      if (field === 'event') event = value;
      else if (field === 'data') data.push(value);
    }
    if (data.length > 0) events.push({ event, data: data.join('\n') });
  }
  return { events, rest };
}

/**
 * Reads the TA review items of the lab and counts the submissions whose
 * constraints were sent to the model. A verdict with source "model" counts
 * unless its unsure cause says the request never left (model_off, cost_cap).
 */
export function modelReach(items) {
  const reached = new Set();
  const notSent = new Map();
  for (const item of items) {
    if (item.source !== 'model') continue;
    if (item.unsureCause && NOT_SENT_CAUSES.has(item.unsureCause)) {
      notSent.set(item.unsureCause, (notSent.get(item.unsureCause) ?? 0) + 1);
      continue;
    }
    reached.add(item.submissionId);
  }
  return {
    submissions: reached.size,
    modelVerdicts: items.filter((i) => i.source === 'model').length,
    hardRuleVerdicts: items.filter((i) => i.source === 'hard_rule').length,
    notSent: Object.fromEntries(notSent),
  };
}

/**
 * Summarizes the replay check: every accepted request sent again with the
 * same Idempotency-Key. `sameSubmission` must equal `sent`.
 */
export function summarizeReplays(replays) {
  return {
    sent: replays.length,
    sameSubmission: replays.filter(
      (r) => r.status === 201 && r.id === r.expected,
    ).length,
    markedReplayed: replays.filter((r) => r.replayed).length,
    differentSubmission: replays.filter(
      (r) => r.status === 201 && r.id !== r.expected,
    ).length,
    otherStatus: replays.filter((r) => r.status !== 201).length,
  };
}

function round(value, digits = 1) {
  if (value === null || value === undefined) return null;
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

/**
 * Builds the JSON report from per-student records. Times are epoch ms from
 * the client clock; durations come out in seconds.
 *
 * Each record: { student, firstSentAt, lastSentAt, acceptedAt, finalAt,
 *   finalStatus, verdict, attempts, statuses?: number[], failureStatus,
 *   submissionIds: string[], replayed: number }
 */
export function buildReport({
  records,
  listed,
  model,
  cost,
  meta,
  startedAt,
  timedOut,
  replays = null,
  responsesByPhase,
  error = null,
}) {
  const sent = records.map((r) => r.firstSentAt).filter(Number.isFinite);
  const firstSent = sent.length ? Math.min(...sent) : null;
  const lastFirstSent = sent.length ? Math.max(...sent) : null;
  const accepted = records.filter((r) => r.acceptedAt !== null);
  const final = accepted.filter((r) => r.finalAt !== null);
  const judged = final.filter((r) => r.finalStatus === 'judged');
  const latencies = judged.map((r) => (r.finalAt - r.firstSentAt) / 1000);
  const phases = responsesByPhase ?? { submit: {} };
  if (!responsesByPhase)
    for (const r of records)
      for (const status of r.statuses ?? []) countStatus(phases.submit, status);
  const statusCounts = {};
  for (const counts of Object.values(phases))
    for (const [key, count] of Object.entries(counts))
      statusCounts[key] = (statusCounts[key] ?? 0) + count;
  const failures = {};
  for (const r of records) {
    if (r.acceptedAt === null)
      countStatus(
        failures,
        r.failureStatus ?? (r.firstSentAt === null ? 'not-sent' : 'unknown'),
      );
    else if (r.finalAt === null)
      countStatus(failures, timedOut ? 'timeout' : 'pending');
    else if (r.finalStatus !== 'judged') countStatus(failures, r.finalStatus);
  }
  const finalStatuses = {};
  const verdicts = {};
  for (const r of final) {
    finalStatuses[r.finalStatus] = (finalStatuses[r.finalStatus] ?? 0) + 1;
    if (r.finalStatus !== 'judged') continue;
    const v = r.verdict ?? 'none';
    verdicts[v] = (verdicts[v] ?? 0) + 1;
  }
  const returned = new Map(records.map((r) => [r.student, r.submissionIds]));
  const duplicates = listed ? countDuplicates(listed, returned) : null;
  const lastFinal =
    !timedOut && final.length && final.length === accepted.length
      ? Math.max(...final.map((r) => r.finalAt))
      : null;
  const lastAccepted = accepted.length
    ? Math.max(...accepted.map((r) => r.acceptedAt))
    : null;
  const fiveXx = Object.entries(statusCounts)
    .filter(([k]) => /^5\d\d$/.test(k))
    .reduce((n, [, c]) => n + c, 0);
  return {
    meta,
    error,
    startedAt: new Date(startedAt).toISOString(),
    students: records.length,
    sendWindowSeconds:
      firstSent === null ? null : round((lastFirstSent - firstSent) / 1000, 3),
    sendWindowOk:
      sent.length === records.length && lastFirstSent - firstSent <= 10_000,
    accepted: accepted.length,
    judged: judged.length,
    withFinalResult: judged.length,
    failed: finalStatuses.failed ?? 0,
    notFinalAtTimeout: accepted.length - final.length,
    timedOut,
    finalStatuses,
    judgeVerdicts: verdicts,
    failedByStatus: failures,
    responsesByStatus: statusCounts,
    responsesByPhase: phases,
    responses5xx: fiveXx,
    retries: records.reduce((n, r) => n + Math.max(0, r.attempts - 1), 0),
    replayedResponses: records.reduce((n, r) => n + r.replayed, 0),
    duplicates: {
      studentsWithMoreThanOne: duplicates?.students ?? null,
      extraSubmissions: duplicates?.extraRows ?? null,
      serverRowsListed: listed
        ? [...listed.values()].reduce((n, ids) => n + ids.length, 0)
        : null,
    },
    latencySeconds: {
      from: 'first submit attempt sent -> judged status seen by the client',
      p50: round(percentile(latencies, 50)),
      p95: round(percentile(latencies, 95)),
      max: round(latencies.length ? Math.max(...latencies) : null),
    },
    queueDrainSeconds: {
      fromFirstSubmit:
        lastFinal === null || firstSent === null
          ? null
          : round((lastFinal - firstSent) / 1000),
      fromLastAccepted:
        lastFinal === null || lastAccepted === null
          ? null
          : round((lastFinal - lastAccepted) / 1000),
    },
    replayCheck: replays === null ? null : summarizeReplays(replays),
    model,
    cost,
  };
}

export function passed(report) {
  return (
    !report.error &&
    !report.timedOut &&
    report.sendWindowOk &&
    report.judged === report.students &&
    report.responses5xx === 0 &&
    report.duplicates.studentsWithMoreThanOne === 0 &&
    (!report.replayCheck ||
      report.replayCheck.sameSubmission === report.accepted)
  );
}

/** Plain-text summary of buildReport output, for humans and RESULT.md. */
export function formatReport(report) {
  const kv = (obj) =>
    Object.keys(obj).length === 0
      ? 'none'
      : Object.entries(obj)
          .map(([k, v]) => `${k}=${v}`)
          .join(', ');
  const s = (v, unit = 's') => (v === null ? 'n/a' : `${v}${unit}`);
  const lines = [
    `LeeTKOB load test — ${report.meta.label}`,
    ...(report.error ? [`run error          ${report.error}`] : []),
    `base URL           ${report.meta.baseUrl}`,
    `server version     ${report.meta.version ?? 'unavailable'}`,
    `lab                ${report.meta.labId} (${report.meta.labProfile})`,
    `started            ${report.startedAt}`,
    `students           ${report.students}, first attempts sent within ${s(report.sendWindowSeconds)}`,
    ...(report.sendWindowOk
      ? []
      : ['WARNING: not all first attempts were sent within 10 seconds']),
    `accepted           ${report.accepted}/${report.students}`,
    `judge result       ${report.judged}/${report.students} judged, ${report.failed} failed, ${report.notFinalAtTimeout} pending${report.timedOut ? ' — TIMED OUT' : ''}`,
    `judge verdicts     ${kv(report.judgeVerdicts)}`,
    `failed (by status) ${kv(report.failedByStatus)}`,
    `responses          ${kv(report.responsesByStatus)}; 5xx=${report.responses5xx}`,
    ...Object.entries(report.responsesByPhase).map(
      ([name, counts]) => `  ${name}: ${kv(counts)}`,
    ),
    `retries            ${report.retries} (replayed responses: ${report.replayedResponses})`,
    `replay same key    ${report.replayCheck === null ? 'skipped' : `${report.replayCheck.sameSubmission}/${report.replayCheck.sent} returned the same submission (${report.replayCheck.markedReplayed} marked Idempotent-Replayed, ${report.replayCheck.differentSubmission} different, ${report.replayCheck.otherStatus} other status)`}`,
    report.duplicates.studentsWithMoreThanOne === null
      ? 'created twice      unknown (chưa xác định)'
      : `created twice      ${report.duplicates.studentsWithMoreThanOne} students (${report.duplicates.extraSubmissions} extra rows; server lists ${report.duplicates.serverRowsListed ?? 'n/a'} rows)`,
    `latency submit->judged  p50=${s(report.latencySeconds.p50)} p95=${s(report.latencySeconds.p95)} max=${s(report.latencySeconds.max)}`,
    report.queueDrainSeconds.fromFirstSubmit === null
      ? 'queue drain        unknown (chưa xác định)'
      : `queue drain        ${s(report.queueDrainSeconds.fromFirstSubmit)} from first submit, ${s(report.queueDrainSeconds.fromLastAccepted)} after last accepted`,
    `reached the model  ${report.model.available ? `${report.model.submissions} submissions (${report.model.modelVerdicts} model verdicts, ${report.model.hardRuleVerdicts} hard-rule verdicts${Object.keys(report.model.notSent).length ? `, not sent: ${kv(report.model.notSent)}` : ''})` : `unavailable: ${report.model.reason}`}`,
    `model cost         ${report.cost.available ? `${report.cost.usd} USD (${report.cost.source})` : `unavailable: ${report.cost.reason}`}`,
  ];
  return lines.join('\n');
}
