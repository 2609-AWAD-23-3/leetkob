# Evidence — PA05-T07: Deploy `pa5` lên VPS, Migration Dry-Run & Rollback

Issue [#71](https://github.com/2609-AWAD-23-3/leetkob/issues/71) (kèm diễn tập migration trên bản sao dữ liệu cho T14 [#113](https://github.com/2609-AWAD-23-3/leetkob/issues/113)). Thực hiện: Phúc (`@BHVPhuc`). Reviewer: Vượng (`@vinny2707`). Runbook: [docs/deploy/pa05-runbook.md](../../../deploy/pa05-runbook.md).

## 1. Thông tin triển khai

- **Mục tiêu:** Nâng cấp VPS Azure (`70.153.86.114`, `https://app.flytest.io.vn`) từ bản PA04 (`8a27e0eba0d6d585db0bb8511349f115112cac13`) lên bản preview PA05 trên `origin/develop` (`13dd03def285c3e10e37721d61e31bbf752d5665`) ngày `2026-12-11` (trước khi gắn tag chốt `pa5` vào `16/12`).
- **Tài nguyên máy chủ trước khi deploy:** `54 GB` đĩa trống (`13%` used), `3.8 GiB` RAM, image `leetkob-sandbox:pa03` (`cdee82cedd61`) có sẵn.
- **Bí mật & tài khoản (`ACCESS.md`):** Đã thêm `DEPLOY_LOAD_PASSWORD` (24 ký tự, `chmod 600`) vào `~/leetkob/deploy/.env` trên VPS và tạo `ACCESS.md` cục bộ (nằm trong `.gitignore`, không commit). Phần Viewer Grafana Cloud sẽ bổ sung vào `ACCESS.md` ở T06.

## 2. Diễn tập Migration `0009`–`0010` trên bản sao dữ liệu thật (`leetkob_verify`)

- **Bản backup PA04 đầu vào:** `/home/deploy/backups/pre-pa05-20261211T073153Z.sql` (`909,009` bytes).
- **Cách thử:** Build trước image `api` mới (`13dd03d`), nạp bản dump PA04 vào database tạm `leetkob_verify`, chạy `createPostgresStore` để áp `0009_jobs_trace_context` và `0010_pa05_classes_appeals_marks`, đối chiếu số dòng dữ liệu cũ rồi `DROP DATABASE leetskob_verify`.

| Bảng / Hạng mục | Trước migration (`leetkob_verify`) | Sau migration (`leetkob_verify`) |
| --- | ---: | ---: |
| `schema_migrations` | 8 | 10 (`0001_init` .. `0010_pa05_classes_appeals_marks`) |
| `users` | 5 | 5 |
| `classes` | 2 | 2 |
| `labs` | 20 | 20 |
| `submissions` | 75 | 75 |
| `verdicts` | 118 | 118 |

- Kết quả `createPostgresStore`: `Migration verify OK`.
- Bảng mới kiểm tra trong `information_schema.tables`: `appeals`, `mark_events`.
- Cột mới kiểm tra trong `information_schema.columns`: `classes.invite_code`, `jobs.trace_context`.
- Dọn dẹp: `DROP DATABASE leetskob_verify` thành công.

## 3. Deploy một lệnh & Seed tài khoản

- **Deploy `./deploy/deploy.sh`:**
  - Backup trước deploy: `/home/deploy/backups/backup-20261211T073349Z-13dd03d.sql`.
  - Xác thực nội bộ container: `Verified API /health (verifyVersion=1, commit=13dd03def285c3e10e37721d61e31bbf752d5665, tag=null, builtAt=2026-12-11T07:33:19Z)`.
  - 4 service (`postgres`, `api`, `worker`, `caddy`) chạy ổn định.
- **Seed 5 tài khoản deploy (`seed-deploy.mjs --confirm-deploy-seed`):**
  - `Deploy accounts: 0 added, 0 passwords updated, 5 unchanged.` (`pa3.admin`, `pa3.ta1`, `pa3.ta2`, `pa3.student1`, `pa3.student2`).
- **Seed 81 tài khoản load test (`seed-load.mjs --confirm-load-seed`):**
  - `Load-test accounts: 81 added, 0 passwords updated, 0 unchanged.` (`pa5-load-class`, `pa5.load.ta`, `pa5.load01`–`pa5.load80`).

## 4. Kiểm chứng Public HTTPS, Auth, SSE, Migrations & Sandbox

```text
GET /health -> HTTP/2 200 {"status":"ok"}
GET /version -> HTTP/2 200 Cache-Control: no-store
  {"commit":"13dd03def285c3e10e37721d61e31bbf752d5665","shortCommit":"13dd03d","tag":null,"builtAt":"2026-12-11T07:35:25Z"}
HEAD /app/ -> HTTP/2 200 Cache-Control: no-cache, Content-Security-Policy: default-src 'self'
GET /app/assets/nonexistent-check.js -> HTTP 404

POST /auth/login:
- pa3.admin    -> HTTP 200 role=admin
- pa3.ta1      -> HTTP 200 role=TA
- pa3.ta2      -> HTTP 200 role=TA
- pa3.student1 -> HTTP 200 role=student
- pa3.student2 -> HTTP 200 role=student
- pa5.load.ta  -> HTTP 200 role=TA

GET /classes/pa3-class-1/labs (pa3.student1) -> HTTP 200, count=20
GET /labs/5076dd90-b4ad-45ff-adc5-ce7e8198d120/submissions/mine/events (SSE):
  HTTP 200, content-type=text/event-stream; charset=utf-8, cache-control=no-store,
  content-encoding=none, x-accel-buffering=no
  SSE first lines: event: snapshot | data: {"labId":"5076dd90-b4ad-45ff-adc5-ce7e8198d120",...}

Postgres schema_migrations: 10 rows (0001_init .. 0010_pa05_classes_appeals_marks, applied 2026-12-11T07:33:54Z)
Sandbox env (docker run --rm --network none --read-only --user 10001:10001 --entrypoint env leetkob-sandbox:pa03):
  PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
  HOSTNAME=8477d87b5433
  HOME=/tmp
  (không có MODEL_API_KEY hay DATABASE_URL)
```

## 5. Diễn tập Rollback thật trên VPS

Hai commit dùng diễn tập đều có schema `0010` giống nhau nên giữ nguyên dữ liệu DB và kiểm chứng được `VERIFY_VERSION=1` qua `GET /version`:

1. **Trạng thái trước rollback:** `GET https://app.flytest.io.vn/version` ➔ `13dd03def285c3e10e37721d61e31bbf752d5665` (`builtAt: 2026-12-11T07:33:19Z`).
2. **Rollback về `4332077` (`./deploy/rollback.sh 4332077`):**
   - Tạo backup `/home/deploy/backups/backup-20261211T073512Z-4332077.sql`.
   - `GET /health` ➔ `{"status":"ok"}`.
   - `GET /version` ➔ `{"commit":"4332077039883d1330966b29b9c711e312a0f182","shortCommit":"4332077","tag":null,"builtAt":"2026-12-11T07:35:10Z"}`.
3. **Khôi phục về `develop` (`./deploy/rollback.sh develop`):**
   - Tạo backup `/home/deploy/backups/backup-20261211T073527Z-13dd03d.sql`.
   - `GET /health` ➔ `{"status":"ok"}`.
   - `GET /version` ➔ `{"commit":"13dd03def285c3e10e37721d61e31bbf752d5665","shortCommit":"13dd03d","tag":null,"builtAt":"2026-12-11T07:35:25Z"}`.
   - `HEAD /app/` ➔ `HTTP/2 200`, `content-security-policy: default-src 'self'`.

## 6. Việc còn lại

- Bổ sung URL Grafana dashboard và tài khoản **Viewer** vào `ACCESS.md` cục bộ sau khi cấu hình Grafana Cloud ở T06 (`#70`).
- Kiểm tra credit Azure VM trên Azure Portal bảo đảm chạy tới `31/12/2026`.
- Vượng (`@vinny2707`) kiểm tra chéo mục review T07 (đăng nhập các tài khoản trong `ACCESS.md`, xác nhận không commit `ACCESS.md`, thử rollback nếu cần).
- Deploy lại đúng commit tag `pa5` và cập nhật `PA5.md` ngày `16/12/2026`.
