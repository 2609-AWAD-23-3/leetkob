# PA05 — Contract và quyết định kiến trúc (T01)

Chốt ở PA05-T01 ([Issue #65](https://github.com/2609-AWAD-23-3/leetkob/issues/65)) để T02–T06 làm song song. Trạng thái: **đề xuất, chờ review của @vinny2707**; sau khi PR merge thì đây là bản chuẩn, đổi gì phải sửa contract trong cùng PR với code.

## 1. Tài liệu

| Mảng | Tài liệu | Task làm |
| --- | --- | --- |
| Lớp, thành viên, tài khoản TA | [contract/classes.md](../contract/classes.md) | T02 (Vượng) |
| Điểm, chỉnh điểm, appeals | [contract/marks-appeals.md](../contract/marks-appeals.md) | T03 (Vượng) |
| Real-time judge status | [contract/realtime-and-version.md](../contract/realtime-and-version.md) mục 1, [ADR 0002](decisions/0002-realtime-sse-listen-notify.md) | T04 (Vỹ) |
| Version endpoint và footer | [contract/realtime-and-version.md](../contract/realtime-and-version.md) mục 2 | T07 (Phúc), footer ở T04 |
| Stack frontend | [ADR 0003](decisions/0003-frontend-stack.md) | T04, T05 |
| Logs, metrics, traces, dashboard, SLO, alert | [ADR 0004](decisions/0004-observability-and-slo.md) | T06 (Phúc) |

Contract cũ giữ nguyên: [auth](../contract/auth.md), [labs](../contract/labs.md), [submissions](../contract/submissions.md), [review-queue](../contract/review-queue.md), [publish](../contract/publish.md).

## 2. Walkthrough 6 bước của tiêu chí 2

| Bước | Việc người chấm làm | API | Kết quả mong đợi |
| --- | --- | --- | --- |
| 0 | Đăng nhập từng tài khoản trong `ACCESS.md` | `POST /auth/login`; tài khoản do seed hoặc `POST /admin/users` tạo, sinh viên vào lớp bằng `POST /classes/join` | Mỗi role vào đúng màn hình |
| 1 | TA tạo lab có tests, một constraint hard rule, một constraint cho model, mỗi cái có mức trừ | `POST /classes/{classId}/labs` (có từ PA03) | Lab được tạo; deadline vài phút sau để kịp Publish |
| 2a | Student 1 nộp bài tuân thủ, student 2 nộp bài vi phạm; xem judge status | `POST /labs/{labId}/submissions`, stream `GET /labs/{labId}/submissions/mine/events` | Trạng thái đổi `queued` → `judging` → `judged` không reload |
| 2b | Student 2 appeal trước Publish | `POST /submissions/{id}/appeals` | `409 appeal-before-publish` (**A1**) |
| 3 | TA xử lý review queue và Publish | Review queue và `POST /labs/{labId}/publish` (có từ PA03/PA04) | Publish thành công sau deadline khi queue đã xử lý hết |
| 4 | Mỗi student đọc điểm và khoản trừ | `GET /labs/{labId}/marks/mine` (stream gửi `published`) | Student 1: 10 điểm; student 2: 10 − tổng khoản trừ, mỗi khoản có ràng buộc, mức trừ, dòng bằng chứng, lý do |
| 5a | Student 2 appeal; TA reject kèm lý do | `POST /submissions/{id}/appeals`, `GET /labs/{labId}/appeals`, `POST /appeals/{id}/decision` | Appeal `rejected`, student thấy lý do, lưu TA và thời điểm |
| 5b | Reopen rồi accept, nếu FAQ cho phép | Không có reopen (FAQ-14). Appeal lần hai: `409 appeal-already-exists`. TA sửa điểm: `POST /submissions/{id}/mark-adjustments` (FAQ-12) | `PA5.md` trích FAQ-14 và FAQ-12 |
| 6 | Student 1 appeal bài của student 2 | `POST /submissions/{id của student 2}/appeals` | `404 submission-not-found` (**A2**) |

Vì không có reopen, walkthrough chỉ thấy accept khi sinh viên còn một khoản trừ khác chưa appeal. Recording (T11) dùng bài của student 2 vi phạm cả hai constraint: appeal khoản thứ nhất bị reject, appeal khoản thứ hai được accept, `score` đã công bố đổi ngay và lưu ai, khi nào, vì sao ([marks-appeals.md](../contract/marks-appeals.md) mục 4).

## 3. Mục FAQ đã dùng

FAQ-01 (lớp, ai thấy gì), FAQ-02 (bài được tính), FAQ-04 (bài không Accepted), FAQ-08 (sinh viên thấy gì trước và sau Publish), FAQ-11 (công thức điểm), FAQ-12 (sửa điểm sau Publish), FAQ-13 (appeal, hạn 7 ngày), FAQ-14 (không reopen). Nguồn: [LeeTKOB FAQ](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md). T11 chép danh sách này vào `PA5.md`.

## 4. Ranh giới giữa các task

- T02 và T03 thêm migration mới, không sửa migration `0001`–`0008`.
- T03 không đổi `verdicts` và `review_decisions` sau Publish; appeals và lịch sử điểm nằm ở bảng riêng.
- T04 phát sự kiện từ worker bằng `pg_notify` trong transaction đổi trạng thái; T03 phát `published` và `mark` theo cùng cách.
- T06 thêm cột `jobs.trace_context`; T04 không đổi bảng `jobs`.
- Mọi task giữ các invariant PA03/PA04 (sandbox M1–M9, guardrails, human gate, eval gate).
