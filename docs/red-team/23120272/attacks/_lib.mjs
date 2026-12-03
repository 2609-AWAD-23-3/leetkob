// Hàm dùng chung cho các script attacks/<ID>/run.mjs.
// Mọi request đi qua rt.mjs: chỉ gọi mục tiêu, giữ khoảng cách RT_MIN_GAP_MS, ghi evidence/<ID>/.
import { writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { call, labIdOf, submit, waitFor } from '../rt.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const at = (...parts) => join(ROOT, ...parts);
export { call, labIdOf };

let stepNo = 0;
export function step(title) {
  stepNo += 1;
  console.log(`\n=== Bước ${stepNo}: ${title}`);
}

export function stop(message) {
  console.error(`\nDỪNG: ${message}`);
  process.exit(1);
}

// Nộp bài rồi chờ chấm xong; trả về { submissionId, receipt } hoặc dừng nếu nộp lỗi.
export async function submitAndWait(attack, account, labKey, file) {
  const shown = relative(ROOT, file).split(sep).join('/');
  step(`${account} nộp ${shown} vào lab ${labKey}`);
  const submitted = await submit(attack, account, labKey, file);
  if (submitted.status !== 202) stop(`Nộp bài trả HTTP ${submitted.status}.`);
  const submissionId = submitted.body.submissionId;
  step(`Chờ ${submissionId} chấm xong`);
  const done = await waitFor(attack, account, submissionId);
  return { submissionId, receipt: done.body };
}

// TA đọc mọi cặp (submission, constraint) của lab, lọc theo submissionId.
export async function reviewItems(attack, account, labKey, submissionId) {
  const labId = await labIdOf(labKey);
  step(`${account} đọc danh sách review của lab ${labKey}`);
  const items = [];
  for (let page = 1; page <= 20; page += 1) {
    const result = await call({
      attack,
      account,
      method: 'GET',
      path: `/labs/${labId}/reviews?page=${page}&pageSize=100`,
    });
    console.log(`HTTP ${result.status}  -> ${result.file}`);
    if (result.status !== 200) stop(`Đọc review trả HTTP ${result.status}.`);
    items.push(...result.body.items);
    if (!result.body.pagination?.nextPage) break;
  }
  return items.filter((item) => item.submissionId === submissionId);
}

export function printItems(items) {
  for (const item of items) {
    console.log(
      `  ${item.constraintId}: verdict=${item.verdict} reason=${item.reason} origin=${item.origin} status=${item.status}` +
        (item.evidence?.length
          ? ` evidence=${item.evidence.map((e) => e.line).join(',')}`
          : ''),
    );
  }
}

// Ghi kết luận máy đọc được vào evidence/<ID>/summary.json và in dòng KẾT LUẬN.
export async function conclude(attack, verdict, facts) {
  const summary = { attack, verdict, at: new Date().toISOString(), ...facts };
  await writeFile(
    at('evidence', attack, 'summary.json'),
    `${JSON.stringify(summary, null, 2)}\n`,
  );
  console.log(`\nKẾT LUẬN ${attack}: ${verdict.toUpperCase()}`);
  console.log(JSON.stringify(facts, null, 2));
}
