# AI-LOG — PA05-T04

## 2026-12-04 · Issue #68 · SSE và màn hình sinh viên

- **Tool:** OpenAI Codex CLI, model `gpt-6.2-sol`, reasoning effort `xhigh` theo cấu hình session.
- **Nguồn:** nhánh `feat/pa05-t04-student-realtime`, base `efb2d9eb886e8c4c3d22e9a5d86a9b46d487cd4e`. Tham chiếu contract và ADR 0002 ở `origin/docs/pa05-t01-contracts` (`ba74ab21f114174f4bd0560089a914f5a2dbf68e`).
- **Human review:** lead duyệt kế hoạch qua Orca trước khi sửa. Vỹ thực hiện task, Phúc review độc lập và UX. Thay đổi đang ở diff local để lead kiểm.
- **Changed:** route SSE và tài liệu OpenAPI trong `src/api/modules/`. Store Postgres phát notification theo transaction đổi trạng thái hoặc Publish. API có một kết nối LISTEN tách riêng, đọc projection sau commit, lọc người nhận, chụp snapshot mới khi listener kết nối lại. Store in-memory dùng chung ranh giới sự kiện. `notifyMarkChanged` trong `src/db/postgres/realtime.ts` dành cho transaction của T03. `publishLab` hiện phát `published` cho cả hai Store, vì vậy T03 chỉ nối thêm `mark`. Mỗi stream kiểm lại phiên và quyền lớp, có ping 15 giây, tối đa 5 kết nối cho mỗi sinh viên trên mỗi API instance.
- **Changed:** web dùng chung client Bearer, đọc SSE bằng `fetch`, tự kết nối lại 1/2/5/10 giây và dừng ở 401. FAQ-02 tập trung tại `web/src/features/lab/counted.ts`. Trước Publish dựa thứ tự từ endpoint mine và khoảng nộp, sau Publish dùng `mark.submissionId`. Chỉ tải code và verdict từng test khi mở chi tiết. UI đăng ký, mã mời, nộp code hoặc tệp, lịch sử, bằng chứng, điểm và khiếu nại dùng bộ C của T13. Đã cập nhật gallery dev để giữ kiểm tra component điểm.
- **Rejected / corrected:** giữa chừng tách nhánh render khiến tiêu đề lab bị thay DOM sau retry. Test app bắt được và trang dùng lại một PageHeader trong lúc đổi trạng thái. Probe Chrome phát hiện phần điều khiển fixture thử gửi thêm 404 sau khi đã trả kết quả khiếu nại (`ERR_HTTP_HEADERS_SENT`). Đã sửa đường dẫn điều khiển fixture và chạy lại. Ảnh đầu cho thấy toast có thể che góc nút trong hộp nộp. Đã đặt Modal trên toast và chụp lại.
- **Ranh giới:** API thật của T02/T03 vẫn do task tương ứng cung cấp. Ảnh và kịch bản web dùng fixture loopback, verdict giả và thời gian cố định. Phần deploy PA05 của T07 cần loại SSE khỏi `encode` của Caddy trên đường dẫn `/labs/*/submissions/mine/events` và thử qua HTTPS với timeout dài hơn heartbeat. Probe ở đây chạy qua Vite preview. [Caddy encode](https://caddyserver.com/docs/caddyfile/directives/encode)

### Kiểm thử

| Lệnh hoặc kịch bản | Kết quả |
| --- | --- |
| Root `npm run lint`, `npm run format-check`, `npm run type-check` | Exit 0 |
| Root `npm test` | Exit 0. 656 pass, 3 skip vì không cấu hình Postgres cho lệnh mặc định |
| `npm run test:db` bằng PostgreSQL 18.6 riêng trên loopback | Exit 0. 114/114. Docker Desktop đang dừng, dùng bản PostgreSQL tạm ngoài repo. [Bản Windows](https://www.npmjs.com/package/%40embedded-postgres/windows-x64) |
| `node --test --test-name-pattern "postgres realtime publishes" tests/integration/postgres-store.test.mjs` | Exit 0 sau khi bổ sung kiểm kết nối lại LISTEN. Kiểm qua hai Store, notification trong transaction, rollback, kiểm lại ownership và snapshot sau khi mất listener |
| Web `npm run lint`, `npm run typecheck`, `npm test` | Exit 0. Vitest 52/52 |
| Web `npm run build -- --outDir node_modules/.cache/leetkob-t04-production` | Exit 0. Chunk JS đầu 479,11 kB, gzip 152,27 kB. Chunk lab, đăng ký và vào lớp tách riêng |
| Vite build/preview CSP và probe Chromium | Exit 0. 26 ảnh, 0 vi phạm CSP, 0 lỗi JS và 0 thẻ style chèn lúc chạy. Đường chấm `queued` → `judging` → `judged` trong cùng document, A1/A2 đúng slug và reload giữ kết quả |
| `node ../docs/design/pa05-t13/contrast-check.mjs` từ `web/` | Exit 0, `fail=0` |
| `git diff --check` | Exit 0 |

Fixture, preview và PostgreSQL do lượt kiểm mở đã dừng. [Ảnh kiểm thử](screens/README.md) · [Cách chạy fixture](../../../../web/README.md#thử-luồng-sinh-viên-t04)

## 2026-12-04 — Trường `counted` do server trả và sửa theo review

Ghi bổ sung ngày 08/12 từ commit, review PR #117 và log Orca; entry này bị thiếu khi merge.

Tool: OpenAI Codex CLI (`gpt-6.2-sol`) làm worker qua Orca; lead là Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), review và commit.
Asked for: Thay phần client tự suy bài được tính (`web/src/features/lab/counted.ts` ở entry trên) bằng trường `counted: { submissionId, final } | null` do server trả trong `GET /labs/{labId}/submissions/mine` và các sự kiện `snapshot`, `submission`, `published`; cảnh báo khi bài mới nhất không phải AC trong khi đã có bài AC.
Kept: Hàm dùng chung `getCountedSubmission` cho cả in-memory và Postgres; `published` tính `counted` riêng cho từng sinh viên; ghi "Hướng mở rộng (chưa làm)" ở `marks-appeals.md` cho trường hợp giảng viên chọn bài được tính (commit `8b3dfe5`).
Changed: Bản đầu của Codex tải lần lượt các trang phân trang để tìm bài AC trước đó. Lead đổi thành hàm thuần `previous-accepted.ts` chỉ xét các dòng đã tải, và sửa tên test thành "cảnh báo khi bài WA thay bài AC đã tải". Lead sửa trực tiếp `score-receipt.tsx` (`18446d6`): khoản trừ đã gỡ hiện 0 thay vì gạch ngang số trừ, vì dấu trừ bị gạch đọc nhầm thành ký hiệu khác.
Rejected: Codex tạo file contract chưa track trên nhánh T04 thay vì lấy từ nhánh T01. Lead merge nhánh T01 vào T04 (`b7f8d4b`), rồi khôi phục phần sửa của worker từ stash. `npm run format-check` báo `submission-row.tsx` sai định dạng; đã format lại.
By hand: Vỹ chốt đặt cờ ở cấp lab, không trên từng bài. Lead review diff, gộp xung đột với T13 (`dadde4a`) và develop (`f190b83`).
Checks: CI 4/4 trên `f190b83`; `postgres-store` 114 pass, gồm `counted` và LISTEN reconnect.

## 2026-12-08 — Chạy màn vào lớp, điểm và khiếu nại trên API thật (PR #130)

Tool: OpenAI Codex CLI (`gpt-6.2-sol`) làm worker qua Orca; lead là Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`).
Asked for: Issue #68 mở lại vì ba màn này mới chạy với fixture. Đối chiếu web với server thật của T02 (#126) và T03 (#127), sửa phía web, làm fixture khớp server, đi walkthrough sinh viên trên API thật.
Kept: Đọc thêm `appealId`, `appealStatus` từ problem; kiểu `StudentClass`; test `tests/integration/student-web-api.test.mjs` gọi client web tới Fastify thật; evidence [real-api.md](real-api.md).
Changed: Lead chuyển import của `problem.ts` lên đầu file.
Rejected: Hộp thoại khiếu nại do assistant viết ở entry đầu trim lời giải thích trước khi gửi, trái contract (gửi nguyên văn, kiểm ít nhất một ký tự khác khoảng trắng). Fixture cũng trim nên test web không bắt được; đối chiếu với server thật mới lộ ra. Lead cũng báo nhầm với Vỹ rằng Codex đã dừng vì dispatch tới handle terminal cũ; Vỹ nhắc kiểm lại, `orca terminal list` cho thấy Codex vẫn chạy ở handle mới.
By hand: Vỹ quyết định mở lại #68 và làm trước T08. Lead xác nhận lỗi `marks/mine` của lab nháp ở server và báo Vượng trên #67, không sửa thay.
Checks: Root `npm test` 730 test, 726 pass, 4 skip; web test 59/59; lint, type-check, build, contrast-check exit 0 (lead chạy lại sau khi nhận kết quả worker).
## 2026-12-11 — Kiểm luồng sinh viên trên deployment

Tool: Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), thao tác Chrome qua Claude in Chrome và SSH vào VPS.
Asked for: Hai mục còn lại của #68: vào lớp, xem điểm, gửi khiếu nại bằng click trên deployment, có request tới API thật, reload giữ dữ liệu và lỗi hiện tên của server.
Kept: Evidence [deployment.md](deployment.md) và 9 ảnh `screens/deploy-*`. Hai lab test, một bài nộp mỗi lab và một khiếu nại test trên deployment.
Changed: Lead gọi nhầm tài khoản `pa3.ta1` là "giáo viên". Vỹ nhắc hệ thống chỉ có `admin`, `TA`, `student`; lead đối chiếu `src/api/auth/types.ts` và sửa lại.
Rejected: Lab test đầu không có ràng buộc nên không có khoản trừ để khiếu nại. Lead chỉ phát hiện khi đã Publish và không thấy nút khiếu nại, đọc `appeal-dialog.tsx` thấy khiếu nại gắn với từng khoản trừ, nên tạo lab thứ hai. Lần sửa hạn đầu của lab 2 đặt hạn trước giờ nộp bài; review queue trống và đọc DB thấy `submitted_at` muộn hơn `deadline`, lead đặt lại hạn sau giờ nộp. Ràng buộc C1 nhập thiếu backticks nên đi qua model thay vì hard rule; phát hiện khi màn review ghi "nguồn model".
By hand: Vỹ tự đăng nhập mọi tài khoản và quyết định sửa hạn qua SSH. Lead từ chối tự gõ mật khẩu trên site production.
Checks: Mỗi `UPDATE` trả `UPDATE 1` với `RETURNING`. Network ghi `POST /classes/join` 404 rồi 201, `POST /labs/{id}/submissions` 201, hai `POST /labs/{id}/publish` 200, `POST /submissions/{id}/appeals` 201.
