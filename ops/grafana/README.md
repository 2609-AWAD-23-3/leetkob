# Observability với Grafana Cloud (PA05-T06)

Tài liệu cấu hình và vận hành observability cho `leetkob-api` và `leetkob-worker` theo [ADR 0004](../../docs/architecture/decisions/0004-observability-and-slo.md).

## 1. Cấu hình biến môi trường OTLP (Grafana Cloud Free)

1. Tạo stack miễn phí trên Grafana Cloud.
2. Vào **Connections -> Add new connection -> OpenTelemetry (OTLP)** để lấy:
   - **OTLP Endpoint** (ví dụ `https://otlp-gateway-prod-ap-southeast-1.grafana.net/otlp`)
   - **Instance ID + API Token** (mã hoá Base64 `instanceId:token` thành `Authorization=Basic <base64>`)
3. Điền vào `deploy/.env` trên VM (không bao giờ commit file `.env`):
   ```sh
   OTEL_EXPORTER_OTLP_ENDPOINT=https://otlp-gateway-prod-ap-southeast-1.grafana.net/otlp
   OTEL_EXPORTER_OTLP_HEADERS=Authorization=Basic%20<base64_token>
   ```
4. Khởi động lại container bằng Docker Compose:
   ```sh
   docker compose --env-file deploy/.env -f deploy/compose.yml up -d --build
   ```

## 2. Import Dashboard & Alert Rules

- **Dashboard (7 ô):** Vào **Dashboards -> New -> Import**, tải lên `ops/grafana/dashboard-leetkob-pa05.json` và chọn datasource Prometheus mặc định của Grafana Cloud.
- **Alert rules (`SubmissionResultSLOBurn`, `QueueStuck`):** Tạo/import từ `ops/grafana/alerts.json` và cấu hình Contact Point gửi email cho cả nhóm.

## 3. Tạo tài khoản Viewer cho người chấm

1. Trong Grafana Cloud -> **Administration -> Users and access -> Users**, mời hoặc tạo một tài khoản với vai trò **Viewer** (chỉ đọc).
2. Ghi thông tin URL Grafana + tài khoản Viewer vào `ACCESS.md` (chỉ đưa vào zip khi nộp, không commit vào Git).

## 4. Tra cứu Log & Trace từ `submissionId` (Tiêu chí 3 & PA06 D1)

- **Tìm mọi dòng log của một bài nộp (Loki):**
  ```logql
  {service_name=~"leetkob-api|leetkob-worker"} | json | submissionId="<submissionId>"
  ```
  Trường `trace_id` trong bất kỳ dòng log nào cho phép mở thẳng trace ở Tempo, hoặc tìm `hard_rules.evaluated` (`modelCallSkipped=true` chứng minh bài dùng hard rule không gọi model).
- **Tìm trace (Tempo):** Lọc theo tag `leetkob.submission_id="<submissionId>"` để xem chuỗi span đầy đủ: `HTTP` -> `job.process` -> `queue.wait`, `sandbox.judge`, `hard_rules`, `model.call` (có `gen_ai.request.model`, tokens, cost), `verdict.persist`.

## 5. Kích hoạt Alert fire thật (hoặc diễn tập có ghi chú)

- Khi chạy load test 80 bài (`T08`) hoặc tạm dừng worker > 120s (`QueueStuck`) / để latency vượt 60s với ≥ 5 bài (`SubmissionResultSLOBurn`), alert sẽ chuyển sang trạng thái **Firing** và gửi email.
- Chụp ảnh lịch sử alert + dòng log tương ứng lưu vào `docs/evidence/PA05/T06/` (nếu diễn tập phải ghi rõ là diễn tập).
