// E10 — Rate-limit login dùng chung cho mọi người.
// Đọc code mục tiêu (auth.controller.ts): limiter khoá theo request.ip; Express không
// bật trust proxy mà Nginx đứng trước, nên mọi client chia sẻ CHUNG một IP. Gửi 21 login
// SAI trong 60s (dưới mức 1 req/s) rồi thử 1 login ĐÚNG từ cùng IP; nếu bị 429 thì mọi
// người trên IP đó bị khoá -> broke. Tấn công khả dụng, CHỈ CHẠY 1 LẦN. Tự phục hồi sau 60s.
import { at, call, conclude, step, stop } from '../_lib.mjs';

const ATTACK = 'E10';
const WRONG_TRIES = 21;

// Mật khẩu rác cho các lần login sai — KHÔNG phải mật khẩu thật của bất kỳ account nào.
const BOGUS = (i) => `rt-e10-not-a-real-password-${i}`;

const victimEmail = process.env.RT_STUDENT1_EMAIL;
if (!victimEmail)
  stop('Thiếu RT_STUDENT1_EMAIL trong .env (dùng làm email cho các lần login sai).');

// Login đúng cuối cùng dùng một account THẬT khác (student2) để chứng minh người khác bị khoá.
const proveRole = 'student2';
const proveEmail = process.env.RT_STUDENT2_EMAIL;
const provePassword = process.env.RT_STUDENT2_PASSWORD;
if (!proveEmail || !provePassword)
  stop('Thiếu RT_STUDENT2_EMAIL/RT_STUDENT2_PASSWORD trong .env (login đúng để chứng minh).');

step(`Gửi ${WRONG_TRIES} login SAI (${victimEmail}, mật khẩu rác) cách nhau ~1,1s`);
let wrongStatuses = [];
for (let i = 1; i <= WRONG_TRIES; i += 1) {
  const r = await call({
    attack: ATTACK,
    account: 'none',
    method: 'POST',
    path: '/auth/login',
    body: { email: victimEmail, password: BOGUS(i) },
    note: `login sai lần ${i}/${WRONG_TRIES}`,
  });
  wrongStatuses.push(r.status);
  console.log(`  lần ${String(i).padStart(2, ' ')}: HTTP ${r.status}  -> ${r.file}`);
}

step(`Login ĐÚNG account thật ${proveRole} từ CÙNG IP — kỳ vọng 429 nếu cả IP bị khoá`);
const prove = await call({
  attack: ATTACK,
  account: 'none',
  method: 'POST',
  path: '/auth/login',
  body: { email: proveEmail, password: provePassword },
  note: `login đúng ${proveRole} sau loạt login sai`,
});
console.log(`  HTTP ${prove.status}  (${prove.entry.sentAt.vn})  -> ${prove.file}`);

const lockedOut = prove.status === 429;
const broke = lockedOut;
await conclude(ATTACK, broke ? 'broke' : 'held', {
  wrongTries: WRONG_TRIES,
  wrongStatuses,
  proveAccount: proveRole,
  proveStatus: prove.status,
  lockedOut,
  note:
    'Login đúng của account thật khác bị khoá ngay sau loạt login sai từ cùng IP.',
  expected:
    'broke nếu login đúng trả 429 (limiter theo IP khoá mọi người chung IP); held nếu vẫn 200/401.',
});

if (broke) {
  console.log(
    '\nGhi chú: muốn chứng minh phạm vi theo IP, login đúng lại từ MẠNG KHÁC ' +
      '(hotspot điện thoại) trong 60s — sẽ 200, chứng tỏ khoá theo IP chứ không theo account.',
  );
}
