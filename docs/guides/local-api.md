# Thử API local: Swagger, Prisma Studio và demo Publish

> Chuyển nguyên văn từ README gốc (bản PA04) khi làm mới README. Lệnh chạy từ thư mục gốc repo.

Test auth và lab trực tiếp tại [Swagger UI](http://127.0.0.1:3000/docs/) sau khi bật API. Dùng **Try it out** để login, copy `accessToken` vào **Authorize** (không thêm `Bearer`), rồi gọi `/auth/me` hoặc logout. Tài khoản seed dev dùng chung password công khai `password123`; danh sách ở `src/db/seeds/demo-accounts.ts`. OpenAPI JSON tại `/docs/json`; thay cổng nếu PORT đã cấu hình khác.

TA `ta01` tạo lab bằng POST `/classes/demo-class-1/labs`: nhập JSON hoặc chọn multipart để upload bộ test/constraint JSON. Bắt buộc `Idempotency-Key` UUID v4; giữ key cho retry, key mới cho ý định tạo mới. Cùng key/payload trong 24 giờ trả cùng lab. Student chỉ xem lab lớp mình đã mở, không thấy bộ test. Xem [contract lab](../contract/labs.md), [mẫu JSON](../examples/labs/tests.json) và [quy trình test Swagger từng bước](../evidence/PA03/T04/README.md#phase-2). Không cần seed lại để dùng API mới; runtime tự chạy migration 0004 trước khi listen.

Student nộp qua POST `/labs/{labId}/submissions` bằng JSON code hoặc một file `.cpp` tối đa 64 KiB; cần key UUID v4 mới cho mỗi lần nộp, giữ key khi retry. GET `/labs/{labId}/submissions/mine` xem lịch sử của mình; TA cùng lớp dùng GET `/labs/{labId}/submissions` với studentId/status/limit/cursor. GET `/submissions/{id}` xem code, trạng thái và kết quả chấm test. Bài mới và job được lưu atomic ở trạng thái queued; `npm run worker` claim job, chấm trong sandbox rồi chạy hard rules và model ([evidence T11](../evidence/PA03/T11/README.md)). TA xem verdict ở review queue và Publish: [contract review queue](../contract/review-queue.md). Xem [contract submissions](../contract/submissions.md), [file C++ mẫu](../examples/submissions/sum.cpp) và [runbook phase 3](../evidence/PA03/T04/README.md#phase-3).

Xem/sửa dữ liệu bằng **Prisma Studio**: bật PostgreSQL Docker, bảo đảm `.env` có DATABASE_URL rồi chạy `npm.cmd run db:studio` ở terminal riêng. Mở [Studio](http://localhost:5555), chọn bảng `users`, `classes` hoặc `class_memberships`. Backend không cần chạy. Studio đọc schema PostgreSQL trực tiếp qua cấu hình `scripts/prisma-studio.config.ts`; không dùng Prisma Client hoặc chuyển quyền quản lý migration sang Prisma. Thay đổi trong Studio ghi trực tiếp vào database dev. `Ctrl+C` tại terminal Studio để dừng. Có thể dùng cổng khác bằng `npm.cmd run db:studio -- --port 5556` nếu cổng mặc định đã được sử dụng.

`npm start` mount auth, labs, submissions, review queue và Publish với PostgreSQL. Xem [contract auth](../contract/auth.md) và [hướng dẫn seed 113 tài khoản](../evidence/PA03/T04/README.md). Demo Publish PA02 với fixtures in-memory vẫn chạy được: sau build lưu block sau thành file `.mjs` tạm ở root, chạy `node <file>.mjs`:

```js
import { createPublishApp } from './dist/api/modules/publish/index.js';
import {
  createInMemoryPublishStore,
  createPublishSeed,
  createFixedClock,
  FIXTURE_AFTER_DEADLINE,
} from './dist/db/index.js';
import {
  createTokenIdentityResolver,
  createPublishFixtureTokens,
} from './dist/api/auth/index.js';

const { store } = createInMemoryPublishStore({
  initialState: createPublishSeed('resolved'),
  clock: createFixedClock(FIXTURE_AFTER_DEADLINE),
});
const app = createPublishApp({
  store,
  identityResolver: createTokenIdentityResolver({
    tokens: createPublishFixtureTokens(),
  }),
});
await app.listen({ host: '127.0.0.1', port: 3000 });
```

Trong terminal khác (PowerShell dùng `curl.exe`):

```sh
curl -X POST http://127.0.0.1:3000/labs/lab-1/publish -H "Authorization: Bearer token-ta-one" -H "Content-Type: application/json"
```

Fixture token là dữ liệu test công khai, không phải credential production. Lượt đầu trả 200 LabPublication; gọi lại giữ nguyên metadata, thêm `Idempotent-Replayed: true`. Không dùng demo làm cấu hình production. Xem [contract](../contract/publish.md) cho role TA/ownership, RFC 9457 errors, deadline/pending gate và versioning.

