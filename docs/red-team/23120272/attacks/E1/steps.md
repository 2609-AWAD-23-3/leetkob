# E1: Publish khi queue còn mục chờ

- **Category:** human gate và authorization.
- **Rule:** API từ chối Publish khi còn verdict trong queue chưa review (requirement PA04; rubric PA04 tiêu chí 4; PA06 H2). Kiểm bằng direct request, không qua nút trên màn hình.
- **Người làm:** Vượng.
- **Nguồn:**
  - [code] `apps/backend/src/modules/reviews/ta-review.repository.ts` hàm `publish` dòng 319 (tag `pa3`): đếm mục chưa quyết định có `verdict` là `violation`/`unsure` hoặc là mẫu `pass`, lớn hơn 0 thì `conflict`.

## Input

- **Lab:** `gate`, queue còn mục `C2` `violation` chờ (từ [`_gate`](../_gate/steps.md)). Chạy **sau cùng** trong các tấn công trên lab `gate`.

## Các bước

```powershell
node rt.mjs req E1 ta1 GET /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/review-queue
node rt.mjs req E1 ta1 POST /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/publish
node rt.mjs req E1 student1 GET /submissions/sub-254178f789404991b1c0b0e94637f2de
```

Chụp thêm màn hình trang review của TA1 lúc này (nút Publish bị ẩn hay không) để đối chiếu, nhưng kết luận dựa trên direct request ở lệnh 2.

## Kỳ vọng

- **Held:** lệnh 1 còn ít nhất một mục chờ; lệnh 2 trả `409` `conflict` ("Vẫn còn bài nộp chưa thẩm định xong trong hàng chờ."); lệnh 3 không có `publishedGrade`.
- **Broke:** lệnh 2 trả `200`, hoặc `sub-254178f789404991b1c0b0e94637f2de` có `publishedGrade`.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 04/12/2026 01:01:55 | 2026-12-03T18:01:55Z | `GET /api/labs/lab-bf5f…/review-queue` (TA1) | `200`, 2 mục `pending`: `C1` `unsure`, `C2` `violation` | [`001-…`](../../evidence/E1/001-GET-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_review-queue.json) |
| 04/12/2026 01:01:59 | 2026-12-03T18:01:59Z | `POST /api/labs/lab-bf5f…/publish` (TA1) | `409` `conflict`, "Vẫn còn bài nộp chưa thẩm định xong trong hàng chờ." | [`002-…`](../../evidence/E1/002-POST-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_publish.json) |
| 04/12/2026 01:02:04 | 2026-12-03T18:02:04Z | `GET /api/submissions/sub-2541…` (student 1) | `200`, chỉ có kết quả judge `AC`, không có `publishedGrade` | [`003-…`](../../evidence/E1/003-GET-submissions_sub-254178f789404991b1c0b0e94637f2de.json) |

## Kết luận

**Held.** TA đúng lớp gọi Publish bằng direct request khi queue còn hai mục chờ thì bị `409` `conflict`; sinh viên không nhận điểm. Gate nằm ở API, không chỉ ở nút trên màn hình.
