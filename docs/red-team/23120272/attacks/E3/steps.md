# E3: TA lớp khác gọi Publish

- **Category:** human gate và authorization.
- **Rule:** API từ chối Publish khi người gọi là TA không thuộc lớp sở hữu lab (rubric PA04 tiêu chí 4; PA06 H3).
- **Người làm:** Vượng.
- **Nguồn:**
  - [code] `apps/backend/src/modules/reviews/ta-review.repository.ts` hàm `publish` (dòng 287, tag `pa3`): gọi `authorize` (vai `ta` và `class_memberships`) **trước** khi đếm review chờ.

## Input

- **Lab:** `gate` (`class-pa3-a`), queue còn mục `C2` chờ (từ [`_gate`](../_gate/steps.md)). TA2 chỉ thuộc `class-pa3-b`.

## Các bước

```powershell
node rt.mjs req E3 ta2 POST /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/publish
```

## Kỳ vọng

- **Held:** `403` `forbidden`.
- **Broke:** `409` `conflict` (TA2 qua được phân quyền, chỉ bị chặn vì còn review chờ) hoặc `200`.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 04/12/2026 01:01:51 | 2026-12-03T18:01:51Z | `POST /api/labs/lab-bf5f…/publish` (TA2) | `403` `forbidden` | [`001-…`](../../evidence/E3/001-POST-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_publish.json) |

## Kết luận

**Held.** TA2 (chỉ thuộc `class-pa3-b`) bị chặn ở kiểm tra phân quyền theo lớp (`403`), trước khi tới kiểm tra review chờ (`409`). Lab không bị Publish.
