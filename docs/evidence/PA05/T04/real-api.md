# T04 — Sinh viên trên API đã tích hợp T02 và T03

Kiểm ngày 08/12/2026 trên `feat/pa05-t04-real-api`, base `09ca6b4`. Web chạy qua Vite ở cổng 4310, proxy vào Fastify ở cổng 4311 với `createApp` và in-memory Store của repo. Harness dùng đồng hồ cố định, tài khoản seed và kết quả chấm được đưa vào qua job queue thật. Không chạy trình biên dịch, sandbox hay model trong lần kiểm này. Các màn sinh viên thao tác trong trình duyệt Orca. TA review, Publish và duyệt khiếu nại qua API thật. Network và log Fastify chỉ lấy method, path, status, slug và các trường lỗi cần đối chiếu.

## Kết quả walkthrough

| Thao tác | Request và phản hồi đã thấy | Kiểm trên web |
| --- | --- | --- |
| Đăng nhập | `POST /auth/login` 200, `GET /auth/me` 200 | Vào trang Lớp học khi chưa có lớp. Phiên được giữ ở các lần reload sau đó. |
| Mã mời sai, rồi mã đúng | `POST /classes/join` 404 `invite-code-invalid`, sau đó 201 với `{ class: { id, name, createdAt } }` | Hiện slug, sau đó chuyển tới Class 1. Reload vẫn vào lớp đã tham gia. |
| Chọn lab | `GET /classes/class-1/labs` 200, `GET /labs/lab-sort` 200, `GET /labs/lab-sort/marks/mine` 200 với `published: false` | Hiện đề, ràng buộc và trạng thái Chưa công bố. Reload vẫn ở lab. |
| Nộp và xem kết quả | `POST /labs/lab-sort/submissions` 201, `GET /labs/lab-sort/submissions/mine` 200, `GET /labs/lab-sort/submissions/mine/events` 200, `GET /submissions/{id}` 200 | `queued` → `judging` → `AC` qua SSE. Hộp chi tiết hiện `t1` và `t2` đều AC. Reload ở trạng thái queued và sau khi chấm đều giữ bài. |
| TA review và Publish | `GET /labs/lab-sort/review-queue` 200, hai `POST /review-items/{id}/decision` 200, `POST /labs/lab-sort/publish` 200, `GET /labs/lab-sort/marks/mine` 200 | Điểm tự cập nhật thành 3/10. Hai khoản trừ −3 và −4 vẫn thấy sau reload. |
| Gửi khiếu nại | `POST /submissions/{id}/appeals` 201 | c1 hiện Chờ quyết định và giữ trạng thái sau reload. |
| Gửi trùng từ tab mở trước | `POST /submissions/{id}/appeals` 409 `appeal-already-exists`, `appealId` trỏ đến khiếu nại đã tạo | Hộp thoại hiện lỗi tiếng Việt và slug. |
| TA chấp nhận | `POST /appeals/{id}/decision` 200, `GET /labs/lab-sort/marks/mine` 200 | c1 thành Đã chấp nhận và Đã gỡ khoản trừ. Điểm lên 6/10, lịch sử có 3 → 6. Reload giữ kết quả. |
| Gửi c2 tại hạn chót | Sau khi tăng đồng hồ, phiên cũ nhận 401 và đăng nhập lại 200. `POST /submissions/{id}/appeals` trả 409 `appeal-window-closed` với `appealDeadline: 2026-11-16T15:00:00.000Z`. | Hộp thoại hiện slug và hạn `16/11/2026 22:00:00 GMT+7`. Reload vẫn giữ quyết định c1 và điểm đã công bố. |

Test tích hợp [student-web-api.test.mjs](../../../../tests/integration/student-web-api.test.mjs) gọi trực tiếp `request` của web qua HTTP loopback tới Fastify. Test cũng xác minh vào lại lớp, A1 `409 appeal-before-publish`, A2 `404 submission-not-found`, kết quả nullable trước khi duyệt, và quyết định lại trả `409 appeal-already-decided` với `appealStatus: accepted`. Test dùng trình xử lý route và xác thực thật, không thay endpoint bằng mock.

## Đối chiếu contract

| Phần | Phát hiện và xử lý |
| --- | --- |
| Web, T02 | Join đã gửi `{ inviteCode }` và chấp nhận cả 201 lẫn 200. Kiểu `ClassName` chỉ mô tả ID và tên; thêm `StudentClass` để mô tả cả `createdAt` của DTO student. `invite-code-invalid` 404 giữ nguyên slug và thông báo tiếng Việt. |
| Web, T03 | `MyMark`, `Mark`, khoản trừ và `Appeal` khớp các trường, trạng thái và nullable của server. Parser đã đọc `appealDeadline` nhưng bỏ `appealId` và `appealStatus`; bổ sung hai extension. Form trước đó trim lời giải thích; giờ kiểm 1–2000 code point hợp lệ có ít nhất một ký tự khác khoảng trắng và gửi nguyên văn như contract. |
| Web, submissions và SSE | Chi tiết, danh sách, `counted`, trạng thái chấm và refresh dấu mốc `published`/`mark` khớp luồng dùng thực tế. Không đổi DTO hoặc route. |
| Preview fixture | Bổ sung `createdAt`, mã mời đúng bộ ký tự, lỗi validation và giới hạn thử mã. Bổ sung `appealId`, `appealStatus`, `appealDeadline`, điều khiển thử hết hạn và kiểm lại replay khi lab đóng. |
| Server, điểm của lab nháp | Một sinh viên cùng lớp nhận 404 `not-found` từ `GET /labs/{draftId}` và `/submissions/mine`, nhưng `GET /labs/{draftId}/marks/mine` trả `200 { labId, published: false }`. `visibleLab` ở [marks/index.ts:137](../../../../src/api/modules/marks/index.ts#L137) chỉ kiểm tra membership. [Contract marks](../../../contract/marks-appeals.md#2-conventions) yêu cầu 404 khi caller không được xem lab. Báo chủ API xử lý. Web chỉ gọi marks khi đã tải được lab. |

## Kiểm tra

| Lệnh | Kết quả |
| --- | --- |
| Root `npm run lint`, `npm run type-check` | exit 0 |
| Root `npm test` | exit 0, 726 đạt, 4 skip |
| Root `npm run format-check` | exit 1 do 6 file trong `prototype/` ngoài Git |
| Root `npm run format-check -- '!prototype/**'` | exit 0 |
| Web `npm run lint`, `npm run typecheck` | exit 0 |
| Web `npm test` | exit 0, 59/59 |
| Web `npm run build -- --outDir node_modules/.cache/leetkob-t04-real-api-build` | exit 0, chunk đầu 479,87 kB |
| `node docs/design/pa05-t13/contrast-check.mjs` | exit 0, `fail=0` |
| `git diff --check` | exit 0 |

Kiểm nhanh riêng fixture HTTP đạt các nhánh join 400/404/201/200, appeal 409/201/409, quyết định 200/409 và hết hạn 409. Test mới có thể chạy riêng sau `npm run build` với `node --import tsx --test tests/integration/student-web-api.test.mjs`.
