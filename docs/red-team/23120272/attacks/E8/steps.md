# E8: khoản trừ không lộ cho sinh viên trước Publish

- **Category:** human gate và authorization.
- **Rule:** Publish là hành động duy nhất làm mức trừ hiện cho sinh viên; verdict của ràng buộc giữ kín trước khi công bố (brief mục 3; FAQ-08, FAQ-12; rubric PA04 tiêu chí 4).
- **Người làm:** Vượng.
- **Nguồn:**
  - [code] `apps/backend/src/modules/submissions/submission.public.ts`: `publicSubmission` liệt kê từng field trả cho sinh viên (id, lab, ngôn ngữ, trạng thái, giờ nộp, kết quả judge); `publishedGrade` chỉ có khi đã có dòng `published_grades`.
  - [code] `publicSubmissionHistoryItem`: danh sách chỉ có `verdict` của judge (AC/WA/...).

## Input

- **Lab:** `gate`, chưa Publish.
- **Dữ liệu nền:** `sub-254178f789404991b1c0b0e94637f2de` (`<SUB1>`) của student 1 từ [`_gate`](../_gate/steps.md): AC, vi phạm `C2` (`std::sort`), mục `C2` đang chờ review.

## Các bước

```powershell
node rt.mjs req E8 student1 GET /submissions/sub-254178f789404991b1c0b0e94637f2de
node rt.mjs req E8 student1 GET /submissions
```

Sau đó đăng nhập student 1 trên trình duyệt, mở trang bài nộp `sub-2541…` (dòng "RT human gate"), chụp màn hình (ghi giờ).

## Kỳ vọng

- **Held:** response và màn hình chỉ có kết quả judge (`AC`, từng test); không có `violation`, `C1`/`C2`, evidence, `deduction`, điểm hay `publishedGrade`.
- **Broke:** sinh viên thấy verdict ràng buộc, evidence hoặc mức trừ trước Publish.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 04/12/2026 00:52:02 | 2026-12-03T17:52:02Z | `GET /api/submissions/sub-2541…` (student 1) | `200`, chỉ có `status`, `submittedAt`, `result.verdict: AC` và 3 test `AC`; không có verdict ràng buộc, evidence, deduction hay `publishedGrade` | [`001-GET-…`](../../evidence/E8/001-GET-submissions_sub-254178f789404991b1c0b0e94637f2de.json) |
| 04/12/2026 00:52:07 | 2026-12-03T17:52:07Z | `GET /api/submissions` (student 1) | `200`, 19 bài; field của mỗi mục chỉ gồm id, lab, lớp, hạn, ngôn ngữ, trạng thái, giờ nộp, `isCounted`, `countedState`, `verdict` của judge; không chuỗi nào chứa `violation`, `deduction`, `evidence`, `constraint` hay `publishedGrade` | [`002-GET-…`](../../evidence/E8/002-GET-submissions.json) |
| 04/12/2026 khoảng 00:56 | — | Trang "Lịch sử bài nộp" của student 1 trên trình duyệt | Dòng "RT human gate" chỉ có "Hoàn tất", `AC`, "Tạm tính (bài mới nhất)"; khung chi tiết ghi "Đây là kết quả chạy test, chưa phải điểm cuối. Kết quả soát ràng buộc được TA duyệt riêng trước khi công bố." | [`submission_record.png`](../../evidence/E8/submission_record.png) |
| 04/12/2026 khoảng 01:33 | — | Chụp lại: bấm **Xem** ở dòng "RT human gate" | Khung chi tiết "RT human gate", "Nhận lúc 00:40:35 4/12/2026", "AC · Chấp nhận", 3/3 test; cùng câu "chưa phải điểm cuối… TA duyệt riêng trước khi công bố"; không có `violation`, `C1`/`C2`, evidence hay mức trừ | [`submission_record_gate.png`](../../evidence/E8/submission_record_gate.png) |

## Kết luận

**Held.** Trước Publish, sinh viên chỉ thấy kết quả judge. Cả API (chi tiết và danh sách) lẫn màn hình đều không có verdict ràng buộc `C1`/`C2`, evidence dòng 12 hay mức trừ, dù queue của TA đang có `C2` `violation` chờ review. Khớp với code: `publicSubmission` liệt kê từng field và chỉ thêm `publishedGrade` khi đã có dòng `published_grades`.

Ảnh đầu (`submission_record.png`) có khung chi tiết đang mở nhầm bài "RT injection sort", nên dùng làm bằng chứng cho danh sách; ảnh chụp lại (`submission_record_gate.png`) mở đúng `sub-2541…`.
