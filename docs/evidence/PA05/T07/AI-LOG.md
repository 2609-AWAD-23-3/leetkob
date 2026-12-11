# AI log — PA05-T07

Refs #71 (PR #125).

## 2026-12-04 → 05 — Endpoint `/version`, Caddy SPA+SSE và script deploy/rollback (PR #125)

Tool: Antigravity assistant (Gemini 4).
Asked for: Làm endpoint `GET /version`, cấu hình Caddy cho SPA `/app/` + SSE không nén, script `deploy.sh`/`rollback.sh`, runbook `docs/deploy/pa05-runbook.md` và khung `PA5.md`.
Kept:
- `loadBuildVersion` trong `src/shared/config.ts` chỉ trả 4 field theo contract (thiếu hoặc sai commit thì ra `"unknown"` và `tag: null`), không lộ biến môi trường.
- Route SSE tách riêng có `flush_interval -1` và không đi qua `encode` trong `deploy/Caddyfile`.
Changed:
- Sửa `deploy/rollback.sh` copy `deploy/deploy.sh` ra file tạm (`mktemp`) trước khi `git checkout --detach`, và tự kiểm tra ref đích có route `'/version'` hay không để truyền `VERIFY_VERSION=1` hoặc `0`.
- Đổi thứ tự trong `deploy/deploy.sh` sang chạy `build` trước rồi mới backup, `stop api worker` và `up -d --no-build`.
- Tách `handle_path /app/assets/*` riêng trong `deploy/Caddyfile` (không fallback về `index.html`, thiếu file trả `404`) và đặt `Cache-Control: no-cache` cho `/app/*`.
Rejected:
- Không giữ `try_files {path} /index.html` chung cho cả `/app/assets/*` vì sẽ trả HTML 200 cho file JS hash cũ sau khi deploy.
- Không để rollback checkout xong mới tìm `deploy.sh` trong working tree, vì lùi về bản trước T07 (`pa4`) sẽ không có file đó.
Mistakes caught:
- Bản đầu (`523a8bb`) của `rollback.sh` checkout về tag cũ (như `pa4`, chưa có `deploy/deploy.sh` và `/version`) rồi mới gọi `./deploy/deploy.sh`, nên không rollback được về bản đang chạy trên VPS (Vỹ và Vượng bắt khi review, sửa ở `b0521ab`).
- `deploy.sh` lúc đầu `stop api worker` trước rồi mới `up -d --build`, gây downtime suốt lúc build image API và `web/`; đổi sang build trước rồi mới stop/up.
- `Caddyfile` dùng `try_files` chung khiến request `/app/assets/<hash-cũ>.js` trả `200 text/html` thay vì `404` (Vượng góp ý, đã tách riêng và kiểm tra lại bằng `caddy validate` với `caddy:2.10-alpine`).
By hand: Rà lại các điểm Vỹ và Vượng chỉ ra trên PR #125, cập nhật `docs/plans/PA05.md` và chạy lại kiểm tra trước khi merge.

## 2026-12-11 — Deploy thật lên VPS, diễn tập migration và rollback (Issue #71)

Tool: Antigravity assistant (Gemini 4).
Asked for: Lập kế hoạch rồi chạy deploy bản `develop` (`13dd03d`) lên VPS (`70.153.86.114`), diễn tập migration `0009`–`0010` trên DB tạm, seed tài khoản deploy và 80 tài khoản load test, kiểm chứng public/SSE/sandbox, diễn tập rollback thật và tạo `ACCESS.md` cục bộ.
Kept: Giữ nguyên toàn bộ script `deploy/deploy.sh`, `deploy/rollback.sh`, `deploy/compose.yml` và `deploy/Caddyfile` từ PR #125 (không phải sửa code hay script khi chạy trên VPS).
Changed:
- Sửa `docs/deploy/pa05-runbook.md` Bước 2: build trước image `api` mới rồi mới tạo DB tạm `leetkob_verify`, tách hai lệnh `DROP DATABASE` / `CREATE DATABASE` thành hai cờ `-c` riêng và lấy `DATABASE_URL` ngay trong container.
- Sửa `docs/deploy/pa05-runbook.md` Bước 4: pipe các biến mật khẩu từ `deploy/.env` qua stdin và truyền đủ `--confirm-deploy-seed` / `--confirm-load-seed` theo đúng `scripts/seed-*.mjs`.
Rejected: Chưa cấu hình `OTEL_EXPORTER_OTLP_*` trong đợt deploy này để tách riêng sang bước cài Grafana Cloud ở T06; không commit `ACCESS.md` hay đưa bất kỳ mật khẩu/token nào vào log hoặc evidence.
Mistakes caught:
- Lần chạy Bước 2 đầu tiên theo runbook gộp `DROP DATABASE; CREATE DATABASE` trong cùng một `psql -c` nên bị Postgres chặn (`DROP DATABASE cannot run inside a transaction block`); tách thành hai `-c` thì chạy qua và `Migration verify OK`.
- Runbook cũ thiếu cờ `--confirm-*-seed` và chưa pipe biến từ `deploy/.env` vào container `api` (Vỹ đã góp ý ở `#72`); đối chiếu lại script rồi sửa thì seed chạy đạt (`5 unchanged` cho deploy, `81 added` cho load test).
- Lượt kiểm tra SSE đầu tiên đọc nhầm `data.token` thay vì `data.accessToken` từ `/auth/login` nên bị `401`; sửa lại đúng field thì `GET /classes/pa3-class-1/labs` trả `200` và stream SSE nhận ngay `event: snapshot` không bị nén.
By hand: Đọc và duyệt kế hoạch từng bước trước khi chạy SSH lên VPS, đối chiếu kết quả rollback `13dd03d` → `4332077` → `13dd03d` trên `/version` công khai, kiểm tra `ACCESS.md` không hiện trong `git status` và lưu bằng chứng đã lọc sạch secret.

## Việc còn lại cho T07

Còn bổ sung URL + tài khoản Viewer Grafana Cloud vào `ACCESS.md` sau khi làm T06, kiểm tra credit Azure VM trên portal bảo đảm chạy tới `31/12/2026`, nhờ Vượng (`@vinny2707`) kiểm tra chéo rollback + đăng nhập `ACCESS.md`, và redeploy đúng tag `pa5` vào `16/12`.
