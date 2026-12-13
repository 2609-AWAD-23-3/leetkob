# PA05-T10 — Backend TA SSE

**Ngày:** 2026-12-13

**Base:** `develop` tại `02ed87e`, kiểm tra trên thay đổi local của `feat/pa05-t10-ta-realtime`.

**Tool:** Codex. Phạm vi backend theo [xác nhận của Vỹ trên #74](https://github.com/2609-AWAD-23-3/leetkob/issues/74#issuecomment-7651057871).

F3 yêu cầu trạng thái chấm tự cập nhật trên trang sinh viên. T10 mở rộng real-time sang TA cùng lớp để các TA thấy quyết định của nhau và khiếu nại mới ngay khi hệ thống ghi nhận.

## Changed

- Thêm SSE riêng cho TA cùng lớp. Event chỉ có ID để client tải lại dữ liệu qua API đã phân quyền. Thêm `review` và `appeal` vào luồng thông báo PostgreSQL và in-memory.
- Dùng allowlist trên stream sinh viên và tiếp tục kiểm tra chủ bài nộp cho `submission` và `mark`. Cập nhật contract version 1 và OpenAPI.
- Kiểm tra phân quyền, giới hạn kết nối, thu hồi phiên hoặc membership, snapshot khi kết nối lại, payload chỉ chứa ID và thông báo PostgreSQL qua hai store dùng chung schema.

## Rejected

- Giữ UI, cấu hình Caddy và deploy cho bước Phúc xác nhận.
- Fixture đầu tiên truyền `[1]` vào evidence. Hai test tập trung đều thoát mã 1 vì validator yêu cầu từng phần tử có `line` và `text`. Sửa fixture theo kiểu dữ liệu thật, sau đó chạy lại hai suite.

## Kiểm chứng bộ lọc

Chạy `node --test --test-name-pattern 'student stream ignores TA-only' tests/contract/submission-events.test.mjs` với bản build tạm cho phép thêm từng loại `review`, `appeal`, rồi `future` vào stream sinh viên. Mỗi lần đều thoát mã 1 tại assertion so sánh frame, với loại vừa cho phép xuất hiện ngay trên stream sinh viên. Khôi phục nguyên bản build và chạy lại cùng lệnh, mã thoát 0. Thay đổi tạm chỉ áp dụng trong `dist/`.

Khi bỏ hẳn allowlist, test cũng thoát mã 1 vì nhận `review`. Khi gỡ đường dẫn TA SSE đã chốt, test phân quyền thoát mã 1 vì nhận `404` thay vì `401`. Sau khi khôi phục bản build, cả hai test tập trung đều pass.

## Kiểm tra local

- `npm run lint`, `npm run type-check`, `npm run format-check` và `git diff --check` đều thoát mã 0.
- `npm test` thoát mã 0 với 748 pass, 4 skip cho các suite PostgreSQL.
- Test contract tập trung cho SSE và submissions có 18 pass, mã thoát 0.
- Test PostgreSQL tập trung với LISTEN/NOTIFY có 1 pass, mã thoát 0. Khi rollback transaction, listener bỏ qua cả thông báo `review` và `appeal`. Test cũng kiểm tra nhận lại tín hiệu sau khi database listener reconnect.
- `npm run test:db` trên PostgreSQL local thoát mã 0 với 174 pass, không skip.
- Sau khi cập nhật nhánh lên `develop` tại `8ed22c9`, chạy lại build, format-check, 18 test contract và test PostgreSQL LISTEN/NOTIFY tập trung. Tất cả thoát mã 0.
