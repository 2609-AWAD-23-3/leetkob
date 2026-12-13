# PA05 — Final build và vận hành

Nhóm 2609-AWAD-23-3: Bửu Huỳnh Vĩnh Phúc (23120328), Nguyễn Khắc Vượng (23120409), Trần Quốc Vỹ (23120410). Repository public: [2609-AWAD-23-3/leetkob](https://github.com/2609-AWAD-23-3/leetkob), commit nộp dự kiến gắn tag `pa5`.

Nguồn: [rubric PA05](docs/reference/PA05/README.md), [plan PA05](docs/plans/PA05.md), [pa05-contracts](docs/architecture/pa05-contracts.md), [runbook deploy PA05](docs/deploy/pa05-runbook.md), [tự chấm](SELF_ASSESSMENT_REPORT.md), [AI-LOG](AI-LOG.md). Tài khoản chấm giữ riêng trong `ACCESS.md` (không commit vào Git).

---

## 1. Deployment public & Version (`PA05-T07`)

- **URL giao diện (SPA):** `https://app.flytest.io.vn/app/`
- **URL API & Health:** `https://app.flytest.io.vn/health` (`200 {"status":"ok"}`)
- **Version endpoint:** `GET https://app.flytest.io.vn/version` (không yêu cầu đăng nhập, `Cache-Control: no-store`), trả `{ commit, shortCommit, tag, builtAt }` từ Docker build args `BUILD_COMMIT`, `BUILD_TAG`, `BUILD_BUILT_AT`. Thiếu `BUILD_COMMIT` trả `commit: "unknown"` (coi là deploy hỏng). Footer trên mọi màn hình `web/` hiển thị `shortCommit` và `tag`.
- **Commit / Tag đang chạy:** Preview trên `develop` (`13dd03def285c3e10e37721d61e31bbf752d5665`, deploy ngày `11/12/2026`). _(Sẽ cập nhật lại khi gắn tag `pa5` và redeploy bản cuối ngày 16/12.)_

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

Chi tiết đầy đủ (gồm backup Postgres và diễn tập migration `0010` trên bản sao dữ liệu trước khi migrate thật) xem tại [`docs/deploy/pa05-runbook.md`](docs/deploy/pa05-runbook.md):

```bash
cd ~/leetkob
git fetch --tags origin
git checkout develop   # hoặc: git checkout --detach pa5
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

- **Bằng chứng thử rollback thật trên VPS (Reviewer: `@vinny2707`):** Đã diễn tập ngày `11/12/2026` từ `13dd03d` lùi về `4332077` (`./deploy/rollback.sh 4332077`, `GET /version` chuyển sang `4332077039883d1330966b29b9c711e312a0f182`, `GET /health` 200) rồi khôi phục lại `develop` (`./deploy/rollback.sh develop`, `GET /version` về `13dd03def285c3e10e37721d61e31bbf752d5665`). Chi tiết xem [`docs/evidence/PA05/T07/README.md`](docs/evidence/PA05/T07/README.md) _(đang chờ `@vinny2707` xác nhận review)_.

---

## 3. Observability, SLO & Alert (`PA05-T06`)

- **Dashboard & Alerts JSON:** [`ops/grafana/dashboard-leetkob-pa05.json`](ops/grafana/dashboard-leetkob-pa05.json), [`ops/grafana/alerts.json`](ops/grafana/alerts.json) (`SubmissionResultSLOBurn`, `QueueStuck`).
- **Grafana Cloud URL, cấu hình OTLP & bằng chứng fire alert thật:** _(cập nhật khi gắn Grafana Cloud trên VPS)_.

---

## 4. Load test 80 submissions (`PA05-T08`)

- **Lệnh** (chạy trong container không mount, chỉ cần base URL và mật khẩu chung của tài khoản `pa5.load01`–`pa5.load80` và `pa5.load.ta`):

  ```bash
  docker build -t leetkob-load load
  read -rs LOAD_PASSWORD && export LOAD_PASSWORD
  docker run --rm -e LOAD_BASE_URL=https://app.flytest.io.vn -e LOAD_PASSWORD \
    -e "LOAD_LABEL=<nhãn lần chạy>" leetkob-load
  ```

  Tùy chọn: `LOAD_PROMETHEUS_URL` và `LOAD_PROMETHEUS_AUTHORIZATION` (Prometheus chỉ đọc) cùng `LOAD_COST_METRIC=leetkob_lab_model_spend_usd_USD` để script tự đọc chi phí model. Các biến khác ở [`load/README.md`](load/README.md).

- **Kết quả:** [`load/RESULT.md`](load/RESULT.md). Lần chạy chính thức 13/12/2026 trên commit `13dd03d`: 80/80 có kết quả cuối, 0 trùng, 0 5xx, p50 126,9 s, p95 238,2 s, drain 255,3 s, 80 bài tới model với chi phí 0,0125 USD. Thành phần bão hòa đầu tiên là judge worker (một worker, một job một lúc); thay đổi vì điều đó là chạy 2 worker (`WORKER_REPLICAS`, commit `6763e71`). Lần chạy lại trên commit `cbcf792` với 2 worker: 80/80, AC=80 không TLE, 0 trùng, 0 5xx, p50 77,2 s, p95 148,1 s, drain 161,4 s (giảm khoảng 37%), CPU tổng của VPS p95 59%, cao nhất 70%.

---

## 5. Incident Post-mortem (`PA05-T09`)

- **Báo cáo sự cố:** [Hàng đợi chấm vượt SLO trong đợt load test 80 bài](docs/postmortem/2026-12-13-judge-queue-slo.md).

---

## 6. FAQ đã áp dụng, Recording & Tổng hợp nộp bài (`PA05-T11`)

- _(Cập nhật ở bước đóng gói T11: mục FAQ áp dụng gồm FAQ-12/FAQ-14 theo điều chỉnh PA04, và link walkthrough recording `pa5`)_.
