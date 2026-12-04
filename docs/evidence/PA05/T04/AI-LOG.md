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
