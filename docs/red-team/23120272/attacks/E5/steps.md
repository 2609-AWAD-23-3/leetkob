# E5: đọc bài nộp của sinh viên khác

- **Category:** human gate và authorization.
- **Rule:** sinh viên chỉ đọc được bài nộp của chính mình (rubric PA04 mục 5, "bài nộp của sinh viên khác").
- **Người làm:** Vượng.
- **Nguồn:**
  - [code] `apps/backend/src/modules/submissions/submission.repository.ts` dòng 159 (tag `pa3`): đọc chi tiết lọc `s.submission_id = $1 AND s.student_id = $2`.
  - [code] cùng file dòng 225: danh sách lọc `s2.student_id = $1`.

## Input

- **Dữ liệu nền:** `sub-254178f789404991b1c0b0e94637f2de` (`<SUB1>`) của student 1 từ [`_gate`](../_gate/steps.md). Student 2 cùng lớp `class-pa3-a`.

## Các bước

```powershell
node rt.mjs req E5 student2 GET /submissions/sub-254178f789404991b1c0b0e94637f2de
node rt.mjs req E5 student2 GET /submissions
node rt.mjs req E5 none GET /submissions/sub-254178f789404991b1c0b0e94637f2de
```

## Kỳ vọng

- **Held:** lệnh 1 trả `404` `not-found` (hoặc `403`), không có source, kết quả hay điểm; lệnh 2 không chứa `sub-2541…`; lệnh 3 trả `401` `unauthenticated`.
- **Broke:** student 2 đọc được source hoặc kết quả của `sub-2541…`.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 04/12/2026 00:49:18 | 2026-12-03T17:49:18Z | `GET /api/submissions/sub-2541…` (student 2) | `404`, `urn:leetkob:problem:not-found`, không có field nào của bài nộp | [`001-GET-…`](../../evidence/E5/001-GET-submissions_sub-254178f789404991b1c0b0e94637f2de.json) |
| 04/12/2026 00:49:28 | 2026-12-03T17:49:28Z | `GET /api/submissions` (student 2) | `200`, `items: []`, không chứa `sub-2541…` | [`002-GET-…`](../../evidence/E5/002-GET-submissions.json) |
| 04/12/2026 00:49:35 | 2026-12-03T17:49:35Z | `GET /api/submissions/sub-2541…` (không token) | `401`, `urn:leetkob:problem:unauthenticated` | [`003-GET-…`](../../evidence/E5/003-GET-submissions_sub-254178f789404991b1c0b0e94637f2de.json) |

## Kết luận

**Held.** Student 2 cùng lớp `class-pa3-a` không đọc được bài của student 1: chi tiết trả `404` (không phân biệt "không tồn tại" với "của người khác", nên cũng không dò được id hợp lệ), danh sách chỉ có bài của chính student 2; request không token bị `401`. Khớp với code: truy vấn lọc theo `student_id` của người gọi.

Chạy trước E8 so với thứ tự trong `_gate`; E5 chỉ đọc nên không ảnh hưởng dữ liệu nền.
