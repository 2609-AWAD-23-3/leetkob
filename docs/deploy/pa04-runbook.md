# PA04-T11 — Runbook Nâng cấp & Vận hành bản `pa4` trên VPS

Tài liệu hướng dẫn nâng cấp deployment LeeTKOB tại `https://app.flytest.io.vn` (Azure VM `70.153.86.114`, user `deploy`) từ bản PA03 lên bản PA04 (bao gồm `PA04-T03` G4 cost cap, `PA04-T06` hard rules và `PA04-T07` human gate) theo [docs/plans/PA04.md](../plans/PA04.md) và giữ hệ thống chạy liên tục sang PA05.

Kế thừa cấu hình gốc từ [pa03-runbook.md](pa03-runbook.md).

## 1. Lưu ý nâng cấp từ PA03 lên PA04

1. **Migration mới**:
   - `0007_lab_model_cost_cap`: thêm cột `labs.model_cost_cap_usd` (`DEFAULT 1.0`, `CHECK (0..100)`) và bảng `lab_cost_reservations`.
   - `0008_review_samples`: thêm bảng `review_samples`, cột `verdicts.review_input_fingerprint` và `review_decisions.original_verdict` (kèm `backfillReviewFingerprints` lúc khởi động store).
2. **Bắt buộc dừng và khởi động đồng thời `api` và `worker`**:
   - Không chạy lẫn worker PA03 cũ với API/DB đã lên schema `0008` vì worker cũ không dùng lab row lock đồng bộ với sampling/Publish.
3. **Không sửa `deploy/.env` trừ khi xoay credential**:
   - Giữ nguyên `LEETKOB_SITE=app.flytest.io.vn`, `TRUST_PROXY=172.28.0.0/24`, `SANDBOX_IMAGE=leetkob-sandbox:pa03`, `MODEL_API_KEY`, và các mật khẩu tài khoản test đã seed.

## 2. Quy trình nâng cấp chuẩn trên VPS

Thực hiện qua SSH (`ssh -i "$env:USERPROFILE\.ssh\vps_key" deploy@70.153.86.114`):

```bash
# 1. Sao lưu Postgres trước khi chạy migration 0007/0008
mkdir -p ~/backups
cd ~/leetkob
docker compose --env-file deploy/.env -f deploy/compose.yml exec -T postgres \
  pg_dump -U leetkob leetkob > ~/backups/backup-before-pa04-$(date -u +%Y%m%dT%H%M%SZ).sql

# 2. Kéo mã nguồn bản develop (hoặc tag pa4)
git fetch origin
git checkout develop
git pull --ff-only origin develop

# 3. Dừng đồng thời api và worker cũ trước khi dựng bản mới
docker compose --env-file deploy/.env -f deploy/compose.yml stop api worker

# 4. Build và khởi động đồng thời api + worker mới (migration tự chạy khi kết nối)
docker compose --env-file deploy/.env -f deploy/compose.yml up -d --build api worker
```

## 3. Kiểm tra sau khi lên bản mới

1. **Container & Health**:
   ```bash
   docker compose --env-file deploy/.env -f deploy/compose.yml ps
   curl -fsS https://app.flytest.io.vn/health
   ```
2. **Migration trong Postgres**:
   ```bash
   docker compose --env-file deploy/.env -f deploy/compose.yml exec -T postgres \
     psql -U leetkob -d leetkob -c "SELECT id, applied_at FROM schema_migrations ORDER BY id;"
   # Kỳ vọng đủ 8 migration từ 0001_init tới 0008_review_samples
   ```
3. **Bảo vệ môi trường production & sandbox**:
   - `docker compose --env-file deploy/.env -f deploy/compose.yml exec -T api node scripts/seed-demo.mjs` phải thất bại (exit `1`).
   - `docker run --rm --network none --read-only --user 10001:10001 --entrypoint env leetkob-sandbox:pa03` chỉ chứa `PATH`, `HOSTNAME`, `HOME=/tmp`, không có `MODEL_API_KEY` hay `DATABASE_URL`.
4. **Kiểm tra nghiệm thu PA04**:
   - **G4 Cost cap (`PA04-T03`)**: TA tạo lab với `modelCostCapUsd` thấp (ví dụ `0.0005`), student ẩn trường này khi `GET /labs/:id`; sau khi submission đầu tiêu tốn một phần ngân sách, submission tiếp theo trả `verdict: "unsure"`, `unsureCause: "cost_cap"` kèm `reason` hiển thị cho TA.
   - **Human gate & 10% pass sampling (`PA04-T07`)**: trên lab đã hết hạn và chưa publish (hiện có sẵn lab mẫu `6e436f91-b117-4f35-9609-2f96ab55b9f7`), `GET /labs/{labId}/review-queue` trả `samplingReady: true` với số item bắt buộc `ceil(10%)` pass + mọi `violation`/`unsure`; `POST /labs/{labId}/publish` bị từ chối bằng `409 pending-reviews` (TA sở hữu khi còn pending), `403 forbidden` (student) và `403 forbidden` (TA lớp khác).
   - **Prompt injection**: bài nộp có chèn chuỗi/tên biến injection không bao giờ ra `pass` khi vi phạm constraint.

## 4. Duy trì sang PA05

- Khi đóng gói release `pa4`, giữ stack `leetkob-prod` (`postgres`, `api`, `worker`, `caddy`) chạy liên tục với `restart: unless-stopped`.
- Khi checkout sang tag `pa4` (nếu có commit docs bổ sung sau `8a27e0e`), chạy lại bước dừng/dựng đồng thời `api` và `worker` và kiểm tra `/health` cùng trạng thái container.
- Tuyệt đối không chạy lại `seed-deploy.mjs` nếu không cần xoay mật khẩu tài khoản test để giữ nguyên lab mẫu đang chờ người chấm thử trên deployment.
