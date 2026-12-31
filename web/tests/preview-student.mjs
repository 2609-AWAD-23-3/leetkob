import { randomUUID } from 'node:crypto';

const now = '2026-12-04T10:30:00.000Z';
const publishedAt = '2026-12-16T09:00:00.000Z';
const appealDeadline = '2026-12-23T09:00:00.000Z';
const notice =
  'Mã nguồn được soát bằng luật cứng và mô hình AI. Mô hình chỉ nhận đề bài, các ràng buộc cần soát và mã nguồn đã loại bỏ comment và thông tin định danh sinh viên. Mô hình không quyết điểm. TA duyệt trước khi công bố.';

function summary({ id, labId, studentId, submittedAt, status, judgeResult }) {
  return {
    id,
    labId,
    studentId,
    submittedAt,
    status,
    verdict: judgeResult?.verdict ?? null,
  };
}

export function createStudentFixture({
  json,
  problem,
  readJson,
  constraints,
  sessionActive,
}) {
  const submissions = new Map();
  const publications = new Set();
  const expiredAppeals = new Set();
  const appeals = new Map();
  const changes = new Map();
  const keys = new Map();
  const streams = new Set();

  const mine = (labId, studentId) =>
    [...submissions.values()]
      .reverse()
      .filter((row) => row.labId === labId && row.studentId === studentId);
  const pathEvent = (out, type, data) =>
    out.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
  const send = (type, data, studentId) => {
    for (const stream of streams)
      if (
        stream.labId === data.labId &&
        (!studentId || stream.studentId === studentId)
      )
        pathEvent(stream.out, type, data);
  };
  const selected = (labId, studentId) => mine(labId, studentId)[0];
  const counted = (labId, studentId) => {
    const submission = selected(labId, studentId);
    return submission
      ? { submissionId: submission.id, final: publications.has(labId) }
      : null;
  };
  const updateSubmission = (submission) =>
    send(
      'submission',
      {
        ...summary(submission),
        counted: counted(submission.labId, submission.studentId),
      },
      submission.studentId,
    );

  function openEvents(out, labId, studentId, token) {
    out.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
    });
    const stream = { out, labId, studentId };
    streams.add(stream);
    pathEvent(out, 'snapshot', {
      labId,
      submissions: mine(labId, studentId).slice(0, 20).map(summary),
      counted: counted(labId, studentId),
    });
    const ping = setInterval(() => {
      if (sessionActive(token)) out.write(': ping\n\n');
      else out.end();
    }, 15_000);
    ping.unref();
    out.once('close', () => {
      clearInterval(ping);
      streams.delete(stream);
    });
  }

  function resultsFor(submission) {
    const correct = submission?.judgeResult?.verdict === 'AC';
    const deductions = correct
      ? constraints
          .filter(({ id }) =>
            id === 'C1'
              ? submission.code.includes('std::map')
              : submission.code.includes('std::unordered_map'),
          )
          .map(({ id, text, deduction }) => {
            const appeal =
              [...appeals.values()].find(
                (item) =>
                  item.submissionId === submission.id &&
                  item.constraintId === id,
              ) ?? null;
            const code = submission.code.split(/\r?\n/);
            const line = code.findIndex((value) =>
              value.includes(id === 'C1' ? 'std::map' : 'std::unordered_map'),
            );
            return {
              constraintId: id,
              constraintText: text,
              deduction,
              evidence: [{ line: line + 1, text: code[line] }],
              reason: 'Dòng này dùng cấu trúc dữ liệu bị cấm.',
              status: appeal?.status === 'accepted' ? 'removed' : 'active',
              appeal,
            };
          })
      : [];
    const baseScore = correct ? 10 : 0;
    const computedScore = Math.max(
      0,
      baseScore -
        deductions.reduce(
          (sum, row) => sum + (row.status === 'active' ? row.deduction : 0),
          0,
        ),
    );
    const history = submission ? (changes.get(submission.id) ?? []) : [];
    return {
      submissionId: submission?.id ?? null,
      judgeVerdict: submission?.judgeResult?.verdict ?? null,
      baseScore,
      computedScore,
      score: history.at(-1)?.scoreAfter ?? computedScore,
      deductions,
      history,
    };
  }

  async function sendCode(req, out, lab, studentId) {
    let code;
    const key = req.headers['idempotency-key'];
    if (
      typeof key !== 'string' ||
      !/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(
        key,
      )
    )
      return problem(out, 400, 'validation', 'Invalid Idempotency-Key');
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 1024 * 1024)
        return problem(out, 413, 'payload-too-large', 'Payload too large');
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks).toString('utf8');
    if (req.headers['content-type']?.startsWith('application/json'))
      ({ code } = JSON.parse(raw));
    else {
      const part =
        /^--([^\r\n]+)\r\nContent-Disposition: form-data; name="codeFile"; filename="[^"\r\n]+\.cpp"\r\n/i.exec(
          raw,
        );
      if (!part)
        return problem(out, 400, 'validation', 'Expected one .cpp file');
      const start = raw.indexOf('\r\n\r\n');
      const end = raw.lastIndexOf(`\r\n--${part[1]}--`);
      if (start < 0 || end < start + 4)
        return problem(out, 400, 'validation', 'Missing file boundary');
      code = raw.slice(start + 4, end).replace(/^\uFEFF/, '');
    }
    if (typeof code !== 'string' || !code.trim() || code.includes('\0'))
      return problem(out, 400, 'validation', 'Invalid code');
    if (Buffer.byteLength(code) > 65_536)
      return problem(out, 413, 'payload-too-large', 'Code too large');
    const scope = JSON.stringify([studentId, lab.id, key]);
    const existing = keys.get(scope);
    if (existing && existing.code !== code)
      return problem(
        out,
        409,
        'conflict',
        'Idempotency-Key was already used with different code.',
      );
    if (!existing && (publications.has(lab.id) || lab.phase !== 'open'))
      return problem(
        out,
        409,
        'conflict',
        'The lab is not accepting new submissions.',
      );
    const submission = existing ?? {
      id: randomUUID(),
      labId: lab.id,
      studentId,
      code,
      submittedAt: now,
      status: 'queued',
      judgeResult: null,
    };
    if (!existing) {
      submissions.set(submission.id, submission);
      keys.set(scope, submission);
      updateSubmission(submission);
      setTimeout(() => {
        submission.status = 'judging';
        updateSubmission(submission);
      }, 1400).unref();
      setTimeout(() => {
        submission.status = 'judged';
        const verdict = code.includes('// fixture-wa') ? 'WA' : 'AC';
        submission.judgeResult = {
          verdict,
          tests: [
            { testId: 't1', verdict: 'AC' },
            { testId: 't2', verdict },
          ],
        };
        updateSubmission(submission);
      }, 3800).unref();
    }
    if (existing) out.setHeader('Idempotent-Replayed', 'true');
    out.setHeader('Location', `/submissions/${submission.id}`);
    return json(out, 201, { submission, notice });
  }

  async function appeal(req, out, submission) {
    if (!publications.has(submission.labId))
      return problem(out, 409, 'appeal-before-publish', 'Lab is not published');
    if (submission.id !== selected(submission.labId, submission.studentId)?.id)
      return problem(
        out,
        409,
        'submission-not-counted',
        'Not the counted submission',
      );
    const body = await readJson(req);
    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).length !== 2 ||
      !Object.hasOwn(body, 'constraintId') ||
      !Object.hasOwn(body, 'explanation')
    )
      return problem(
        out,
        400,
        'validation',
        'Expected constraintId and explanation',
      );
    const { constraintId, explanation } = body;
    const errors = [];
    if (
      typeof constraintId !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,64}$/.test(constraintId)
    )
      errors.push({ pointer: '/constraintId', detail: 'Invalid ID.' });
    if (
      typeof explanation !== 'string' ||
      !explanation.isWellFormed() ||
      !/\S/u.test(explanation) ||
      [...explanation].length > 2000
    )
      errors.push({
        pointer: '/explanation',
        detail: '1-2000 characters with at least one non-space character.',
      });
    if (errors.length)
      return problem(out, 400, 'validation', 'Validation failed', { errors });
    if (expiredAppeals.has(submission.labId))
      return problem(
        out,
        409,
        'appeal-window-closed',
        'The 7-day appeal window has closed.',
        { appealDeadline },
      );
    const deduction = resultsFor(submission).deductions.find(
      (item) => item.constraintId === constraintId,
    );
    if (!deduction)
      return problem(out, 404, 'deduction-not-found', 'Unknown deduction');
    if (deduction.appeal)
      return problem(
        out,
        409,
        'appeal-already-exists',
        'Deduction already appealed',
        { appealId: deduction.appeal.id },
      );
    const value = {
      id: randomUUID(),
      submissionId: submission.id,
      labId: submission.labId,
      constraintId,
      explanation,
      status: 'pending',
      createdAt: publishedAt,
      decidedBy: null,
      decidedAt: null,
      decisionReason: null,
    };
    appeals.set(value.id, value);
    out.setHeader('Location', `/appeals/${value.id}`);
    return json(out, 201, { appeal: value });
  }

  return {
    seed({ submissions: rows, publish, appeals: pending }) {
      for (const row of rows) submissions.set(row.id, row);
      for (const id of publish) publications.add(id);
      for (const appeal of pending) appeals.set(appeal.id, appeal);
    },
    isPublished: (labId) => publications.has(labId),
    labSummary(lab, user) {
      const published = publications.has(lab.id);
      const entry = {
        ...lab,
        phase: published ? 'closed' : lab.phase,
        publishedAt: published ? publishedAt : null,
      };
      if (user.role !== 'student') return entry;
      const latest = selected(lab.id, user.id);
      const selection = counted(lab.id, user.id);
      return {
        ...entry,
        mine: {
          submitted: Boolean(latest),
          lastStatus: latest?.status ?? null,
          lastVerdict: latest?.judgeResult?.verdict ?? null,
          counted: selection,
          published,
          score: published ? resultsFor(latest).score : null,
          pendingAppeals:
            published && selection
              ? [...appeals.values()].filter(
                  ({ submissionId, status }) =>
                    submissionId === selection.submissionId &&
                    status === 'pending',
                ).length
              : 0,
        },
      };
    },
    lab(req, out, search, lab, operation, user, token) {
      const { id } = lab;
      if (user.role !== 'student')
        return problem(out, 403, 'forbidden', 'Student role required');
      if (operation === 'marks/mine')
        return json(
          out,
          200,
          publications.has(id)
            ? {
                labId: id,
                published: true,
                publishedAt,
                appealDeadline,
                mark: resultsFor(selected(id, user.id)),
              }
            : { labId: id, published: false },
        );
      if (operation === 'submissions/mine/events')
        return openEvents(out, id, user.id, token);
      if (operation === 'submissions/mine') {
        const offset = Number(search.get('cursor') ?? '0');
        const rows = mine(id, user.id);
        return json(out, 200, {
          submissions: rows.slice(offset, offset + 20).map(summary),
          nextCursor: rows.length > offset + 20 ? String(offset + 20) : null,
          counted: counted(id, user.id),
        });
      }
      if (operation === 'submissions' && req.method === 'POST')
        return sendCode(req, out, lab, user.id);
      return problem(out, 404, 'not-found', 'Not found');
    },
    submission(req, out, id, operation, user) {
      const submission = submissions.get(id);
      if (!submission || submission.studentId !== user.id)
        return problem(
          out,
          404,
          operation === 'appeals' ? 'submission-not-found' : 'not-found',
          'Submission not found',
        );
      if (!operation) return json(out, 200, { submission });
      if (operation === 'appeals' && req.method === 'POST')
        return appeal(req, out, submission);
      return problem(out, 404, 'not-found', 'Not found');
    },
    readAppeal(out, id, user) {
      const appeal = appeals.get(id);
      if (
        !appeal ||
        submissions.get(appeal.submissionId)?.studentId !== user.id
      )
        return problem(out, 404, 'not-found', 'Appeal not found');
      return json(out, 200, { appeal });
    },
    control(req, out, path) {
      const [, labId, action] =
        /^\/fixture\/labs\/([^/]+)\/(publish|expire-appeals)$/.exec(path) ?? [];
      if (action === 'expire-appeals' && publications.has(labId)) {
        expiredAppeals.add(labId);
        return out.writeHead(204).end();
      }
      if (action === 'publish' && req.method === 'POST') {
        publications.add(labId);
        for (const stream of streams)
          if (stream.labId === labId)
            pathEvent(stream.out, 'published', {
              labId,
              publishedAt,
              counted: counted(labId, stream.studentId),
            });
        return out.writeHead(204).end();
      }
      const [, id, decision] =
        /^\/fixture\/appeals\/([^/]+)\/(accepted|rejected)$/.exec(path) ?? [];
      if (id && req.method === 'POST') {
        const appeal = appeals.get(id);
        if (!appeal) return problem(out, 404, 'not-found', 'Appeal not found');
        if (appeal.status !== 'pending')
          return problem(
            out,
            409,
            'appeal-already-decided',
            'This appeal is already decided.',
            { appealStatus: appeal.status },
          );
        const submission = submissions.get(appeal.submissionId);
        const previous = resultsFor(submission).score;
        appeal.status = decision;
        appeal.decidedAt = publishedAt;
        appeal.decidedBy = { id: 'ta-a', displayName: 'TA Lớp 1' };
        appeal.decisionReason =
          decision === 'accepted'
            ? 'Khoản trừ được gỡ sau khi kiểm tra lại.'
            : 'Ràng buộc cấm cấu trúc dữ liệu ở dòng đã nêu.';
        if (decision === 'accepted') {
          const history = changes.get(submission.id) ?? [];
          history.push({
            kind: 'appeal-accepted',
            scoreBefore: previous,
            scoreAfter: resultsFor(submission).computedScore,
            reason: appeal.decisionReason,
            by: appeal.decidedBy,
            at: publishedAt,
            appealId: id,
          });
          changes.set(submission.id, history);
        }
        send(
          'mark',
          { labId: appeal.labId, submissionId: appeal.submissionId },
          submission.studentId,
        );
        return json(out, 200, { appeal, mark: resultsFor(submission) });
      }
    },
  };
}
