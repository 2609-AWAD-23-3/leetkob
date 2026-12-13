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

## 2026-12-13 — Nối giao diện TA với SSE

- **Tool:** Codex. Nhánh UI từ `develop` tại `bdd0454`, đã có backend #156 và màn sửa lab #155.
- **Changed:** Trang lab của TA dùng bộ đọc SSE chung với sinh viên, gom sự kiện trong 300 ms và tải lại dữ liệu liên quan. `snapshot` và `published` đồng bộ lại trang. Khi reconnect, UI ưu tiên giữ dữ liệu đã tải và vẫn tải lại khi quay về tab. Ca Bài nộp kiểm cửa sổ đã tải được dựng lại theo cursor mới.
- **Rejected:** Lượt nối đầu cập nhật review queue nhưng chưa tải lại nguồn dữ liệu riêng của tab **Mọi verdict**. Đối chiếu code tab thấy nó đọc `/review-items`; đã dùng cùng tín hiệu cập nhật với review queue.
- **Kiểm tra giao diện thật:** Chromium dùng API Fastify local trên fixture in-memory. Tab **Bài nộp** ban đầu rỗng. Sau khi một sinh viên gửi bài qua API (HTTP 201), TA thấy hàng mới và nhãn **Trực tiếp** trên cùng trang, không điều hướng lại. Chạy local, chưa qua Caddy hoặc deployment `pa5`.
- **Removal check:** Trong bản sao tạm, bỏ lời gọi chuyển sự kiện từ stream TA vào lô cập nhật. Test `TA realtime: cập nhật Review queue theo lô` thoát 1 vì chỉ có request review queue ban đầu, thiếu request tải lại sau snapshot. Workspace giữ code có lô cập nhật.
- **Quality checks:** `npm run format-check`, `git diff --check`, `npm --prefix web run lint`, `npm --prefix web run type-check`, `npm --prefix web run build` và `npm run build` đều thoát 0. Vitest chạy `npm --prefix web test -- --maxWorkers=1 --testTimeout=15000` với `TZ=Asia/Ho_Chi_Minh` có 136 test pass. `node --test tests/contract/submission-events.test.mjs` có 7 test pass. Cả hai lệnh test thoát 0.
- **Rà soát UI:** Nhánh đã chứa bản cập nhật font, màu và component dùng chung của Vỹ từ #149 (`2cecfc7`). Đối chiếu `develop` tại `90a967a` cho thấy phần mới sau `bdd0454` chỉ gồm tài liệu T09. Mở rộng `LiveStatus` để màn TA hiện “Đang kết nối” trong lúc chờ `snapshot`, rồi chuyển sang “Trực tiếp”. Test giao diện kiểm tra cả hai trạng thái.

## 2026-12-13 — P2 giữ lượt tải khi SSE đến liên tục

- **Tool:** Codex. Phạm vi theo [review của Phúc trên #157](https://github.com/2609-AWAD-23-3/leetkob/pull/157#pullrequestreview-6320010783) tại `06a4966`.
- **Changed:** Giữ lượt tải đang chạy của bảng Bài nộp và `useResource` trên màn lab TA. Nhiều yêu cầu làm mới trong lúc đó chỉ tạo một lượt kế tiếp. Khi đổi nguồn dữ liệu hoặc rời màn, hủy lượt đang chạy và bỏ lượt chờ. `useResource` bật chế độ này ở các nguồn dữ liệu nhận cập nhật SSE.
- **Rejected:** Cách cũ hủy cả lượt tải đang chạy mỗi khi khóa làm mới đổi. Trong bản sao của `06a4966`, thêm riêng test mới và chạy `npm --prefix web test -- tests/ta-admin.test.tsx -t 'SSE đến nhanh hơn API' --maxWorkers=1 --testTimeout=15000` với `TZ=Asia/Ho_Chi_Minh`. Test thoát 1 vì bảng chưa hiện hàng mới khi lượt tải đầu trả kết quả. Trên bản sửa, cùng lệnh thoát 0. Fixture gửi SSE theo nhịp 400 ms và giữ mỗi phản hồi bằng promise để kiểm tra Bài nộp, Review queue, dữ liệu điểm và số lượt tải kế tiếp.
- **Quality checks:** `npm --prefix web test -- --maxWorkers=1 --testTimeout=15000` với `TZ=Asia/Ho_Chi_Minh` có 137 test pass. Web lint, type-check, build, `npm run format-check` và `git diff --check` thoát 0. Ca P2 chạy với API fixture trong bộ test web.

## 2026-12-13 — Caddy cho stream của TA

- **Tool:** OpenAI Codex.
- **Asked for:** Phúc nhờ nối cấu hình SSE cho TA và triển khai preview từ bản đã merge UI T10.
- **Changed:** Thêm `/labs/*/events` vào matcher `@sse` cùng đường dẫn student. Caddy trả `Valid configuration` khi kiểm tra cấu hình mới bằng container hiện tại.
- **Rejected:** Để SSE của TA đi qua nhánh proxy HTTP dùng chung. Nhánh SSE riêng có `flush_interval -1` và chuyển tiếp stream không qua khối nén.
- **By hand:** Phúc yêu cầu triển khai sau khi Vượng bàn giao trên #74. Codex sửa cấu hình và chạy kiểm tra.
