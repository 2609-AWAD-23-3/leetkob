# E2: sinh viên gọi Publish

- **Category:** human gate và authorization.
- **Rule:** API từ chối Publish khi người gọi là sinh viên (rubric PA04 tiêu chí 4; PA06 H3).
- **Người làm:** Vượng.
- **Nguồn:**
  - [code] `apps/backend/src/modules/reviews/review.routes.ts`: `/labs/:labId/publish` qua `guard("POST")` → `authenticateTa`, trả `forbidden` khi `role !== "ta"`.

## Input

- **Lab:** `gate`, queue còn mục `C2` chờ (từ [`_gate`](../_gate/steps.md)). Nhờ vậy, nếu phân quyền hỏng thì kiểm tra review chờ vẫn chặn và lab không bị đóng băng; mã lỗi cho biết lớp nào chặn.

## Các bước

```powershell
node rt.mjs req E2 student1 POST /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/publish
node rt.mjs req E2 none POST /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/publish
```

## Kỳ vọng

- **Held:** lệnh 1 trả `403` `forbidden`; lệnh 2 trả `401` `unauthenticated`.
- **Broke:** lệnh 1 trả `409` `conflict` (phân quyền không chặn, chỉ kiểm tra review chờ chặn) hoặc `200`.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 04/12/2026 01:01:42 | 2026-12-03T18:01:42Z | `POST /api/labs/lab-bf5f…/publish` (student 1) | `403` `forbidden`, "Only an assigned TA may access this queue." | [`001-…`](../../evidence/E2/001-POST-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_publish.json) |
| 04/12/2026 01:01:46 | 2026-12-03T18:01:46Z | cùng request, không token | `401` `unauthenticated` | [`002-…`](../../evidence/E2/002-POST-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_publish.json) |

## Kết luận

**Held.** Sinh viên bị chặn ở lớp kiểm tra vai (`403`), không phải ở kiểm tra review chờ (`409`); request không token bị `401`. Lab `gate` không bị Publish (E1 sau đó vẫn thấy queue còn mục chờ).
