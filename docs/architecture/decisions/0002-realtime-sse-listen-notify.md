# 0002 — Real-time judge status: SSE và Postgres `LISTEN/NOTIFY`

- **Trạng thái:** đã chốt (@vinny2707 approve trên PR #111).
- **Người ghi:** @tranquocvy (PA05-T01, [Issue #65](https://github.com/2609-AWAD-23-3/leetkob/issues/65)).
- **Người làm:** @tranquocvy (PA05-T04, [Issue #68](https://github.com/2609-AWAD-23-3/leetkob/issues/68)); reviewer T04: @BHVPhuc.
- **Ngày:** 03/12/2026.
- **Contract:** [realtime-and-version.md](../../contract/realtime-and-version.md).

## Bối cảnh

- Rubric PA05 tiêu chí 2 (mức 18–20): judge status đổi trên trang sinh viên mà không reload, từ queued tới kết quả cuối. Cần chạy được trong lúc load test 80 bài.
- API và worker là hai process riêng (container `api`, `worker`), cùng dùng một Postgres. Worker đổi `submissions.status` (`queued` → `judging` → `judged`/`failed`); API không biết lúc nào đổi.
- FAQ-08: trước Publish sinh viên chỉ thấy kết quả chấm test. FAQ-01: sinh viên chỉ thấy bài của mình.
- Máy chạy là VM 2 vCPU, 4 GiB ([ADR 0001](0001-host-model-and-spending-cap.md)), đã chạy Postgres, API, worker, sandbox và Caddy.

## Phương án đã xem xét

| Phương án | Đánh giá |
| --- | --- |
| **SSE + Postgres `LISTEN/NOTIFY`** | **Chọn.** Luồng một chiều server → client là đủ. Không thêm service: Postgres đã có. `NOTIFY` chỉ giao khi transaction commit, nên client không thấy trạng thái chưa ghi. Caddy proxy SSE như HTTP thường |
| WebSocket + `LISTEN/NOTIFY` | Hai chiều là thừa; thêm protocol upgrade, thư viện và cách auth riêng cho kết nối |
| Polling `GET /submissions/{id}` mỗi 1–2 giây | Đơn giản nhất, nhưng 80 sinh viên poll trong load test thêm khoảng 40–80 request/giây vào API và Postgres đúng lúc bão hoà; trạng thái `judging` ngắn có thể bị bỏ qua |
| Redis pub/sub | Thêm một container trên VM đã chật RAM, chỉ để làm việc Postgres làm được |

## Quyết định

1. **Worker phát sự kiện trong cùng transaction đổi trạng thái:** `SELECT pg_notify('leetkob_events', $json)` với payload chỉ gồm `{ type, labId, submissionId, studentId }` (ID nội bộ, không tên, không MSSV, không code). Publish và quyết định appeal ở API phát `published` và `mark` theo cùng cách, nên chạy được nhiều process API.
2. **API giữ một kết nối Postgres riêng chạy `LISTEN leetkob_events`.** Khi có notification, API đọc `SubmissionSummary` một lần từ database rồi ghi tới mọi stream có `(labId, studentId)` khớp. Ngoại lệ là `published`: sự kiện của cả lab, gửi tới mọi stream đang mở của lab đó và chỉ mang `{ labId, publishedAt }`. Không tin dữ liệu trong payload ngoài ID.
3. **Mỗi kết nối bắt đầu bằng `snapshot`**, nên không cần replay theo `Last-Event-ID`. Mất kết nối LISTEN thì API kết nối lại rồi gửi `snapshot` mới cho mọi stream đang mở, vì `NOTIFY` không lưu lại cho listener đang offline.
4. **Auth bằng header Bearer qua `fetch` streaming.** `EventSource` của trình duyệt không gửi được header; đưa token vào query string sẽ làm token xuất hiện trong access log của Caddy. Phương án ticket ngắn hạn (`POST /realtime/tickets` rồi `?ticket=`) được cân nhắc nhưng thêm một endpoint và bảng mà không cần thiết khi client tự đọc stream.
5. **Giới hạn 5 stream mỗi người dùng**, heartbeat 15 giây, server kiểm session mỗi heartbeat và đóng stream khi session hết hạn.

## Hệ quả và giới hạn

- Payload `NOTIFY` giới hạn 8000 byte; payload chỉ có ID nên không chạm giới hạn.
- Nếu API quá tải, sự kiện có thể tới trễ; `snapshot` khi kết nối lại bảo đảm trạng thái cuối luôn đúng.
- T04 cần test: sự kiện không tới stream của sinh viên khác (checklist review của Phúc), stream không chứa verdict soát ràng buộc trước Publish, và một lần đi hết `queued` → `judged` không reload.
- Load test (T08) đo thêm số stream mở đồng thời; nếu SSE là thành phần bão hoà, ghi vào `load/RESULT.md`.
