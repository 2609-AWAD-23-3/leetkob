# AI log — PA05-T14

## 2026-12-04 — Schema PA05: migration 0010, seed load test, data-model

Tool: Claude Code (desktop app), model Claude Opus 5.5 (`claude-opus-5-5`).
Asked for: Chốt schema database PA05 theo Issue #113 trên nhánh `feat/pa05-t14-database-schema`: migration mới, ràng buộc ở database cho các quy tắc của `classes.md` và `marks-appeals.md`, seed load test, test Postgres, cập nhật `data-model.md`. Sau review, thêm các ràng buộc còn thiếu và ghi lại quyết định.
Kept:

- Không bảng `marks` hay `deductions`: điểm, khoản trừ, khoản đã gỡ và hạn appeal tính từ `verdicts`, `appeals`, `mark_events`, `publications` để không lưu một dữ liệu ở hai nơi.
- Vượng chọn có trigger khoá review sau Publish và trigger chặn reopen appeal, sau khi so sánh với phương án chỉ kiểm ở API.
- Điểm dùng `numeric` kèm `CHECK scale() <= 2`, không dùng `numeric(4,2)` vì kiểu đó làm tròn âm thầm.
- Seed 80 tài khoản tách thành file riêng, không đổi seed deploy 5 tài khoản đang dùng cho PA03/PA04; dùng lại hàm đọc mật khẩu của seed deploy.
- Mã mời của lớp seed do database sinh, không ghi trong repo.
  Changed:
- Thêm `0010_pa05_classes_appeals_marks`, `load-accounts.ts`, `scripts/seed-load.mjs`, lệnh `db:seed:load`, hai file test, mục 0 của `data-model.md`, evidence này.
- Sau review: thêm trigger `mark_events_insert`, `publications_final`, `review_decisions_history`; trigger khoá `verdicts` đổi từ liệt kê cột sang so sánh cả dòng trừ `review_input_fingerprint`; seed nhớ kết quả kiểm scrypt theo từng hash để không kiểm lại 81 lần khi đổi mật khẩu; ghi quyết định không kiểm hạn appeal 7 ngày ở database.
  Rejected:
- Đánh số `0009` cho T14: số này đã dùng ở PR #118 (T06).
- Chặn `TRUNCATE` trên `mark_events`: làm hỏng `reset()` của Store trong test.
- Trigger chặn cả `INSERT` vào `verdicts` sau Publish: contract `review-queue.md` cho job cũ của bài đã bị thay chạy xong sau Publish.
- Kiểm hạn appeal bằng `now()` của Postgres: khác đồng hồ có thể tiêm của Store, test sẽ không xác định.
  Mistakes caught:
- Bản đầu `seedLoadAccounts` có logic kiểm mật khẩu khó đọc; viết lại trước khi chạy test.
- Lần chạy test đỏ đầu tiên fail toàn bộ vì Docker Desktop đã tắt (`ECONNREFUSED`), không phải do code; bật lại rồi chạy lại.
- Một lần che đường dẫn máy trong log bằng regex viết qua heredoc bị shell nuốt dấu `\`; viết lại script bằng file.
  By hand: Vượng chốt các quyết định schema (trigger, seed riêng, không lưu điểm) và gửi review. Assistant đọc contract và code store, viết migration, seed, test, tài liệu và chạy kiểm tra.
  Checks: xem [README.md](README.md). `npm run test:db` 141/141 trên PostgreSQL 17.11 local; gỡ 7 trigger thì 9 test fail.
