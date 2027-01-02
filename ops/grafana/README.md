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

1. Mở **Explore → Loki**, chọn khoảng giờ lúc nộp và tra các dòng có mã bài nộp.

   ```logql
   {service_name=~"leetkob-api|leetkob-worker"} | submissionId="<submissionId>"
   ```

2. Lấy `trace_id` từ `job.completed`. Lọc lại theo trace để thấy thêm các dòng HTTP hoặc worker cùng trace có thể thiếu `submissionId`.

   ```logql
   {service_name=~"leetkob-api|leetkob-worker"} | trace_id="<trace_id>"
   ```

3. Mở trace trong Tempo và đối chiếu cùng ID. Trình bày HTTP, `queue.wait`, `sandbox.judge`, `hard_rules`, `model.call` nếu có, rồi `verdict.persist`. Với D1, đối chiếu `hard_rules.evaluated` và việc trace không có `model.call`. Từ bản sửa F, `modelCallSkipReason=cost_cap` phân biệt trường hợp bị cap chặn với bài được giải quyết bằng luật cứng.
4. Khi diễn tập PA06, dùng mã bài Student Two vừa nộp và lọc theo đúng thời gian. Chỉ chiếu các sự kiện và span cần thiết. Ghi SHA, thời điểm, số dòng và phần đã kiểm vào #187.

Mẫu đã kiểm cho #187 trên `pa5` tại `d93281d` trả 4 dòng theo `submissionId` và 6 dòng theo `trace_id`. Tempo mở cùng trace qua API và worker, có 62 span trong 3,39 giây. [Minh chứng đã che dữ liệu ở #175](https://github.com/2609-AWAD-23-3/leetkob/issues/175#issuecomment-8217862866).

## 5. Đối chiếu SLO và cảnh báo

SLO là 95% bài có kết quả `judged` trong 60 giây, tính trên 7 ngày. Ở Prometheus **Explore**, chạy hai truy vấn **Instant** tại cùng một thời điểm.

```promql
sum(increase(leetkob_submission_result_latency_seconds_count[7d]))
sum(increase(leetkob_submission_result_latency_seconds_bucket{status="judged",le="60"}[7d]))
```

Lấy số thứ hai chia số thứ nhất rồi nhân 100. Mẫu số gồm `judged` và `failed`. Nếu mẫu số bằng 0 hoặc thiếu dữ liệu, ghi chưa đo được tại mốc đó. Tại 13:45 ngày 31/12/2026 (UTC+7), hai truy vấn trả xấp xỉ 82 và 32, tương đương 39,0%. Metric đo đến lúc worker đã xử lý và lưu kết quả, gồm thời gian model khi có gọi.

Panel SLO và rule `SubmissionResultSLOBurn` đọc cửa sổ 10 phút. Rule yêu cầu ít nhất 5 kết quả và tỷ lệ dưới 95% giữ trong 2 phút trước khi Firing. Trong **Alerting → History**, mở khung 13:30–14:25 ngày 13/12/2026 (UTC+7) để thấy mốc Firing lúc 13:55. Sự kiện Normal lúc 14:06 có lý do NoData. [Timeline và bằng chứng thử tải](../../docs/postmortem/2026-12-13-judge-queue-slo.md#3-timeline).
