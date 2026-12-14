# AI log — PA05-T06

Refs #70 (PR #118, PR #123).

## 2026-12-04 — Observability: logs, traces, metrics, dashboard và SLO alert (PR #118)

Tool: Antigravity assistant (Gemini 4).
Asked for: Làm phần code observability cho `leetkob-api` và `leetkob-worker` theo ADR 0004 (log JSON có redact, truyền `traceparent` qua `jobs.trace_context`, 10 metric, dashboard 7 ô và alert rules).
Kept:
- Cấu trúc `src/observability/` (logger Pino có redact, metric đúng tên ADR 0004, `captureTraceparent`/`extractTraceContext`) và JSON dashboard 7 ô + file alert trong `ops/grafana/`.
- Log `hard_rules.evaluated` ghi `modelCallSkipped: true` và không mở span `model.call` khi hard rules đã quyết hết constraint.
Changed:
- Sửa thứ tự khởi động trong `src/api/server.ts` và `src/worker/cli.ts`: gọi `initTelemetry` trước rồi mới dynamic `await import` Fastify/Postgres, và bổ sung test dựng server thật (`app.listen` + `fetch`).
- Thêm explicit bucket boundaries cho 4 histogram latency (đặc biệt mốc `60` cho `leetkob_submission_result_latency_seconds`), và cập nhật danh sách migration trong `tests/integration/postgres-store.test.mjs`.
Rejected:
- Không giữ cách import tĩnh ở đầu file như bản đầu (`9f9d8ff`) vì OTel chưa kịp patch module.
- Không đẩy phần cấu hình Grafana Cloud thật và diễn tập alert vào PR này vì chưa có VPS chạy `pa5`.
Mistakes caught:
- Bản đầu (`9f9d8ff`) import `runtime.js` và `db/postgres` trước khi gọi `initTelemetry()`, nên chạy HTTP thật không có span và `jobs.trace_context` bị `null`, đứt trace ở queue (Vỹ phát hiện khi review, sửa ở `87f4313`).
- Quên khai báo bucket cho `leetkob_submission_result_latency_seconds` nên không có mốc `le="60"`, dashboard SLO và alert `SubmissionResultSLOBurn` không lấy được số liệu (sửa ở `87f4313`).
- Thêm migration `0009_jobs_trace_context.ts` nhưng quên cập nhật danh sách migration trong `tests/integration/postgres-store.test.mjs`; máy mình không set `TEST_DATABASE_URL` nên 3 suite Postgres bị skip, đẩy lên CI `postgres-store` mới báo đỏ.
By hand: Đọc ADR 0004, đối chiếu các điểm Vỹ review và tự rà lại diff trước khi sửa ở `87f4313`.

## 2026-12-04 — Tách lazy-load OpenTelemetry SDK (PR #123 / Issue #121)

Tool: Antigravity assistant (Gemini 4).
Asked for: Sửa lỗi import `src/api/app.ts` kéo theo cả `@opentelemetry/sdk-node` khi chưa bật OTLP làm API khởi động chậm.
Kept: Cách kiểm tra config hợp lệ trước rồi mới lazy-load SDK OpenTelemetry chỉ khi có `OTEL_EXPORTER_OTLP_ENDPOINT`.
Changed: Gỡ bỏ import SDK trực tiếp ở đường chạy mặc định để thời gian khởi động giảm từ ~2,3 s về ~0,33 s như trước T06.
Rejected: Không load sẵn SDK ở module top-level chỉ để tiện viết test.
Mistakes caught: Lúc đầu gắn SDK thẳng vào luồng import chính khiến kể cả khi tắt OTLP vẫn tốn hơn 2 giây khởi động và làm test config chạy chậm/lỗi; tách lazy-load ở `6777621` thì hết.
By hand: Chạy lại bộ test local kiểm chứng khởi động không còn kéo SDK.

## 2026-12-15 — Rà log trước khi chốt PA05

Tool: OpenAI Codex.
Asked for: Sửa log API để không lộ MSSV và ghi lại quyết định hard rule của worker.
Changed: Che hai tên trường MSSV và dùng mẫu route trong access log. Fastify có log riêng cho 404 nên đổi thông điệp đó để bỏ URL thô. Truyền logger vào evaluator qua worker CLI.
Checks: Chạy trên nhánh từ cca8252. npm test có 761 pass, 4 skip và 0 fail. Test log dùng MSSV giả và xem cả JSON lẫn OTLP trong bộ nhớ. Test CLI dùng judge mô phỏng, không gọi model thật.

## Việc còn lại cho T06 (làm sau khi deploy `pa5` lên VPS)

Phần nối Grafana Cloud thật, tạo tài khoản Viewer ghi vào `ACCESS.md` và bằng chứng fire alert thật trên VPS sẽ được cập nhật tiếp vào file này sau khi chạy live.
