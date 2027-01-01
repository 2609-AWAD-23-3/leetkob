import assert from 'node:assert/strict';
import test from 'node:test';
import { createStoreSeed, FIXTURE_DEADLINE } from '../../dist/db/index.js';

// Same mark and appeal rules for the in-memory Store and Postgres
// (PA05-T03, docs/contract/marks-appeals.md).
export const MARK_START = '2026-11-09T10:00:00.000Z'; // before FIXTURE_DEADLINE
export const APPEAL_DEADLINE = '2026-11-16T15:00:00.000Z'; // deadline + 7 × 24 h
const LAB = 'lab-sort';
const AC = {
  verdict: 'AC',
  tests: [
    { testId: 't1', verdict: 'AC' },
    { testId: 't2', verdict: 'AC' },
  ],
};
const WA = {
  verdict: 'WA',
  tests: [
    { testId: 't1', verdict: 'WA' },
    { testId: 't2', verdict: 'AC' },
  ],
};
const CODE = 'int main() {}';
const TA_LINE = [{ line: 1, text: CODE }];

function verdict(submissionId, constraintId, value) {
  return {
    submissionId,
    constraintId,
    verdict: value,
    evidence: value === 'violation' ? [{ line: 1, text: 'int main' }] : [],
    unsureCause: null,
    reason: value === 'violation' ? `model reason ${constraintId}` : null,
    source: 'model',
  };
}

export function defineMarkConformance(label, makeFixture) {
  const setup = async () => {
    let ms = Date.parse(MARK_START);
    let next = 0;
    const fixture = makeFixture({
      seed: createStoreSeed(),
      clock: () => new Date(ms),
      idGenerator: () => `id-${++next}`,
    });
    await fixture.ready;
    const { store } = fixture;
    const time = {
      set: (iso) => {
        ms = Date.parse(iso);
      },
      advance: (delta) => {
        ms += delta;
      },
    };
    const judge = async (studentId, judgeResult, values = {}) => {
      const submission = await store.submit({
        labId: LAB,
        studentId,
        code: CODE,
      });
      const job = await store.claim({
        workerId: 'worker-a',
        leaseMs: 60_000,
        maxAttempts: 3,
      });
      assert.equal(job.submissionId, submission.id);
      assert.equal(
        await store.complete({
          jobId: job.id,
          leaseToken: job.leaseToken,
          judgeResult,
          verdicts: Object.entries(values).map(([constraintId, value]) =>
            verdict(submission.id, constraintId, value),
          ),
        }),
        true,
      );
      return submission;
    };
    // The TA confirms every model answer (c1 with their own line), then publishes.
    const publish = async () => {
      time.set(FIXTURE_DEADLINE);
      for (const item of await store.listReviewQueue(LAB))
        if (item.verdict === 'violation')
          await store.decide({
            itemId: item.id,
            decision: 'violation',
            taId: 'ta-1',
            ...(item.constraintId === 'c1' ? { evidence: TA_LINE } : {}),
          });
      await store.confirmPasses({ labId: LAB, taId: 'ta-1' });
      const result = await store.publishLab({
        labId: LAB,
        publishedBy: 'ta-1',
      });
      assert.equal(result.kind, 'published', JSON.stringify(result));
    };
    // student-1 complies; student-2 violates both constraints (walkthrough step 2).
    const standard = async () => {
      const one = await judge('student-1', AC, { c1: 'pass', c2: 'pass' });
      const two = await judge('student-2', AC, {
        c1: 'violation',
        c2: 'violation',
      });
      return { one, two };
    };
    return { store, time, judge, publish, standard };
  };

  test(`${label}: FAQ-07 invalidates stale workers and handles deleting the last rule`, async () => {
    const { store, time } = await setup();
    const sub = await store.submit({
      labId: LAB,
      studentId: 'student-1',
      code: CODE,
    });
    const claim = () =>
      store.claim({ workerId: 'worker', leaseMs: 60000, maxAttempts: 3 });
    const stale = await claim();
    const { content } = await store.getLabContent(LAB);
    const edit = (revision, constraints) =>
      store.editLabContent(LAB, 'ta-1', {
        revision,
        content: { ...content, constraints },
      });
    const first = { ...content.constraints[0], text: 'Do not call std::sort.' };
    assert.equal((await edit(0, [first])).kind, 'saved');
    assert.equal(
      await store.complete({
        jobId: stale.id,
        leaseToken: stale.leaseToken,
        judgeResult: AC,
        verdicts: [
          verdict(sub.id, 'c1', 'pass'),
          verdict(sub.id, 'c2', 'pass'),
        ],
      }),
      false,
    );
    const current = await claim();
    assert.notEqual(current.id, stale.id);
    assert.equal(
      await store.complete({
        jobId: current.id,
        leaseToken: current.leaseToken,
        judgeResult: AC,
        verdicts: [verdict(sub.id, 'c1', 'violation')],
      }),
      true,
    );
    assert.equal((await edit(1, [])).kind, 'saved');
    assert.equal(await claim(), undefined);
    assert.deepEqual(await store.listVerdicts(sub.id), []);
    time.set(FIXTURE_DEADLINE);
    assert.equal(
      (await store.publishLab({ labId: LAB, publishedBy: 'ta-1' })).kind,
      'published',
    );
    assert.equal((await store.getStudentMark(LAB, 'student-1')).score, 10);
    assert.equal((await edit(2, [])).kind, 'published');
  });
  test(`${label}: FAQ-07 retires one decision, rechecks cents and refunds 9.99 to 10`, async () => {
    const { store, judge, time, publish } = await setup();
    const sub = await judge('student-1', AC, { c1: 'violation', c2: 'pass' });
    const [item] = await store.listReviewQueue(LAB);
    await store.decide({
      itemId: item.id,
      taId: 'ta-1',
      decision: 'violation',
      evidence: TA_LINE,
    });
    const { content } = await store.getLabContent(LAB);
    const [first, second] = content.constraints;
    const after = { ...first, deduction: 0.01 };
    const edit = (constraints) =>
      store.editLabContent(LAB, 'ta-1', {
        revision: 0,
        content: { ...content, constraints },
      });
    assert.equal(
      (await edit([{ ...first, deduction: 4 }, second])).kind,
      'constraint-locked',
    );
    assert.equal((await edit([after, second])).kind, 'saved');
    assert.equal((await store.listDecisionLog(item.id)).length, 1);
    assert.deepEqual(
      (await store.getLabContent(LAB)).history[0].constraintChanges,
      [{ before: first, after }],
    );
    assert.deepEqual(
      (await store.listVerdicts(sub.id)).map((v) => v.constraintId),
      ['c2'],
    );
    time.set(FIXTURE_DEADLINE);
    assert.equal(
      (await store.publishLab({ labId: LAB, publishedBy: 'ta-1' })).kind,
      'pending_reviews',
    );
    const job = await store.claim({
      workerId: 'recheck',
      leaseMs: 60000,
      maxAttempts: 3,
    });
    assert.equal(job.submissionId, sub.id);
    assert.equal(
      await store.complete({
        jobId: job.id,
        leaseToken: job.leaseToken,
        judgeResult: AC,
        verdicts: [verdict(sub.id, 'c1', 'violation')],
      }),
      true,
    );
    const fresh = (await store.listReviewQueue(LAB)).find(
      (i) => i.constraintId === 'c1',
    );
    assert.notEqual(fresh.id, item.id);
    assert.equal(fresh.taDecision, null);
    await publish();
    assert.equal((await store.getStudentMark(LAB, 'student-1')).score, 9.99);
    const { appeal } = await store.createAppeal({
      submissionId: sub.id,
      constraintId: 'c1',
      explanation: 'Review',
    });
    await store.decideAppeal({
      appealId: appeal.id,
      taId: 'ta-1',
      decision: 'accepted',
      reason: 'Verified',
    });
    assert.equal((await store.getSubmissionMark(sub.id)).score, 10);
  });
  test(`${label}: FAQ-07 rechecks only counted AC submissions and every unfinished one`, async () => {
    const { store, judge } = await setup();
    const values = { c1: 'pass', c2: 'pass' };
    const old = await judge('student-1', AC, values);
    const counted = await judge('student-1', AC, values);
    const submit = () =>
      store.submit({ labId: LAB, studentId: 'student-2', code: CODE });
    const claim = () =>
      store.claim({ workerId: 'worker', leaseMs: 60_000, maxAttempts: 3 });
    // Superseded while judging: the student still needs its judge result.
    const judging = await submit();
    assert.equal((await claim()).submissionId, judging.id);
    const queued = await submit();
    const { content } = await store.getLabContent(LAB);
    const [first, second] = content.constraints;
    const edited = await store.editLabContent(LAB, 'ta-1', {
      revision: 0,
      content: {
        ...content,
        constraints: [{ ...first, deduction: 0.01 }, second],
      },
    });
    assert.equal(edited.kind, 'saved');
    const claimed = [];
    for (let job = await claim(); job; job = await claim())
      claimed.push(job.submissionId);
    assert.deepEqual(
      claimed.sort(),
      [counted.id, judging.id, queued.id].sort(),
    );
    assert.equal((await store.getSubmission(old.id)).status, 'judged');
    // The retired proposal of the superseded attempt is still removed.
    for (const { id } of [old, counted])
      assert.deepEqual(
        (await store.listVerdicts(id)).map((v) => v.constraintId),
        ['c2'],
      );
  });
  test(`${label}: removing a constraint resumes its failed AC recheck`, async () => {
    const { store, judge } = await setup();
    const { id } = await judge('student-1', AC, { c1: 'pass', c2: 'pass' });
    const claim = () =>
      store.claim({ workerId: 'worker', leaseMs: 60_000, maxAttempts: 1 });
    const fail = (job) =>
      store.fail({
        jobId: job.id,
        leaseToken: job.leaseToken,
        error: 'unavailable',
        maxAttempts: 1,
      });
    const edit = async (change) => {
      const { content, revision } = await store.getLabContent(LAB);
      return (
        await store.editLabContent(LAB, 'ta-1', {
          revision,
          content: { ...content, constraints: change(content.constraints) },
        })
      ).kind;
    };
    assert.equal(
      await edit(([first, second]) => [{ ...first, deduction: 1 }, second]),
      'saved',
    );
    await fail(await claim());
    // A first attempt without a result still waits for the TA.
    const first = await store.submit({
      labId: LAB,
      studentId: 'student-2',
      code: CODE,
    });
    await fail(await claim());
    assert.equal(await edit(([, second]) => [second]), 'saved');
    assert.equal((await store.getSubmission(first.id)).status, 'failed');
    const job = await claim();
    assert.equal(job?.submissionId, id);
    assert.equal(
      await store.complete({
        jobId: job.id,
        leaseToken: job.leaseToken,
        judgeResult: AC,
        verdicts: [],
      }),
      true,
    );
    assert.equal((await store.getSubmission(id)).status, 'judged');
    // Nothing failed and nothing changed for it: a removal needs no recheck.
    assert.equal(await edit(() => []), 'saved');
    assert.equal(await claim(), undefined);
  });
  test(`${label}: an edit keeps the intake trace of unfinished work`, async () => {
    const { store } = await setup();
    const submit = (studentId, traceContext) =>
      store.submit({ labId: LAB, studentId, code: CODE, traceContext });
    const claim = () =>
      store.claim({ workerId: 'worker', leaseMs: 60_000, maxAttempts: 3 });
    const traces = new Map();
    for (const [index, student] of ['student-1', 'student-2'].entries()) {
      const trace = `00-${String(index + 1).repeat(32)}-${'a'.repeat(16)}-01`;
      traces.set((await submit(student, trace)).id, trace);
    }
    await claim(); // one is judging, the other still queued
    const { content } = await store.getLabContent(LAB);
    const [first, second] = content.constraints;
    const edited = await store.editLabContent(LAB, 'ta-1', {
      revision: 0,
      content: {
        ...content,
        constraints: [{ ...first, deduction: 0.01 }, second],
      },
    });
    assert.equal(edited.kind, 'saved');
    for (let n = 0; n < 2; n++) {
      const job = await claim();
      assert.equal(job.traceContext, traces.get(job.submissionId));
    }
  });
  test(`${label}: the public reason follows the lines the TA chose`, async () => {
    const { store, time } = await setup();
    const code = 'int one;\nint two;';
    const { id } = await store.submit({
      labId: LAB,
      studentId: 'student-1',
      code,
    });
    const job = await store.claim({
      workerId: 'worker',
      leaseMs: 60_000,
      maxAttempts: 3,
    });
    const reason = 'Dòng 1 dùng thuật toán thư viện.';
    await store.complete({
      jobId: job.id,
      leaseToken: job.leaseToken,
      judgeResult: AC,
      verdicts: ['c1', 'c2'].map((constraintId) => ({
        ...verdict(id, constraintId, 'violation'),
        evidence: [{ line: 1, text: 'int one;' }],
        reason,
      })),
    });
    time.set(FIXTURE_DEADLINE);
    for (const item of await store.listReviewQueue(LAB))
      await store.decide({
        itemId: item.id,
        taId: 'ta-1',
        decision: 'violation',
        evidence:
          item.constraintId === 'c1'
            ? [{ line: 2, text: 'int two;' }]
            : [{ line: 1, text: 'int one;' }],
      });
    assert.equal(
      (await store.publishLab({ labId: LAB, publishedBy: 'ta-1' })).kind,
      'published',
    );
    const marks = () =>
      Promise.all([
        store.getSubmissionMark(id),
        store.getStudentMark(LAB, 'student-1'),
      ]);
    for (const { deductions } of await marks()) {
      const [changed, kept] = deductions;
      assert.deepEqual(
        changed.evidence.map((e) => e.line),
        [2],
      );
      assert.match(changed.reason, /^TA xác nhận .*ở dòng 2\.$/);
      assert.ok(changed.reason.includes(changed.constraintText));
      assert.equal(kept.reason, reason);
    }
    const { appeal } = await store.createAppeal({
      submissionId: id,
      constraintId: 'c1',
      explanation: 'Review',
    });
    await store.decideAppeal({
      appealId: appeal.id,
      taId: 'ta-1',
      decision: 'accepted',
      reason: 'Dòng 2 hợp lệ.',
    });
    for (const { deductions } of await marks()) {
      assert.equal(deductions[0].status, 'removed');
      assert.equal(deductions[0].reason, 'Khoản trừ đã được gỡ sau khiếu nại.');
      assert.equal(deductions[0].appeal.decisionReason, 'Dòng 2 hợp lệ.');
    }
  });
  test(`${label}: queue age starts when work re-enters the queue, not at the old submission time`, async () => {
    const { store, time, judge } = await setup();
    const age = async () => (await store.getQueueMetrics()).oldestJobAgeSeconds;
    const edit = async (revision, deduction) => {
      const { content } = await store.getLabContent(LAB);
      const [first, second] = content.constraints;
      const edited = await store.editLabContent(LAB, 'ta-1', {
        revision,
        content: { ...content, constraints: [{ ...first, deduction }, second] },
      });
      assert.equal(edited.kind, 'saved');
    };
    const claim = (maxAttempts = 3) =>
      store.claim({ workerId: 'worker', leaseMs: 60_000, maxAttempts });
    const failAll = async () => {
      for (let job = await claim(); job; job = await claim())
        assert.ok(
          await store.fail({
            jobId: job.id,
            leaseToken: job.leaseToken,
            error: 'sandbox down',
            maxAttempts: 1,
          }),
        );
    };

    // An edit an hour later rechecks the judged attempt: a new wait.
    await judge('student-1', AC, { c1: 'pass', c2: 'pass' });
    time.advance(3600_000);
    await edit(0, 1);
    assert.equal(await age(), 0);
    time.advance(30_000);
    assert.equal(await age(), 30);
    // Editing again does not hide how long that recheck has waited.
    await edit(1, 0.5);
    assert.equal(await age(), 30);
    await claim();
    await edit(2, 0.25);
    assert.equal(await age(), 30);
    await failAll();

    // A first attempt still waiting keeps its submission time through an edit.
    const waiting = await store.submit({
      labId: LAB,
      studentId: 'student-2',
      code: CODE,
    });
    time.advance(200_000);
    await edit(3, 0.2);
    assert.equal(await age(), 200);
    await failAll();

    // A TA recovers it an hour later.
    time.advance(3600_000);
    assert.equal(await store.requeue(waiting.id, null, 'ta-1'), true);
    assert.equal(await age(), 0);
    time.advance(45_000);
    assert.equal(await age(), 45);
  });

  test(`${label}: before Publish appeals and adjustments are refused`, async () => {
    const { store, standard } = await setup();
    const { two } = await standard();
    const place = await store.getSubmissionPlace(two.id);
    assert.deepEqual(place, {
      submissionId: two.id,
      labId: LAB,
      classId: 'class-1',
      studentId: 'student-2',
      published: false,
      counted: true,
    });
    assert.deepEqual(
      await store.createAppeal({
        submissionId: two.id,
        constraintId: 'c1',
        explanation: 'I wrote my own sort.',
      }),
      { kind: 'not-published' },
    );
    assert.deepEqual(
      await store.adjustMark({
        submissionId: two.id,
        taId: 'ta-1',
        score: 5,
        reason: 'Fix',
      }),
      { kind: 'not-published' },
    );
    assert.equal((await store.listLabMarks(LAB))[1].score, null);
    assert.equal(await store.getSubmissionPlace('missing'), undefined);
  });

  test(`${label}: the mark sheet orders names the way people read them`, async () => {
    const seed = createStoreSeed();
    const names = ['Student 10', 'Đặng An', 'Student 2', 'Em Bình', 'Dũng'];
    names.forEach((displayName, index) => {
      const id = `ordered-${index}`;
      seed.users.push({
        id,
        username: id,
        displayName,
        role: 'student',
        passwordHash: 'test-hash',
      });
      seed.memberships.push({
        userId: id,
        classId: 'class-1',
        role: 'student',
      });
    });
    const { store, ready } = makeFixture({
      seed,
      clock: () => new Date(MARK_START),
    });
    await ready;
    assert.deepEqual(
      (await store.listLabMarks(LAB)).map(({ displayName }) => displayName),
      [
        'Dũng',
        'Đặng An',
        'Em Bình',
        'Student 2',
        'Student 10',
        'Student One',
        'Student Two',
      ],
    );
  });

  test(`${label}: class lab summaries keep the latest attempt scoped to the student`, async () => {
    const { store, time, judge } = await setup();
    const first = await judge('student-1', AC, { c1: 'pass', c2: 'pass' });
    time.advance(1000);
    const later = await store.submit({
      labId: LAB,
      studentId: 'student-2',
      code: CODE,
    });

    const [firstLab] = await store.listLabSummariesForClass(
      'class-1',
      'student-1',
    );
    const [secondLab] = await store.listLabSummariesForClass(
      'class-1',
      'student-2',
    );
    assert.deepEqual(firstLab.mine, {
      submitted: true,
      lastStatus: 'judged',
      lastVerdict: 'AC',
      counted: { submissionId: first.id, final: false },
      published: false,
      score: null,
      pendingAppeals: 0,
    });
    assert.deepEqual(secondLab.mine, {
      submitted: true,
      lastStatus: 'queued',
      lastVerdict: null,
      counted: { submissionId: later.id, final: false },
      published: false,
      score: null,
      pendingAppeals: 0,
    });
  });

  test(`${label}: class lab summaries match the counted attempt and published mark through appeals and adjustments`, async () => {
    const { store, standard, time, publish } = await setup();
    const { two } = await standard();
    const summary = async () =>
      (await store.listLabSummariesForClass('class-1', 'student-2'))[0];
    assert.deepEqual((await summary()).mine, {
      submitted: true,
      lastStatus: 'judged',
      lastVerdict: 'AC',
      counted: { submissionId: two.id, final: false },
      score: null,
      published: false,
      pendingAppeals: 0,
    });
    // A persisted late attempt can be the latest attempt without being counted.
    time.set(FIXTURE_DEADLINE);
    await store.submit({ labId: LAB, studentId: 'student-2', code: CODE });
    await publish();
    const published = await summary();
    assert.equal(published.publishedAt, FIXTURE_DEADLINE);
    assert.deepEqual(published.mine, {
      submitted: true,
      lastStatus: 'queued',
      lastVerdict: null,
      counted: { submissionId: two.id, final: true },
      score: 3,
      published: true,
      pendingAppeals: 0,
    });
    const { appeal } = await store.createAppeal({
      submissionId: two.id,
      constraintId: 'c2',
      explanation: 'Review this deduction.',
    });
    assert.equal((await summary()).mine.pendingAppeals, 1);
    await store.decideAppeal({
      appealId: appeal.id,
      taId: 'ta-1',
      decision: 'accepted',
      reason: 'Verified.',
    });
    assert.equal((await summary()).mine.score, 7);
    assert.equal((await summary()).mine.pendingAppeals, 0);
    await store.adjustMark({
      submissionId: two.id,
      taId: 'ta-1',
      score: 6.75,
      reason: 'Manual correction.',
    });
    assert.equal((await summary()).mine.score, 6.75);
    assert.equal(
      'mine' in (await store.listLabSummariesForClass('class-1'))[0],
      false,
    );
  });

  test(`${label}: published marks: base 10 for AC, TA-confirmed deductions, TA evidence first`, async () => {
    const { store, standard, publish } = await setup();
    const { one, two } = await standard();
    await publish();
    assert.deepEqual(await store.getStudentMark(LAB, 'student-1'), {
      submissionId: one.id,
      judgeVerdict: 'AC',
      baseScore: 10,
      computedScore: 10,
      score: 10,
      deductions: [],
      history: [],
    });
    const mark = await store.getStudentMark(LAB, 'student-2');
    assert.deepEqual(mark, {
      submissionId: two.id,
      judgeVerdict: 'AC',
      baseScore: 10,
      computedScore: 3,
      score: 3,
      deductions: [
        {
          constraintId: 'c1',
          constraintText: 'Do not use `std::sort`.',
          deduction: 3,
          evidence: TA_LINE,
          reason: 'model reason c1',
          status: 'active',
          appeal: null,
        },
        {
          constraintId: 'c2',
          constraintText: 'Implement merge sort yourself.',
          deduction: 4,
          evidence: [{ line: 1, text: 'int main' }],
          reason: 'model reason c2',
          status: 'active',
          appeal: null,
        },
      ],
      history: [],
    });
    assert.deepEqual(await store.getSubmissionMark(two.id), mark);
    assert.equal(await store.getSubmissionMark('missing'), undefined);
    assert.deepEqual(await store.listLabMarks(LAB), [
      {
        studentId: 'student-1',
        displayName: 'Student One',
        username: 'student1',
        studentNumber: null,
        submissionId: one.id,
        score: 10,
        deductionCount: 0,
        deductionTotal: 0,
        pendingAppealCount: 0,
        acceptedAppealCount: 0,
        rejectedAppealCount: 0,
      },
      {
        studentId: 'student-2',
        displayName: 'Student Two',
        username: 'student2',
        studentNumber: null,
        submissionId: two.id,
        score: 3,
        deductionCount: 2,
        deductionTotal: 7,
        pendingAppealCount: 0,
        acceptedAppealCount: 0,
        rejectedAppealCount: 0,
      },
    ]);
    assert.equal(await store.listLabMarks('missing'), undefined);
    assert.equal(await store.getStudentMark('missing', 'student-1'), undefined);
  });

  test(`${label}: a non-AC counted submission scores 0 with no deductions; no submission scores 0`, async () => {
    const { store, judge, publish } = await setup();
    const wrong = await judge('student-1', WA);
    await publish();
    assert.deepEqual(await store.getStudentMark(LAB, 'student-1'), {
      submissionId: wrong.id,
      judgeVerdict: 'WA',
      baseScore: 0,
      computedScore: 0,
      score: 0,
      deductions: [],
      history: [],
    });
    assert.deepEqual(await store.getStudentMark(LAB, 'student-2'), {
      submissionId: null,
      judgeVerdict: null,
      baseScore: 0,
      computedScore: 0,
      score: 0,
      deductions: [],
      history: [],
    });
    assert.deepEqual(
      (await store.listLabMarks(LAB)).map((row) => [
        row.submissionId,
        row.score,
      ]),
      [
        [wrong.id, 0],
        [null, 0],
      ],
    );
  });

  test(`${label}: appeal checks: not counted, unknown deduction, second appeal, window closes at exactly 7 × 24 h`, async () => {
    const { store, time, judge, standard, publish } = await setup();
    const { one, two } = await standard();
    time.advance(1000);
    const latest = await judge('student-2', AC, {
      c1: 'violation',
      c2: 'violation',
    });
    await publish();
    const appeal = (constraintId, submissionId = latest.id) =>
      store.createAppeal({
        submissionId,
        constraintId,
        explanation: 'I wrote my own sort.',
      });
    assert.deepEqual(await appeal('c1', two.id), { kind: 'not-counted' });
    assert.deepEqual(await appeal('c1', 'missing'), { kind: 'not-found' });
    assert.deepEqual(await appeal('c9'), { kind: 'deduction-not-found' });
    assert.deepEqual(await appeal('c1', one.id), {
      kind: 'deduction-not-found',
    });
    time.set('2026-11-16T14:59:59.999Z');
    const created = await appeal('c1');
    assert.equal(created.kind, 'created');
    assert.deepEqual(created.appeal, {
      id: created.appeal.id,
      submissionId: latest.id,
      labId: LAB,
      constraintId: 'c1',
      explanation: 'I wrote my own sort.',
      status: 'pending',
      createdAt: '2026-11-16T14:59:59.999Z',
      decidedBy: null,
      decidedAt: null,
      decisionReason: null,
    });
    assert.deepEqual(await appeal('c1'), {
      kind: 'already-exists',
      appealId: created.appeal.id,
    });
    time.set(APPEAL_DEADLINE);
    assert.deepEqual(await appeal('c2'), {
      kind: 'window-closed',
      appealDeadline: APPEAL_DEADLINE,
    });
    const mark = await store.getStudentMark(LAB, 'student-2');
    assert.deepEqual(mark.deductions[0].appeal, created.appeal);
    assert.equal(mark.score, 3);
    assert.equal((await store.listLabMarks(LAB))[1].pendingAppealCount, 1);
    await assert.rejects(
      store.createAppeal({
        submissionId: latest.id,
        constraintId: 'c2',
        explanation: '   ',
      }),
      TypeError,
    );
  });

  test(`${label}: an appeal is timed when it arrives, not when it gets the lock`, async () => {
    const { store, time, standard, publish } = await setup();
    const { two } = await standard();
    await publish();
    time.set('2026-11-16T14:59:59.999Z');
    const pending = store.createAppeal({
      submissionId: two.id,
      constraintId: 'c1',
      explanation: 'Sent just before the deadline.',
    });
    // The clock passes the deadline while the call waits (readiness, lock).
    time.set(APPEAL_DEADLINE);
    const result = await pending;
    assert.equal(result.kind, 'created', JSON.stringify(result));
    assert.equal(result.appeal.createdAt, '2026-11-16T14:59:59.999Z');
  });

  test(`${label}: concurrent appeals on one deduction create exactly one`, async () => {
    const { store, standard, publish } = await setup();
    const { two } = await standard();
    await publish();
    const input = {
      submissionId: two.id,
      constraintId: 'c2',
      explanation: 'I implemented merge sort.',
    };
    // Open the pool's connections first, then send eight at once, so the
    // attempts really overlap on Postgres instead of waiting to connect.
    await Promise.all(
      Array.from({ length: 4 }, () => store.listLabAppeals(LAB)),
    );
    const results = await Promise.all(
      Array.from({ length: 8 }, () => store.createAppeal(input)),
    );
    const created = results.filter(({ kind }) => kind === 'created');
    assert.equal(created.length, 1);
    for (const result of results.filter(({ kind }) => kind !== 'created'))
      assert.deepEqual(result, {
        kind: 'already-exists',
        appealId: created[0].appeal.id,
      });
    assert.equal((await store.listLabAppeals(LAB)).length, 1);
  });

  test(`${label}: concurrent decisions on one appeal: exactly one wins, the rest are already-decided`, async () => {
    const { store, standard, publish } = await setup();
    const { two } = await standard();
    await publish();
    const { appeal } = await store.createAppeal({
      submissionId: two.id,
      constraintId: 'c2',
      explanation: 'I implemented merge sort.',
    });
    // Open the pool's connections first so the decisions really overlap.
    await Promise.all(
      Array.from({ length: 4 }, () => store.listLabAppeals(LAB)),
    );
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        store.decideAppeal({
          appealId: appeal.id,
          taId: 'ta-1',
          decision: i % 2 === 0 ? 'accepted' : 'rejected',
          reason: `Decision ${i}.`,
        }),
      ),
    );
    const decided = results.filter(({ kind }) => kind === 'decided');
    assert.equal(decided.length, 1, JSON.stringify(results));
    const winner = decided[0].appeal;
    for (const result of results.filter(({ kind }) => kind !== 'decided'))
      assert.deepEqual(result, {
        kind: 'already-decided',
        status: winner.status,
      });
    // The stored appeal, the mark and its history all follow the winner.
    assert.deepEqual((await store.getAppeal(appeal.id)).appeal, winner);
    const mark = await store.getStudentMark(LAB, 'student-2');
    const accepted = winner.status === 'accepted';
    assert.equal(mark.score, accepted ? 7 : 3);
    assert.equal(mark.history.length, accepted ? 1 : 0);
    assert.deepEqual(mark, decided[0].mark);
  });

  test(`${label}: reject keeps the mark, stores who, when and why, and cannot be reopened`, async () => {
    const { store, time, standard, publish } = await setup();
    const { two } = await standard();
    await publish();
    const { appeal } = await store.createAppeal({
      submissionId: two.id,
      constraintId: 'c1',
      explanation: 'I wrote my own sort.',
    });
    time.advance(60_000);
    const decided = await store.decideAppeal({
      appealId: appeal.id,
      taId: 'ta-1',
      decision: 'rejected',
      reason: 'Line 1 calls std::sort.',
    });
    assert.equal(decided.kind, 'decided');
    assert.deepEqual(decided.appeal, {
      ...appeal,
      status: 'rejected',
      decidedBy: { id: 'ta-1', displayName: 'TA One' },
      decidedAt: '2026-11-09T15:01:00.000Z',
      decisionReason: 'Line 1 calls std::sort.',
    });
    assert.equal(decided.mark.score, 3);
    assert.deepEqual(decided.mark.history, []);
    assert.equal(decided.mark.deductions[0].status, 'active');
    assert.deepEqual(decided.mark.deductions[0].appeal, decided.appeal);
    assert.deepEqual(
      await store.decideAppeal({
        appealId: appeal.id,
        taId: 'ta-1',
        decision: 'accepted',
        reason: 'Changed my mind.',
      }),
      { kind: 'already-decided', status: 'rejected' },
    );
    assert.deepEqual(
      await store.createAppeal({
        submissionId: two.id,
        constraintId: 'c1',
        explanation: 'Please look again.',
      }),
      { kind: 'already-exists', appealId: appeal.id },
    );
    assert.deepEqual(await store.getAppeal(appeal.id), {
      appeal: decided.appeal,
      classId: 'class-1',
      studentId: 'student-2',
    });
    assert.equal(await store.getAppeal('missing'), undefined);
    assert.deepEqual(
      await store.decideAppeal({
        appealId: 'missing',
        taId: 'ta-1',
        decision: 'rejected',
        reason: 'x',
      }),
      { kind: 'not-found' },
    );
    await assert.rejects(
      store.decideAppeal({
        appealId: appeal.id,
        taId: 'ta-1',
        decision: 'rejected',
        reason: '',
      }),
      TypeError,
    );
  });

  test(`${label}: accept removes the deduction and changes the published mark at once`, async () => {
    const { store, time, standard, publish } = await setup();
    const { two } = await standard();
    await publish();
    const { appeal } = await store.createAppeal({
      submissionId: two.id,
      constraintId: 'c2',
      explanation: 'I implemented merge sort.',
    });
    time.advance(60_000);
    const decided = await store.decideAppeal({
      appealId: appeal.id,
      taId: 'ta-1',
      decision: 'accepted',
      reason: 'Merge sort is implemented by hand.',
    });
    assert.equal(decided.appeal.status, 'accepted');
    assert.equal(decided.mark.computedScore, 7);
    assert.equal(decided.mark.score, 7);
    assert.equal(decided.mark.deductions[1].status, 'removed');
    assert.deepEqual(decided.mark.history, [
      {
        kind: 'appeal-accepted',
        scoreBefore: 3,
        scoreAfter: 7,
        reason: 'Merge sort is implemented by hand.',
        by: { id: 'ta-1', displayName: 'TA One' },
        at: '2026-11-09T15:01:00.000Z',
        appealId: appeal.id,
      },
    ]);
    assert.deepEqual(
      await store.getStudentMark(LAB, 'student-2'),
      decided.mark,
    );
    const row = (await store.listLabMarks(LAB))[1];
    assert.equal(row.score, 7);
    assert.equal(row.deductionCount, 1);
    assert.equal(row.deductionTotal, 3);
    assert.equal(row.pendingAppealCount, 0);
    assert.equal(row.acceptedAppealCount, 1);
  });

  test(`${label}: an adjustment needs Publish and the counted submission, keeps the old mark, and a later accept wins`, async () => {
    const { store, time, judge, standard, publish } = await setup();
    const { two } = await standard();
    time.advance(1000);
    const latest = await judge('student-2', AC, {
      c1: 'violation',
      c2: 'violation',
    });
    await publish();
    assert.deepEqual(
      await store.adjustMark({
        submissionId: two.id,
        taId: 'ta-1',
        score: 5,
        reason: 'Old attempt',
      }),
      { kind: 'not-counted' },
    );
    assert.deepEqual(
      await store.adjustMark({
        submissionId: 'missing',
        taId: 'ta-1',
        score: 5,
        reason: 'x',
      }),
      { kind: 'not-found' },
    );
    for (const score of [-0.01, 10.01, 5.001, Number.NaN])
      await assert.rejects(
        store.adjustMark({
          submissionId: latest.id,
          taId: 'ta-1',
          score,
          reason: 'x',
        }),
        TypeError,
      );
    const { appeal } = await store.createAppeal({
      submissionId: latest.id,
      constraintId: 'c2',
      explanation: 'I implemented merge sort.',
    });
    time.advance(60_000);
    const adjusted = await store.adjustMark({
      submissionId: latest.id,
      taId: 'ta-1',
      score: 5.25,
      reason: 'Partial credit for c1.',
    });
    assert.equal(adjusted.kind, 'adjusted');
    assert.equal(adjusted.mark.score, 5.25);
    assert.equal(adjusted.mark.computedScore, 3);
    const row = (await store.listLabMarks(LAB))[1];
    assert.equal(row.score, 5.25);
    assert.equal(row.deductionTotal, 7);
    assert.deepEqual(adjusted.mark.history, [
      {
        kind: 'adjustment',
        scoreBefore: 3,
        scoreAfter: 5.25,
        reason: 'Partial credit for c1.',
        by: { id: 'ta-1', displayName: 'TA One' },
        at: '2026-11-09T15:01:00.000Z',
        appealId: null,
      },
    ]);
    assert.equal(
      (await store.getAppeal(appeal.id)).appeal.status,
      'pending',
      'pending appeals stay pending',
    );
    time.advance(60_000);
    const decided = await store.decideAppeal({
      appealId: appeal.id,
      taId: 'ta-1',
      decision: 'accepted',
      reason: 'Merge sort is implemented by hand.',
    });
    assert.equal(decided.mark.score, 7);
    assert.deepEqual(
      decided.mark.history.map((e) => [e.kind, e.scoreBefore, e.scoreAfter]),
      [
        ['adjustment', 3, 5.25],
        ['appeal-accepted', 5.25, 7],
      ],
    );
  });

  test(`${label}: lab appeals are listed oldest first and filtered by status`, async () => {
    const { store, time, standard, publish } = await setup();
    const { two } = await standard();
    await publish();
    const first = await store.createAppeal({
      submissionId: two.id,
      constraintId: 'c2',
      explanation: 'Second constraint first.',
    });
    time.advance(1000);
    const second = await store.createAppeal({
      submissionId: two.id,
      constraintId: 'c1',
      explanation: 'Then the first.',
    });
    await store.decideAppeal({
      appealId: first.appeal.id,
      taId: 'ta-1',
      decision: 'rejected',
      reason: 'No.',
    });
    assert.deepEqual(
      (await store.listLabAppeals(LAB)).map(({ id }) => id),
      [first.appeal.id, second.appeal.id],
    );
    assert.deepEqual(
      (await store.listLabAppeals(LAB, 'pending')).map(({ id }) => id),
      [second.appeal.id],
    );
    assert.deepEqual(
      (await store.listLabAppeals(LAB, 'rejected')).map(({ id }) => id),
      [first.appeal.id],
    );
    assert.deepEqual(await store.listLabAppeals('missing'), []);
  });

  test(`${label}: deciding an appeal and adjusting a mark emit a mark event for that student`, async () => {
    const { store, time, standard, publish } = await setup();
    const { two } = await standard();
    await publish();
    const notices = [];
    let listening;
    const ready = new Promise((resolve) => {
      listening = resolve;
    });
    const stop = store.subscribe((signal) => {
      if (signal.type === 'snapshot') listening();
      if (signal.type === 'mark') notices.push(signal);
    });
    try {
      // Postgres reports snapshot once LISTEN runs; the in-memory Store never does.
      await Promise.race([ready, new Promise((r) => setTimeout(r, 1000))]);
      const { appeal } = await store.createAppeal({
        submissionId: two.id,
        constraintId: 'c1',
        explanation: 'I wrote my own sort.',
      });
      time.advance(1000);
      await store.decideAppeal({
        appealId: appeal.id,
        taId: 'ta-1',
        decision: 'rejected',
        reason: 'No.',
      });
      await store.adjustMark({
        submissionId: two.id,
        taId: 'ta-1',
        score: 4,
        reason: 'Partial credit.',
      });
      const expected = {
        type: 'mark',
        labId: LAB,
        studentId: 'student-2',
        submissionId: two.id,
      };
      for (let i = 0; i < 100 && notices.length < 2; i++)
        await new Promise((resolve) => setTimeout(resolve, 20));
      assert.deepEqual(notices, [expected, expected]);
    } finally {
      stop();
    }
  });
}
