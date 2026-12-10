# AI-LOG — PA05-T08

## 2026-12-10 · Issue #72 · Load script 80 submissions, Dockerfile, lần chạy local đầu tiên

- **Tool:** Claude Code (Orca worker), model Claude Opus 5.5 (`claude-opus-5-5`), effort medium.
- **Asked for:** theo Issue #72 và mục T08 của `docs/plans/PA05.md`: viết `load/` (script và `Dockerfile`) chạy chỉ với base URL và credentials; 80 tài khoản, mỗi tài khoản nộp 1 bài vào cùng lab trong 10 giây; retry 429 mà không tạo bài trùng; báo cáo đủ các số của tiêu chí 4; chạy lần đầu trên stack local; viết `load/RESULT.md` dạng nháp; unit test cho phần thuần. Không chạy gì trên production, không commit hay push.
- **Kept:** dùng lại `scripts/seed-load.mjs` (T14) cho 80 sinh viên và TA. Lab do script tạo mới mỗi lần qua API của TA với `Idempotency-Key`, nên không cần seed lab và các lần chạy không lẫn nhau.
- **Kept:** retry dùng một `Idempotency-Key` cho mọi lần thử của một sinh viên. Đây là cơ chế có sẵn của `POST /labs/:labId/submissions`, không thêm cơ chế phía client.
- **Kept:** đọc kết quả qua SSE `.../submissions/mine/events` như web client, poll `GET /submissions/:id` chỉ để dự phòng. Lần chạy local nhận cả 80 kết quả qua SSE.
- **Kept:** số bài tới model đọc từ `GET /labs/:labId/review-items` của TA (`source: model`, trừ `model_off` và `cost_cap`). Chi phí chỉ đọc từ Prometheus khi có URL read-only; không có thì báo `unavailable`.
- **Kept:** thêm bước replay check (gửi lại mỗi request với cùng key, đếm id trả về và số dòng server) để có con số chứng minh retry không tạo bài trùng, vì lần chạy local không gặp 429 thật.
- **Changed:** thêm `load/lib.mjs`, `load/run.mjs`, `load/Dockerfile`, `load/README.md`, `load/RESULT.md`, `tests/unit/load-test.test.mjs` (10 test) và evidence trong thư mục này. Thêm `load` vào script `lint`.
- **Changed:** nhánh đổi từ `origin/main` sang `origin/develop` và đổi tên thành `feat/pa05-t08-load-test`. Worker hỏi lead trước khi đổi, vì `main` chưa có code PA05 (`seed-load.mjs`, API lớp, SSE). Spec ban đầu của lead ghi sai `main`.
- **Changed:** chạy local bằng profile `hard-rules`, vì máy dev không có model key và client model luôn gọi `api.anthropic.com`. Worker nhận một giá trị giữ chỗ cho `MODEL_API_KEY` chỉ để khởi động, không có lần gọi model nào. `RESULT.md` ghi rõ điều này.
- **Rejected:** chế độ `WORKER_ALLOW_SIMULATED_JUDGE` để chạy nhanh. Chế độ đó bỏ qua sandbox, trong khi tiêu chí 4 chỉ cho 0–4 điểm nếu load test chạy khi tắt sandbox.
- **Rejected:** ràng buộc semantic kèm key giả để "thử" đường model. Request sẽ ra mạng tới provider với key không hợp lệ và không chứng minh được gì.
- **Rejected:** lấy chi phí từ ước lượng trong code (`DEFAULT_ESTIMATED_MODEL_CALL_COST_USD`). Đó là số dự trữ budget, không phải chi phí thật.
- **Rejected:** sửa lệnh seed-load trong `docs/deploy/pa05-runbook.md` (thiếu `--confirm-load-seed` và mật khẩu trong container). Tài liệu đó thuộc T07; lệnh đúng ghi ở `load/README.md` và đã báo lead.
- **Mistakes caught:** bản đầu tính "tất cả bài đã có kết quả" bằng số bài đã nhận tại thời điểm đó, nên có thể kết thúc khi còn bài chưa gửi xong. Phát hiện khi đọc lại code trước lần chạy đầu; sửa bằng cờ `burstDone`.
- **Mistakes caught:** lần smoke 2 sinh viên in report xong nhưng process không thoát và bị `timeout 300` giết (exit 124). Nguyên nhân là timer chờ 15 phút còn treo. Sửa bằng `clearTimeout`, chạy lại thì exit 0.
- **By hand:** Vỹ giao task qua Orca, chốt việc đổi nhánh sang `develop`, review diff, sửa định dạng AI-LOG này và commit. Assistant viết script, test và tài liệu, dựng stack local, chạy load test và ghi kết quả. Lần chạy chính thức trên production, screenshot dashboard và commit sửa thành phần bão hòa còn là TODO.

### Kiểm thử

| Lệnh hoặc kịch bản | Kết quả |
| --- | --- |
| `node --test tests/unit/load-test.test.mjs` | Exit 0, 10/10 |
| `npm run test:sandbox` | Exit 0, 16/16 gồm M1–M9 ([sandbox-m1-m9.txt](sandbox-m1-m9.txt)) |
| Lần chạy local, profile `hard-rules` | Exit 0. 80/80 kết quả cuối, 0 trùng, 0 5xx ([local-run-2026-12-09.txt](local-run-2026-12-09.txt)) |
| `npm run lint`, `npm run format-check`, `npm run type-check`, `npm test`, `git diff --check` | Exit 0. `npm test` 735 pass, 0 fail |
