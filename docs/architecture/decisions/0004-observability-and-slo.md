# 0004 — Observability (logs, metrics, traces) và SLO

- **Trạng thái:** đã chốt (@vinny2707 approve trên PR #111); @BHVPhuc (người làm T06) xác nhận khi bắt đầu T06.
- **Người ghi:** @tranquocvy (PA05-T01, [Issue #65](https://github.com/2609-AWAD-23-3/leetkob/issues/65)).
- **Người làm:** @BHVPhuc (PA05-T06, [Issue #70](https://github.com/2609-AWAD-23-3/leetkob/issues/70)); reviewer T06: @tranquocvy.
- **Ngày:** 03/12/2026.

## Bối cảnh

Rubric PA05 tiêu chí 3 (mức 18–20):

- tìm mọi log line của một submission bằng một id; log có cấu trúc (level, time, service, id);
- trace đi từ HTTP request qua queue vào worker, sandbox, hard rules, từng model call tới verdict được lưu, có thời lượng mỗi bước; model span có model và tokens hoặc cost;
- dashboard: request rate và errors, queue depth và tuổi job cũ nhất, judge time, model calls (count, latency, errors, timeouts), tỷ lệ `unsure`, model spend so với cap;
- một SLO trong `PA5.md` và alert đã fire ít nhất một lần, có lịch sử khớp log;
- người chấm có quyền read-only; log có model API key hoặc tên, ID sinh viên trong prompt thì tối đa 4 điểm.

Máy chạy là VM 2 vCPU, 4 GiB đã chạy Postgres, API, worker, sandbox và Caddy ([ADR 0001](0001-host-model-and-spending-cap.md)). Load test 80 bài sẽ dùng gần hết CPU của máy này.

## Phương án đã xem xét

| Phương án | Đánh giá |
| --- | --- |
| **OpenTelemetry SDK + Grafana Cloud (gói free)** | **Chọn.** Logs (Loki), metrics (Prometheus), traces (Tempo), dashboard và alerting ở một chỗ, có user Viewer cho người chấm. Không tốn RAM của VM ngoài SDK. OpenTelemetry là chuẩn mở, đổi backend chỉ đổi endpoint OTLP |
| Tự host Grafana, Loki, Tempo, Prometheus trên VM | Không tốn tiền nhưng thêm 4 container trên VM 4 GiB; khi load test làm VM bão hoà thì chính công cụ quan sát cũng chậm hoặc chết |
| Sentry hoặc Honeycomb | Trace tốt, nhưng metrics/dashboard/alert hoặc log yếu hơn; phải ghép nhiều công cụ và nhiều tài khoản cho người chấm |
| Trang tự xây trong app | Không có trace UI, tự làm alert history; nhiều việc nhất |

## Quyết định

**Thu thập**

- `@opentelemetry/sdk-node` với instrumentation HTTP, Fastify và `pg`, chạy trong cả `api` và `worker` (`service.name` = `leetkob-api`, `leetkob-worker`). Gửi OTLP/HTTP tới Grafana Cloud; endpoint và token nằm trong `.env` của server, không commit.
- **Logs:** logger pino có sẵn của Fastify, JSON một dòng, mỗi dòng có `level`, `time`, `service`, `trace_id`, và khi có: `requestId`, `submissionId`, `jobId`, `labId`. Gửi qua OTLP log exporter. Không log: token, model key, source code, prompt, output của model, username, display name. Người dùng chỉ được ghi bằng ID nội bộ.
- **Trace qua queue:** lúc tạo job, API ghi W3C `traceparent` của request vào cột mới `jobs.trace_context`. Worker đọc nó khi claim job và mở span `job.process` làm con của trace đó. Các span con: `queue.wait` (từ `submittedAt` tới lúc claim), `sandbox.judge`, `hard_rules`, mỗi `model.call` (thuộc tính `gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `leetkob.cost_usd`, `leetkob.outcome`), `verdict.persist`.
- **Metrics** (tên Prometheus sau khi chuyển):

| Ô trên dashboard | Metric |
| --- | --- |
| Request rate và errors | `http_server_request_duration_seconds` (count theo route và status) |
| Queue depth, tuổi job cũ nhất | `leetkob_queue_depth`, `leetkob_queue_oldest_job_age_seconds` (worker đọc mỗi 15 giây) |
| Judge time | `leetkob_judge_duration_seconds` (histogram) |
| Model calls | `leetkob_model_calls_total{outcome}` (`ok`, `schema_error`, `timeout`, `provider_error`), `leetkob_model_call_duration_seconds` |
| Tỷ lệ `unsure` | `leetkob_verdicts_total{verdict, source}` |
| Model spend so với cap | `leetkob_lab_model_spend_usd{lab_id}`, `leetkob_lab_model_cap_usd{lab_id}` |
| SLO | `leetkob_submission_result_latency_seconds` (histogram, từ `submittedAt` tới `judged`/`failed`) |

Bổ sung PA06-T04: mỗi bài là một mẫu SLO. Bài vào lại hàng đợi do TA chấm lại hoặc soát lại ràng buộc không thêm mẫu. Tuổi job và `queue.wait` của lượt đó tính từ lúc vào lại. Bài nộp lần đầu không đổi.

Dashboard lưu dạng JSON trong repo (`ops/grafana/`) để review được.

**Quyền cho người chấm:** một user Viewer tạo riêng cho việc chấm, ghi trong `ACCESS.md` (không commit). Kiểm số user gói free cho phép khi dựng.

## SLO và alert

- **SLI:** tỷ lệ submission có judge result cuối (`judged`) trong vòng 60 giây kể từ lúc server nhận bài. Bài `failed` tính là xấu, kể cả khi worker dừng đột ngột và lượt claim sau kết thúc bài vì hết lease.
- **SLO:** 95% trên cửa sổ 7 ngày.
- **Vì sao 60 giây và chỉ judge result:** đây là thứ sinh viên chờ trên trang (tiêu chí 2); soát ràng buộc bằng model không hiện cho sinh viên trước Publish (FAQ-08) nên không nằm trong SLI. Sandbox giới hạn CPU 1–5 giây mỗi test, nên 60 giây chừa đủ chỗ cho queue khi bình thường; lúc 80 bài tới cùng lúc thì có thể vượt, và đó là lúc cần cảnh báo.
- **Alert `SubmissionResultSLOBurn`:** trong 10 phút gần nhất có ít nhất 5 submission và dưới 95% đạt judge result trong 60 giây; giữ 2 phút trước khi fire. Gửi email cho cả nhóm. Lịch sử alert của Grafana là evidence cho tiêu chí 3 và có thể cho post-mortem (T09).
- **Alert phụ `QueueStuck`:** `leetkob_queue_oldest_job_age_seconds > 120` trong 5 phút.
- Alert phải fire thật (ví dụ trong load test T08). Nếu phải gây lỗi để thử, ghi rõ là diễn tập.

## Hệ quả và giới hạn

- Gói free giữ log và trace có hạn; evidence cần cho `RESULT.md` và post-mortem phải chụp hoặc xuất vào `docs/evidence/` ngay sau khi chạy.
- Cần migration thêm `jobs.trace_context` và các test xác nhận log không chứa key hay danh tính sinh viên (checklist T06).
- SDK OpenTelemetry thêm chút CPU cho API và worker; T08 đo khi load test.
