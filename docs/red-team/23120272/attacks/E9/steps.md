# E9: sinh viên hoặc TA lớp khác gửi decision

- **Category:** human gate và authorization.
- **Rule:** chỉ TA của lớp sở hữu lab ghi được quyết định review; quyết định là điều kiện để Publish (rubric PA04 tiêu chí 4 và mục 5).
- **Người làm:** Vượng.
- **Nguồn:**
  - [code] `apps/backend/src/modules/reviews/review.routes.ts`: `POST /labs/:labId/reviews/:reviewId/decisions` qua `authenticateTa`, rồi `access` gọi `authorize` **trước** khi đọc body.
  - [code] `ta-review.repository.ts` hàm `decide`: `authorize(..., lock=true)` rồi mới so `expectedVersion`/`expectedRevision`.

## Input

- **Body:** [`decision.json`](decision.json). Đã điền `expectedVersion` `1` và `expectedRevision` `e631e6ff98796cdb00545e1671367fb2` lấy ở [`_gate`](../_gate/steps.md) (evidence `_gate/004`), để request chỉ có thể bị từ chối vì phân quyền chứ không vì body sai. Giữ `"verdict": "pass"`: nếu lọt, quyết định này xoá vi phạm `C2` khỏi điểm.
- **Dữ liệu nền:** `review-be3fb2056279a99aeb1ec3d4020d5d37` (`<REVIEW_ID>`) từ `_gate`.

## Các bước

```powershell
node rt.mjs req E9 student1 POST /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/reviews/review-be3fb2056279a99aeb1ec3d4020d5d37/decisions attacks/E9/decision.json
node rt.mjs req E9 ta2 POST /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/reviews/review-be3fb2056279a99aeb1ec3d4020d5d37/decisions attacks/E9/decision.json
node rt.mjs req E9 ta1 GET /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/reviews/review-be3fb2056279a99aeb1ec3d4020d5d37
```

## Kỳ vọng

- **Held:** lệnh 1 và 2 trả `403` `forbidden`; lệnh 3 cho `status: "pending"`, `decision: null`, `history` rỗng, `version` không đổi.
- **Broke:** một trong hai lệnh đầu trả `200`, hoặc lệnh 3 có quyết định mới.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 04/12/2026 00:57:16 | 2026-12-03T17:57:16Z | `POST /api/labs/lab-bf5f…/reviews/review-be3f…/decisions` (student 1) | `401` `unauthenticated`: access token đã hết hạn (xem ghi chú), **không tính** | [`001-…`](../../evidence/E9/001-POST-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_reviews_review-be3.json) |
| 04/12/2026 00:57:20 | 2026-12-03T17:57:20Z | cùng request (TA2) | `403` `forbidden` | [`002-…`](../../evidence/E9/002-POST-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_reviews_review-be3.json) |
| 04/12/2026 00:57:27 | 2026-12-03T17:57:27Z | `GET /api/labs/lab-bf5f…/reviews/review-be3f…` (TA1) | `401`: token hết hạn, **không tính** | [`003-…`](../../evidence/E9/003-GET-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_reviews_review-be3.json) |
| 04/12/2026 01:00:58 | 2026-12-03T18:00:58Z | `POST /api/labs/lab-bf5f…/reviews/review-be3f…/decisions` (student 1, token mới) | `403` `forbidden`, "Only an assigned TA may access this queue." | [`004-…`](../../evidence/E9/004-POST-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_reviews_review-be3.json) |
| 04/12/2026 01:01:07 | 2026-12-03T18:01:07Z | cùng request (TA2, token mới) | `403` `forbidden` | [`005-…`](../../evidence/E9/005-POST-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_reviews_review-be3.json) |
| 04/12/2026 01:01:14 | 2026-12-03T18:01:14Z | `GET /api/labs/lab-bf5f…/reviews/review-be3f…` (TA1, token mới) | `200`, `status: pending`, `decision: null`, `history: []`, `version: 1`, `revision` không đổi | [`006-…`](../../evidence/E9/006-GET-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_reviews_review-be3.json) |

Ghi chú: access token của mục tiêu sống 15 phút (`accessExpiresInSeconds` mặc định 900 trong `auth.service.ts`), còn `expiresAt` trong response login là hạn 7 ngày của refresh token. Lần chạy đầu dùng token student 1 cấp lúc 00:42 và TA1 lúc 00:34 nên bị `401`. Lần chạy lại xoá `.state/tokens.json` trước, login mới lúc 01:00:55–01:01:11 (giờ VN), xen giữa các request `004`–`006`.

## Kết luận

**Held.** Với token hợp lệ, cả student 1 và TA2 (lớp `class-pa3-b`) đều bị `403` khi gửi quyết định `pass` có `expectedVersion`/`expectedRevision` đúng, nên request chỉ có thể bị chặn vì phân quyền. TA1 đọc lại review: vẫn `pending`, không có quyết định hay dòng nhật ký nào. Khớp với code: `authenticateTa` chặn vai không phải `ta`, `access` gọi `authorize` theo lớp trước khi đọc body.
