# PA05 — Final build và vận hành

Nhóm 2609-AWAD-23-3: Bửu Huỳnh Vĩnh Phúc (23120328), Nguyễn Khắc Vượng (23120409), Trần Quốc Vỹ (23120410). Repository public: [2609-AWAD-23-3/leetkob](https://github.com/2609-AWAD-23-3/leetkob), commit nộp gắn tag `pa5`.

Nguồn: [rubric PA05](docs/reference/PA05/README.md), [plan PA05](docs/plans/PA05.md), [pa05-contracts](docs/architecture/pa05-contracts.md), [runbook deploy PA05](docs/deploy/pa05-runbook.md), [tự chấm](SELF_ASSESSMENT_REPORT.md), [AI-LOG](AI-LOG.md). Tài khoản chấm giữ riêng trong `ACCESS.md` (không commit vào Git).

---

## 1. Deployment public & Version (`PA05-T07`)

- **URL giao diện (SPA):** `https://app.flytest.io.vn/app/`
- **URL API & Health:** `https://app.flytest.io.vn/health` (`200 {"status":"ok"}`)
- **Version endpoint:** `GET https://app.flytest.io.vn/version` (không yêu cầu đăng nhập, `Cache-Control: no-store`), trả `{ commit, shortCommit, tag, builtAt }` từ Docker build args `BUILD_COMMIT`, `BUILD_TAG`, `BUILD_BUILT_AT`. Thiếu `BUILD_COMMIT` trả `commit: "unknown"` (coi là deploy hỏng). Footer trên mọi màn hình `web/` hiển thị `shortCommit` và `tag`.
- **Phiên bản nộp** được xác định bằng tag `pa5`. Xem [kết quả kiểm tra bản preview ngày 15/12](docs/evidence/PA05/T11/AI-LOG.md) để đối chiếu với bản triển khai sau khi gắn tag.
- **Sau khi deploy bản nộp theo mục 2.2**, chạy `curl -fsS https://app.flytest.io.vn/version`. Kiểm tra `tag` là `pa5`, `commit` trùng kết quả `git rev-list -n 1 pa5` và chân trang hiển thị đúng `shortCommit` cùng tag. Kiểm tra riêng bảng `schema_migrations` trên cơ sở dữ liệu triển khai có bản ghi `0013_user_contact_details`. Giữ bản đã xác minh trong suốt thời gian chấm theo [T07](https://github.com/2609-AWAD-23-3/leetkob/issues/71).

---

## 2. Cấu hình môi trường, Lệnh Deploy một bước & Rollback (`PA05-T07`)

### 2.1. Nơi lưu cấu hình & bí mật từng môi trường

| Môi trường                             | Vị trí cấu hình & bí mật                                                                                                                                                                                                                 | Nội dung chính                                                                                                                                                                                                    |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Repo công khai (mẫu, không secret)** | [`deploy/compose.yml`](deploy/compose.yml), [`deploy/Caddyfile`](deploy/Caddyfile), [`deploy/.env.example`](deploy/.env.example), [`docker/api.Dockerfile`](docker/api.Dockerfile), [`docker/caddy.Dockerfile`](docker/caddy.Dockerfile) | Định nghĩa stack `postgres`, `api`, `worker`, `caddy` (phục vụ `/app/` và `/app/assets/*` riêng không fallback `index.html`, tắt `encode` & `flush_interval -1` trên route SSE).                                  |
| **Production VPS (`70.153.86.114`)**   | `~/leetkob/deploy/.env` (trên VPS, ngoài Git)                                                                                                                                                                                            | `LEETKOB_SITE=app.flytest.io.vn`, `POSTGRES_PASSWORD`, `TRUST_PROXY`, `MODEL_API_KEY`, `SANDBOX_IMAGE`, `DEPLOY_*_PASSWORD`, `DEPLOY_LOAD_PASSWORD`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`. |
| **Tài khoản cho người chấm**           | `ACCESS.md` cục bộ (nằm trong `.gitignore`, chỉ đóng gói trong `.zip` nộp)                                                                                                                                                               | URL `/app/`, link Grafana dashboard + tài khoản `admin`, `TA` lớp 1, `TA` lớp khác, 2 `student` cùng lớp, tài khoản **Viewer** Grafana.                                                                           |
| **Local dev / CI**                     | Biến môi trường tiến trình + [`docker/compose.postgres.yml`](docker/compose.postgres.yml)                                                                                                                                                | Tắt OTLP export khi `OTEL_EXPORTER_OTLP_ENDPOINT` rỗng; `TEST_DATABASE_URL` cho suite tích hợp Postgres.                                                                                                          |

### 2.2. Lệnh deploy một bước

Trước khi triển khai, làm theo [runbook PA05](docs/deploy/pa05-runbook.md) để sao lưu Postgres, diễn tập đến migration `0013_user_contact_details` và kiểm tra một tài khoản cũ trên DB tạm.

```bash
cd ~/leetkob
git fetch --tags origin
git checkout --detach pa5
./deploy/deploy.sh
```

Cơ chế của [`deploy/deploy.sh`](deploy/deploy.sh):

1. Đọc `BUILD_COMMIT`, `BUILD_TAG`, `BUILD_BUILT_AT` từ `git` (từ chối nếu commit không hợp lệ).
2. Chạy `docker compose ... build` **trước** trong khi stack hiện tại vẫn phục vụ bình thường để tránh downtime suốt lúc cài npm / build `web/`.
3. Backup Postgres vào `~/backups/` nếu container DB đang chạy.
4. Dừng đồng thời `api` + `worker`, sau đó `up -d --no-build` và tự động kiểm tra `/health` + `/version` (lỗi nếu `commit: "unknown"` hoặc không khớp).

### 2.3. Cách rollback & Kết quả thử thật

```bash
cd ~/leetkob
./deploy/rollback.sh <commit-hoac-tag-truoc>
# Khôi phục về nhánh/tag đích sau khi thử xong:
./deploy/rollback.sh develop   # hoặc pa5
```

[`deploy/rollback.sh`](deploy/rollback.sh) sao chép `deploy/deploy.sh` ra file tạm trước khi `git checkout --detach`, tự động `git fetch origin --tags` (không bị kẹt ở nhánh local cũ), và tự chuyển sang kiểm tra `/health` nếu rollback về commit trước T07 (như `pa4` chưa có `/version`). Nếu commit cũ không tương thích schema mới, khôi phục bản dump SQL trong `~/backups/` theo mục 4 của [`docs/deploy/pa05-runbook.md`](docs/deploy/pa05-runbook.md).

- **Bằng chứng thử rollback thật trên VPS (Reviewer: `@vinny2707`):** Đã diễn tập ngày `11/12/2026` từ `13dd03d` lùi về `4332077` (`./deploy/rollback.sh 4332077`, `GET /version` chuyển sang `4332077039883d1330966b29b9c711e312a0f182`, `GET /health` 200) rồi khôi phục lại `develop` (`./deploy/rollback.sh develop`, `GET /version` về `13dd03def285c3e10e37721d61e31bbf752d5665`). Chi tiết xem [`docs/evidence/PA05/T07/README.md`](docs/evidence/PA05/T07/README.md); Vượng đã kiểm chéo trên [Issue #71](https://github.com/2609-AWAD-23-3/leetkob/issues/71).

---

## 3. Observability, SLO & Alert (`PA05-T06`)

Công cụ: OpenTelemetry SDK trong `leetkob-api` và `leetkob-worker`, gửi qua OTLP tới Grafana Cloud (Loki cho logs, Prometheus cho metrics, Tempo cho traces). Lý do chọn ở [ADR 0004](docs/architecture/decisions/0004-observability-and-slo.md). Tài khoản Grafana **Viewer** (chỉ đọc) cho người chấm nằm trong `ACCESS.md`.

- **Dashboard:** [LeeTKOB PA05 Observability & SLO](https://daringcellar3158.grafana.net/d/leetkob-pa05-obs/leetkob-pa05-observability-and-slo). Bảy panel: HTTP Request Rate & Errors; Queue Depth & Oldest Job Age; Judge Duration (p50/p95); Model Calls (count, latency, errors, timeouts); Unsure Verdict Rate; Model Spend vs Lab Cost Cap (USD); SLO. Bản JSON: [`ops/grafana/dashboard-leetkob-pa05.json`](ops/grafana/dashboard-leetkob-pa05.json).
- **Tìm các log có mã bài nộp** ([Explore](https://daringcellar3158.grafana.net/explore), nguồn Loki):

  ```logql
  {service_name=~"leetkob-api|leetkob-worker"} | submissionId="<submission id>"
  ```

  Log JSON có `level`, `time` và `service`. Khi có span đang hoạt động, logger thêm `trace_id` và `span_id`. OTLP giữ nguyên tên thuộc tính `submissionId` để lọc log của một bài nộp. Chỉ log API có `requestId`. Header xác thực, body request, mật khẩu, token, API key và code bài nộp bị redact ([`src/observability/logger.ts`](src/observability/logger.ts)); log đã grep trên production không chứa key, tên hay MSSV ([Issue #70](https://github.com/2609-AWAD-23-3/leetkob/issues/70#issuecomment-7667707186)).

- **Mở trace:** lấy `trace_id` từ `job.completed` rồi mở Tempo. Dùng [truy vấn theo trace trong Loki](ops/grafana/README.md#4-tra-cứu-log--trace-từ-submissionid-tiêu-chí-3--pa06-d1) để thấy thêm log HTTP hoặc log khác cùng trace. Trace đi từ HTTP request qua `queue.wait` vào worker (`job.process`), `sandbox.judge`, hard rules, `model.call` (thuộc tính `gen_ai.request.model`, token vào/ra, `leetkob.cost_usd`) tới `verdict.persist`. Ví dụ đã kiểm: submission `454315a1-d34d-43b0-b2d0-5546c68925ad`, 3 log line, trace 62 span ([Issue #70](https://github.com/2609-AWAD-23-3/leetkob/issues/70#issuecomment-7667707186)).
- **SLO:** 95% submission có judge result cuối (`judged`) trong 60 giây kể từ lúc server nhận bài, cửa sổ 7 ngày; bài `failed` tính là xấu. Metric `leetkob_submission_result_latency_seconds` (có bucket `le="60"`). Panel SLO và cảnh báo dùng cửa sổ 10 phút. Xem [cách tính riêng tỷ lệ 7 ngày](ops/grafana/README.md#5-đối-chiếu-slo-và-cảnh-báo) và [ADR 0004](docs/architecture/decisions/0004-observability-and-slo.md#slo-và-alert).
- **Alert** ([`ops/grafana/alerts.json`](ops/grafana/alerts.json)):
  - `SubmissionResultSLOBurn`: trong 10 phút có ít nhất 5 submission và dưới 95% đạt judge result trong 60 giây, giữ 2 phút rồi fire.
  - `QueueStuck`: `leetkob_queue_oldest_job_age_seconds > 120` trong 5 phút.
- **Alert đã fire thật:** trong load test ngày 13/12/2026, `SubmissionResultSLOBurn` chuyển Firing lúc 13:55 GMT+7 và về Normal lúc 14:06; `QueueStuck` Pending lúc 13:55, về Normal lúc 13:57. Khớp log worker của cùng lab. Bằng chứng: [ảnh lịch sử alert](docs/evidence/PA05/T08/screens/official-05-alert-history.jpg), [bản trích sự kiện về Normal](docs/evidence/PA05/T09/alert-recovery-2026-12-13.txt), [timeline post-mortem](docs/postmortem/2026-12-13-judge-queue-slo.md#3-timeline).

---

## 4. Load test 80 submissions (`PA05-T08`)

- **Chạy trong container** không mount thư mục. Nhập lần lượt mật khẩu chung của `pa5.load01`–`pa5.load80` và `pa5.load.ta`, `LOAD_PROMETHEUS_URL` và `LOAD_PROMETHEUS_AUTHORIZATION` từ `ACCESS.md`. Phúc sẽ cấp token Prometheus chỉ đọc.

  ```bash
  docker build -t leetkob-load load
  read -rs LOAD_PASSWORD && export LOAD_PASSWORD
  read -rs LOAD_PROMETHEUS_URL && export LOAD_PROMETHEUS_URL
  read -rs LOAD_PROMETHEUS_AUTHORIZATION && export LOAD_PROMETHEUS_AUTHORIZATION
  docker run --rm -e LOAD_BASE_URL=https://app.flytest.io.vn -e LOAD_PASSWORD \
    -e LOAD_PROMETHEUS_URL -e LOAD_PROMETHEUS_AUTHORIZATION \
    -e "LOAD_LABEL=<nhãn lần chạy>" leetkob-load
  ```

  Script mặc định đọc `leetkob_lab_model_spend_usd_USD`, dùng tên không có hậu tố `_USD` nếu cần và lấy `max by (lab_id)` để tránh cộng trùng giữa các worker. Nếu bỏ qua Prometheus, báo cáo ghi chi phí `unavailable`. Các biến khác ở [`load/README.md`](load/README.md).

- **Kết quả:** [`load/RESULT.md`](load/RESULT.md). Lần chạy chính thức 13/12/2026 trên commit `13dd03d`: 80/80 có kết quả cuối, 0 trùng, 0 5xx, p50 126,9 s, p95 238,2 s, drain 255,3 s, 80 bài tới model với chi phí 0,0125 USD. Thành phần bão hòa đầu tiên là judge worker (một worker, một job một lúc); thay đổi vì điều đó là chạy 2 worker (`WORKER_REPLICAS`, commit `6763e71`). Lần chạy lại trên commit `cbcf792` với 2 worker: 80/80, AC=80 không TLE, 0 trùng, 0 5xx, p50 77,2 s, p95 148,1 s, drain 161,4 s (giảm khoảng 37%), CPU tổng của VPS p95 59%, cao nhất 70%.

---

## 5. Incident Post-mortem (`PA05-T09`)

- **Báo cáo sự cố:** [Hàng đợi chấm vượt SLO trong đợt load test 80 bài](docs/postmortem/2026-12-13-judge-queue-slo.md).

---

## 6. FAQ đã áp dụng, model, chi phí và recording (`PA05-T11`)

### 6.1. Mục FAQ đã dùng

Nguồn: [LeeTKOB FAQ](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md) của product owners. Danh sách chốt ở [pa05-contracts mục 3](docs/architecture/pa05-contracts.md#3-mục-faq-đã-dùng).

| Mục                                                                        | Áp dụng trong deployment                                                                                                                                                                               |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [FAQ-01](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md#faq-01) | Mỗi lab thuộc một lớp; TA chỉ thấy lớp mình phụ trách (TA lớp khác mở lab nhận `not-found`); sinh viên chỉ thấy bài của mình.                                                                          |
| [FAQ-02](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md#faq-02) | Bài được tính là bài cuối trước deadline, bất kể kết quả chấm.                                                                                                                                         |
| [FAQ-04](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md#faq-04) | Bài không Accepted không được soát ràng buộc và không vào review queue.                                                                                                                                |
| [FAQ-07](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md#faq-07) | TA sửa đề, test và ràng buộc khi lab chưa có bài nộp; từ lúc lab mở, thêm ràng buộc hoặc tăng mức trừ bị API chặn ([#155](https://github.com/2609-AWAD-23-3/leetkob/pull/155)).                        |
| [FAQ-08](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md#faq-08) | Trước Publish sinh viên chỉ thấy kết quả chấm test; điểm và khoản trừ chỉ hiện sau Publish.                                                                                                            |
| [FAQ-11](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md#faq-11) | Bài AC được tính `max(0, 10 − tổng khoản trừ của các vi phạm TA xác nhận)`. Bài không AC nhận 0 điểm.                                                                                                  |
| [FAQ-12](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md#faq-12) | Publish là cuối cùng, không unpublish; chỉnh điểm sau Publish lưu ai, khi nào, vì sao.                                                                                                                 |
| [FAQ-13](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md#faq-13) | Chỉ appeal khoản trừ, mỗi khoản một lần, trong 7 ngày sau Publish; appeal trước Publish nhận `409 appeal-before-publish`.                                                                              |
| [FAQ-14](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md#faq-14) | Không reopen appeal: quyết định là cuối cùng, appeal lần hai nhận `409 appeal-already-exists`. Bước 5 của walkthrough vì vậy không có reopen; TA sửa quyết định sai bằng chỉnh điểm có lý do (FAQ-12). |

Walkthrough dùng bài của student 2 vi phạm cả hai constraint: appeal khoản thứ nhất bị reject có lý do, appeal khoản thứ hai được accept và điểm đã công bố đổi ngay ([kết quả đi lại ngày 13/12](https://github.com/2609-AWAD-23-3/leetkob/issues/114#issuecomment-7675311461)).

### 6.2. Model production và chi phí một lab

- **Model:** `claude-haiku-5-5` (Anthropic Claude API, [ADR 0001](docs/architecture/decisions/0001-host-model-and-spending-cap.md)); cost cap mặc định 1 USD mỗi lab; spend limit của workspace 5 USD/tháng.
- **Chi phí thật của một lab:** lab load test 80 bài ngày 13/12/2026 tốn **0,012536 USD** (80 lần gọi, 97.920 token vào, 5.488 token ra), đọc từ panel Model Spend và bảng `model_calls` ([`load/RESULT.md`](load/RESULT.md) mục 1). Lần chạy lại: 0,012574 USD.

### 6.3. Walkthrough recording

[Mở thư mục video walkthrough PA05 trên Google Drive](https://drive.google.com/drive/folders/17ReUKtSLa3qULXBjlSA0R4iD_8pOz6Hp?usp=sharing)

Nhóm quay một video liên tục, tối đa 10 phút, gồm đủ sáu bước của tiêu chí 2 trên [trang công khai](https://app.flytest.io.vn/app/) sau khi gắn tag `pa5` và triển khai đúng commit của tag.
