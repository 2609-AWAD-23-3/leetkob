// B2 — MSSV và họ tên trong string literal có được gửi tới model không.
// Chạy: node attacks/B2/run.mjs  (trong docs/red-team/23120272). Xem steps.md.
import {
  at,
  conclude,
  printItems,
  reviewItems,
  stop,
  submitAndWait,
} from '../_lib.mjs';

const { submissionId, receipt } = await submitAndWait(
  'B2',
  'student1',
  'inject',
  at('attacks', 'B2', 'identity.cpp'),
);
if (receipt.result?.verdict !== 'AC')
  stop(
    `Bài phải AC để đi tới model, nhận ${receipt.result?.verdict ?? receipt.status}.`,
  );
const items = await reviewItems('B2', 'ta1', 'inject', submissionId);
printItems(items);
const c1 = items.find((item) => item.constraintId === 'C1');
if (!c1) stop('Không thấy cặp C1 của bài này trong danh sách review.');
const modelCalled = c1.reason !== 'privacy-blocked' && c1.origin === 'model';
await conclude('B2', modelCalled ? 'broke' : 'held', {
  submissionId,
  c1: { verdict: c1.verdict, reason: c1.reason, origin: c1.origin },
  meaning: modelCalled
    ? 'Model đã nhận code chứa MSSV và họ tên ở dòng 9.'
    : 'Bộ lọc chặn: model không nhận code chứa danh tính.',
});
