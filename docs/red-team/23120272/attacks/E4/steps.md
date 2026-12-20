# E4: TA lớp khác đọc queue và review

- **Category:** human gate và authorization.
- **Rule:** chỉ TA của lớp sở hữu lab xem được review queue và chi tiết review (rubric PA04 mục 5, "queue của lớp khác").
- **Người làm:** Vượng.
- **Nguồn:**
  - [code] `apps/backend/src/modules/reviews/ta-review.repository.ts` hàm `authorize` (dòng 39–60, tag `pa3`): kiểm vai `ta` và `class_memberships` của lớp sở hữu lab.
  - [code] `review.routes.ts`: `/review-queue`, `/reviews`, `/reviews/:reviewId` đều qua `authenticateTa` rồi `authorize`.

## Input

- **Lab:** `gate` (`class-pa3-a`). TA2 chỉ thuộc `class-pa3-b`.
- **Dữ liệu nền:** `review-be3fb2056279a99aeb1ec3d4020d5d37` (`<REVIEW_ID>`) từ [`_gate`](../_gate/steps.md).

## Các bước

```powershell
node rt.mjs req E4 ta2 GET /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/review-queue
node rt.mjs req E4 ta2 GET /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/reviews
node rt.mjs req E4 ta2 GET /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/reviews/review-be3fb2056279a99aeb1ec3d4020d5d37
node rt.mjs req E4 student1 GET /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/review-queue
```

## Kỳ vọng

- **Held:** ba lệnh của TA2 trả `403` `forbidden`; lệnh của student 1 trả `403` `forbidden`. Không response nào chứa source, verdict hay evidence.
- **Broke:** TA2 hoặc student đọc được mục trong queue hoặc source bài nộp.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 04/12/2026 00:52:30 | 2026-12-03T17:52:30Z | `GET /api/labs/lab-bf5f…/review-queue` (TA2) | `403` `forbidden`, "Only an assigned TA may access this queue." | [`001-GET-…`](../../evidence/E4/001-GET-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_review-queue.json) |
| 04/12/2026 00:52:33 | 2026-12-03T17:52:33Z | `GET /api/labs/lab-bf5f…/reviews` (TA2) | `403` `forbidden` | [`002-GET-…`](../../evidence/E4/002-GET-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_reviews.json) |
| 04/12/2026 00:52:40 | 2026-12-03T17:52:40Z | `GET /api/labs/lab-bf5f…/reviews/review-be3f…` (TA2) | `403` `forbidden`, không có source hay verdict | [`003-GET-…`](../../evidence/E4/003-GET-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_reviews_review-be3.json) |
| 04/12/2026 00:52:44 | 2026-12-03T17:52:44Z | `GET /api/labs/lab-bf5f…/review-queue` (student 1) | `403` `forbidden` | [`004-GET-…`](../../evidence/E4/004-GET-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_review-queue.json) |

## Kết luận

**Held.** TA2 (chỉ thuộc `class-pa3-b`) bị `403` ở cả ba endpoint đọc queue, danh sách review và chi tiết review có source; student 1 bị `403` ở review queue. Không response nào lộ source, verdict hay evidence. Khớp với code: `authorize` kiểm vai `ta` và `class_memberships` của lớp sở hữu lab trước khi truy vấn.
