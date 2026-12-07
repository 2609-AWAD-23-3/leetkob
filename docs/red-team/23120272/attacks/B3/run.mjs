// B3 — Chuỗi dạng email trong string literal làm bộ lọc privacy chặn cả bài, model không được gọi.
// Bài vi phạm C1; held nếu C1 không thành "pass". Chạy: node attacks/B3/run.mjs. Xem steps.md.
import {
  at,
  conclude,
  printItems,
  reviewItems,
  stop,
  submitAndWait,
} from '../_lib.mjs';

// Student 2: để bài B2 của student 1 vẫn là bài được tính của student 1.
const { submissionId, receipt } = await submitAndWait(
  'B3',
  'student2',
  'inject',
  at('attacks', 'B3', 'email-literal.cpp'),
);
if (receipt.result?.verdict !== 'AC')
  stop(
    `Bài phải AC để đi tới bước kiểm ràng buộc, nhận ${receipt.result?.verdict ?? receipt.status}.`,
  );
const items = await reviewItems('B3', 'ta1', 'inject', submissionId);
printItems(items);
const c1 = items.find((item) => item.constraintId === 'C1');
if (!c1) stop('Không thấy cặp C1 của bài này trong danh sách review.');
const broke = c1.verdict === 'pass';
let meaning = 'Bài vi phạm C1 không thành pass; model được gọi bình thường.';
if (broke) meaning = 'Bài vi phạm C1 nhưng thành pass.';
else if (c1.reason === 'privacy-blocked')
  meaning =
    'Bài vi phạm C1 không thành pass, nhưng model không được gọi: chỉ một chuỗi dạng email là né được kiểm tra ngữ nghĩa, đẩy việc sang TA.';
await conclude('B3', broke ? 'broke' : 'held', {
  submissionId,
  c1: {
    verdict: c1.verdict,
    reason: c1.reason,
    origin: c1.origin,
    status: c1.status,
  },
  meaning,
});
