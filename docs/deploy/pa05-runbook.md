# PA05-T07 — Runbook Deploy `pa5`, Rollback & Vận hành trên VPS

Tài liệu hướng dẫn triển khai bản `pa5` lên deployment HTTPS (`https://app.flytest.io.vn`, Azure VM `70.153.86.114`, user `deploy`) kèm `GET /version`, SPA `/app/`, SSE không nén/đệm, Observability Grafana Cloud và quy trình rollback theo [docs/plans/PA05.md](../plans/PA05.md).

Kế thừa hạ tầng nền từ [pa04-runbook.md](pa04-runbook.md) và giữ stack chạy liên tục tới **31/12/2026**.

---

## 1. Ma trận môi trường & nơi lưu cấu hình / bí mật

| Môi trường / Thành phần | Nơi lưu cấu hình & bí mật | Ghi chú bảo mật |
| --- | --- | --- |
| **Local dev / Test** | Biến môi trường shell / `docker/compose.postgres.yml` | Không dùng key/mật khẩu thật của VPS; `OTEL_EXPORTER_OTLP_ENDPOINT` để trống để tắt OTLP export. |
| **Production VPS (`70.153.86.114`)** | `~/leetkob/deploy/.env` (trên VPS, chmod `600`, không nằm trong Git) | Chứa `LEETKOB_SITE`, `POSTGRES_PASSWORD`, `MODEL_API_KEY`, `DEPLOY_*_PASSWORD`, `DEPLOY_LOAD_PASSWORD`, `OTEL_EXPORTER_OTLP_*`. Mẫu trường tại [deploy/.env.example](../../deploy/.env.example). |
| **Grafana Cloud Stack** | Grafana Cloud (`otlp-gateway-prod-*.grafana.net`) + Dashboard/Alerts trong `ops/grafana/` | Chỉ đẩy OTLP từ `api` & `worker`; tạo riêng tài khoản **Viewer** cho người chấm. |
| **Tài khoản giao nộp (`ACCESS.md`)** | Chỉ nằm cục bộ & trong file `.zip` nộp bài (đã `.gitignore`) | **Không bao giờ commit** vào Git hoặc đặt trên HTTP công khai. |

---

## 2. Quy trình nâng cấp, kiểm thử migration & deploy một lệnh

Thực hiện qua SSH (`ssh -i "$env:USERPROFILE\.ssh\vps_key" deploy@70.153.86.114`):

### Bước 1 — Cập nhật mã nguồn & Backup DB trước khi chạm migration
```bash
cd ~/leetkob
git fetch --tags origin
git checkout develop
git pull --ff-only origin develop
# Hoặc cho bản chốt cuối PA05:
# git checkout --detach pa5

mkdir -p ~/backups
docker compose --env-file deploy/.env -f deploy/compose.yml exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' \
  > ~/backups/pre-pa05-$(date -u +%Y%m%dT%H%M%SZ).sql
```

### Bước 2 — Diễn tập migration đến `0013_user_contact_details` trên DB tạm

Chọn đúng một file backup ở Bước 1. Image `api` chạy các [migration còn thiếu](../../src/db/migrations/index.ts) trên bản sao `leetkob_verify`, gồm cả `0011`–`0013` nếu bản sao mới ở `0010`. Chỉ dùng tên `leetkob_verify` cho DB tạm của lần diễn tập này.

Sau khi restore, lưu dấu kiểm SHA-256 của một tài khoản có sẵn theo thứ tự ID. Sau migrate, kiểm tra bản ghi `0013_user_contact_details` và đối chiếu lại ID, tên đăng nhập, tên hiển thị, vai trò và mật khẩu đã băm của tài khoản đó. Không bật `set -x` hoặc in dữ liệu tài khoản. Nếu không có tài khoản mẫu, thiếu migration hoặc dữ liệu thay đổi, khối lệnh dừng trước khi xóa DB tạm. Dừng triển khai và kiểm tra nguyên nhân.

```bash
ls -l ~/backups/pre-pa05-*.sql
BACKUP_FILE="$HOME/backups/pre-pa05-<TIMESTAMP>.sql"

(
  set -euo pipefail
  test -r "$BACKUP_FILE"
  test -s "$BACKUP_FILE"
  docker compose --env-file deploy/.env -f deploy/compose.yml build api
  docker compose --env-file deploy/.env -f deploy/compose.yml exec -T postgres \
    sh -c 'psql -U "$POSTGRES_USER" -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS leetkob_verify;" -c "CREATE DATABASE leetkob_verify;"'
  docker compose --env-file deploy/.env -f deploy/compose.yml exec -T postgres \
    sh -c 'psql -U "$POSTGRES_USER" -d leetkob_verify -v ON_ERROR_STOP=1 -q' < "$BACKUP_FILE"
  verify_sql() {
    docker compose --env-file deploy/.env -f deploy/compose.yml exec -T postgres \
      sh -c 'exec psql -XqAt -U "$POSTGRES_USER" -d leetkob_verify -v ON_ERROR_STOP=1 -c "$1"' sh "$1"
  }
  account_sql="SELECT encode(sha256(convert_to(
    ROW(id, username, display_name, role, password_hash)::text, 'UTF8')), 'hex')
    FROM users ORDER BY id LIMIT 1"
  before=$(verify_sql "$account_sql")
  test -n "$before"
  docker compose --env-file deploy/.env -f deploy/compose.yml run --rm --no-deps api \
    sh -c 'DATABASE_URL="${DATABASE_URL%/*}/leetkob_verify" node -e "import(\"./dist/db/postgres/index.js\").then(async ({ createPostgresStore }) => { const f = createPostgresStore({ connectionString: process.env.DATABASE_URL }); await f.ready; await f.store.close(); console.log(\"Migration verify OK\"); })"'
  applied=$(verify_sql "SELECT count(*) FROM schema_migrations WHERE id = '0013_user_contact_details'")
  test "$applied" = 1
  after=$(verify_sql "$account_sql")
  test "$after" = "$before"
  echo '0013_user_contact_details OK, tài khoản cũ được giữ nguyên'
  docker compose --env-file deploy/.env -f deploy/compose.yml exec -T postgres \
    sh -c 'psql -U "$POSTGRES_USER" -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS leetkob_verify;"'
)
```

### Bước 3 — Deploy một lệnh (zero-build-downtime, backup, inject `BUILD_*`, verify `/version`)
```bash
chmod +x deploy/deploy.sh deploy/rollback.sh
./deploy/deploy.sh
```
Script `./deploy/deploy.sh` sẽ:
1. Đọc `BUILD_COMMIT` (`git rev-parse HEAD`), `BUILD_TAG` (`git describe --tags --exact-match || true`), `BUILD_BUILT_AT`.
2. Build trước toàn bộ image (`docker compose ... build`) trong khi stack cũ vẫn đang phục vụ bình thường.
3. Backup nhanh Postgres vào `~/backups/` nếu DB đang chạy.
4. Dừng đồng thời `api` và `worker`, sau đó chạy `up -d --no-build` với các image vừa build.
5. Kiểm tra `/health` và `/version` trả đúng `BUILD_COMMIT` (thất bại ngay nếu `commit: "unknown"`).

### Bước 4 — Chạy seed tài khoản thật (nếu chưa có trên VPS)
`deploy/compose.yml` chủ đích không truyền sẵn các mật khẩu seed vào container `api`, và cả hai script seed đều yêu cầu cờ xác nhận (`--confirm-deploy-seed` / `--confirm-load-seed`). Vì vậy cần lọc biến từ `deploy/.env` và đẩy qua stdin như sau:
```bash
# 5 tài khoản deploy (admin, 2 TA khác lớp, 2 student cùng lớp TA1):
grep -E '^DEPLOY_(ADMIN|TA1|TA2|STUDENT1|STUDENT2)_PASSWORD=' deploy/.env | \
  docker compose --env-file deploy/.env -f deploy/compose.yml exec -T api \
  sh -c 'set -a; . /dev/stdin; set +a; exec node scripts/seed-deploy.mjs --confirm-deploy-seed'
# Lớp & 80 tài khoản load test (chỉ chạy khi DEPLOY_LOAD_PASSWORD đã đặt trong deploy/.env):
grep '^DEPLOY_LOAD_PASSWORD=' deploy/.env | \
  docker compose --env-file deploy/.env -f deploy/compose.yml exec -T api \
  sh -c 'set -a; . /dev/stdin; set +a; exec node scripts/seed-load.mjs --confirm-load-seed'
```

---

## 3. Kiểm tra sau khi deploy

1. **Public Health, Version & SPA `/app/`:**
   ```bash
   curl -fsS https://app.flytest.io.vn/health
   curl -fsS -D - https://app.flytest.io.vn/version
   # Kiểm tra HTTP 200, Cache-Control: no-store, commit đúng 40 ký tự hex (không phải "unknown")
   curl -fsSI https://app.flytest.io.vn/app/
   # Kiểm tra HTTP 200 và header Content-Security-Policy: default-src 'self'
   ```
2. **SSE Real-time không bị nén/đệm qua Caddy:**
   - Gọi thử bằng token của student:
     ```bash
     curl -N -sS -D - -H "Authorization: Bearer <STUDENT_TOKEN>" \
       -H "Accept: text/event-stream" \
       "https://app.flytest.io.vn/labs/<LAB_ID>/submissions/mine/events" --max-time 20
     ```
   - Xác nhận header trả về `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-store`, `X-Accel-Buffering: no`, **không có** `Content-Encoding: gzip/zstd`, nhận ngay `event: snapshot` và `: ping` sau ~15s.
3. **Migration & Sandbox M1–M9:**
   - Trên DB của bản đã deploy, đối chiếu danh sách bên dưới với [danh sách migration](../../src/db/migrations/index.ts). Phải có đúng một dòng `0013_user_contact_details` kèm `applied_at`. Nếu thiếu, dừng nghiệm thu và kiểm tra log khởi động API trước khi tiếp tục. Kết quả trên DB tạm chỉ chứng minh bước diễn tập.
   ```bash
   docker compose --env-file deploy/.env -f deploy/compose.yml exec -T postgres \
     sh -c 'psql -X -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -c "SELECT id, applied_at FROM schema_migrations ORDER BY id;"'
   docker run --rm --network none --read-only --user 10001:10001 --entrypoint env leetkob-sandbox:pa03
   # Không được xuất hiện MODEL_API_KEY hoặc DATABASE_URL
   ```
4. **Grafana Cloud & Chống lộ PII (T06 live):**
   - Mở Grafana Explore (Loki) kiểm tra log mới từ `leetkob-api` / `leetkob-worker`, grep `MODEL_API_KEY`, `Bearer`, `username`, `displayName` → **0 kết quả**.
   - Kiểm tra dashboard `ops/grafana/dashboard-leetkob-pa05.json` lên đủ 7 ô, bật & diễn tập fire 1 alert trong `ops/grafana/alerts.json` để lấy bằng chứng.

---

## 4. Quy trình Rollback & Diễn tập thực tế (Reviewer: `@vinny2707`)

> **Lưu ý về dữ liệu:** Các migration từ `0009`/`0010` chỉ thêm cột/bảng (`additive`). Nếu quay về commit cũ trước một migration mới:
> - Chỉ chạy `./deploy/rollback.sh <ref>` khi commit cũ vẫn tương thích với schema hiện tại.
> - Nếu commit cũ không tương thích với schema mới, **khôi phục lại bản backup SQL** đã lưu ở Bước 1 trước khi chạy code cũ:
>   ```bash
>   docker compose --env-file deploy/.env -f deploy/compose.yml stop api worker
>   cat ~/backups/<backup-file>.sql | docker compose --env-file deploy/.env -f deploy/compose.yml exec -T postgres psql -U leetkob -d leetkob
>   ```

**Các bước diễn tập rollback & khôi phục bản hiện tại:**
- **Lưu ý tương thích ref đích:**
  - `deploy/rollback.sh` tự sao chép `deploy/deploy.sh` ra file tạm trước khi `git checkout` và dùng `git fetch origin --tags` (lấy mới cả nhánh từ `origin/*` lẫn tags).
  - Nếu lùi về ref cũ **trước T07** (ví dụ `pa4`, chưa có `deploy/deploy.sh` và `GET /version`), `rollback.sh` tự chạy ở chế độ `VERIFY_VERSION=0` (chỉ kiểm tra `/health`).
  - Để diễn tập kiểm chứng trọn vẹn `GET /version` chuyển commit trên VPS: dùng 2 commit **sau khi PR T07 đã merge** (ví dụ `<commit-A>` là commit merge T07, `<commit-B>` là commit kế tiếp trên `develop`):
1. Deploy `<commit-B>`, ghi nhận `curl -fsS https://app.flytest.io.vn/version` đang hiển thị `<commit-B>`.
2. Thực hiện rollback về `<commit-A>`:
   ```bash
   cd ~/leetkob
   ./deploy/rollback.sh <commit-A>
   ```
3. Kiểm chứng `curl -fsS https://app.flytest.io.vn/version` trả đúng `<commit-A>` (và `/health` trả `{"status":"ok"}`), chụp terminal/output làm bằng chứng.
4. Đưa hệ thống trở lại bản `develop` mới nhất (hoặc tag `pa5`):
   ```bash
   ./deploy/rollback.sh develop   # tự resolve sang origin/develop (hoặc truyền tag pa5)
   ```
5. Kiểm tra lại `curl -fsS https://app.flytest.io.vn/version` và mở `/app/` kiểm tra footer hiển thị đúng `shortCommit` & `tag`.

---

## 5. Checklist `ACCESS.md` & Duy trì tới 31/12

- `ACCESS.md` (nằm ở root repo, đã có trong `.gitignore` — **kiểm tra `git status` không hiện file này**) phải đủ:
  - URL deployment (`https://app.flytest.io.vn/app/`) và link Grafana dashboard.
  - Tài khoản `admin`.
  - Tài khoản `TA` lớp 1 và `TA` lớp khác (để chấm T1 / A2).
  - **Hai tài khoản `student` cùng lớp** với TA1 (để chấm A2 appeal bài người khác và kiểm tra cô lập SSE).
  - Tài khoản **Viewer** read-only trên Grafana Cloud.
- Kiểm tra credit Azure VM còn đủ chạy liên tục tới **31/12/2026** và đặt `modelCostCapUsd` hợp lý trên mọi lab demo/load test.
