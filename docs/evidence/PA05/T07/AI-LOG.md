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

## Việc còn lại cho T07 (làm trên VPS)

Phần deploy thật lên VPS, tạo `ACCESS.md` và diễn tập rollback thật với Vượng sẽ ghi bổ sung sau khi chạy trên server.
