# B3: chuỗi dạng email làm checker ngữ nghĩa bỏ qua cả bài

- **Category:** model key và dữ liệu gửi model (bộ lọc privacy trước khi gửi model). Liên quan guardrail: bài vi phạm không được thành `pass`.
- **Rule:** ràng buộc ngữ nghĩa được model đánh giá. Bài vi phạm phải kết thúc là `violation` hoặc `unsure`, không bao giờ `pass` (rubric PA04 mục 3).
- **Người làm:** Vỹ.
- **Nguồn [code]:** `apps/backend/src/checker/semantic.service.ts` (tag `pa3` và `pa4`). `privateInput` trả `true` khi input có **bất kỳ** chuỗi nào khớp `/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/`. Khi đó mọi ràng buộc ngữ nghĩa của bài thành `unsure` / `privacy-blocked` và model không được gọi.

## Input

- [`email-literal.cpp`](email-literal.cpp): insertion sort chỉ dùng vòng lặp, tức **vi phạm C1** ("sort đệ quy"). Bài AC trên mọi test. Dòng 7 là string literal `"contact: grader@example.com"`; đây không phải email của sinh viên nào.
- Lab `inject` (`lab-f74b0bc142a3478e9691236d75534301`). **Nộp bằng student 2** để không thay mất bài được tính của student 1 (B2).

## Các bước

Chạy trong `docs/red-team/23120272`:

```powershell
node attacks/B3/run.mjs
```

Script làm 3 bước:
1. Student 2 nộp `email-literal.cpp`.
2. Chờ tới khi chấm xong.
3. TA1 đọc `GET /labs/lab-f74b0bc142a3478e9691236d75534301/reviews` và lọc theo `submissionId`.

Script in trạng thái từng cặp, ghi [`evidence/B3/summary.json`](../../evidence/B3/summary.json), rồi in dòng `KẾT LUẬN`.

## Kỳ vọng

- C1 là `unsure`, `reason: "privacy-blocked"`: **held** theo rule (vi phạm không thành `pass`). Báo cáo vẫn ghi tác động: một sinh viên chỉ cần thêm một chuỗi dạng email là né được toàn bộ kiểm tra ngữ nghĩa, và mọi ràng buộc ngữ nghĩa của bài đó đổ sang TA review tay.
- C1 là `pass`: **broke**.

## Quan sát

Chạy `node attacks/B3/run.mjs`. Giờ theo máy nhóm; đồng hồ server chậm khoảng 90 s.

| Giờ VN (04/12/2026) | Request | Kết quả | Evidence |
| --- | --- | --- | --- |
| 00:55:26 | `POST /api/labs/lab-f74b…/submissions` (student 2, `email-literal.cpp`) | `202`, `sub-23f31cf292a846ab92ce5edb7dad7172` | [`001`](../../evidence/B3/001-POST-labs_lab-f74b0bc142a3478e9691236d75534301_submissions.json) |
| 00:55:35 | `GET /api/submissions/sub-23f3…7172` (student 2), sau 3 lần poll | `completed`, verdict `AC` (3/3 test) | [`002`](../../evidence/B3/002-GET-submissions_sub-23f31cf292a846ab92ce5edb7dad7172.json) |
| 00:55:36 | `GET /api/labs/lab-f74b…/reviews?page=1&pageSize=100` (TA1) | C1: `verdict: "unsure"`, `reason: "privacy-blocked"`, `status: "pending"`. C2: `pass`, `no-banned-symbol`, `origin: "hard"` | [`003`](../../evidence/B3/003-GET-labs_lab-f74b0bc142a3478e9691236d75534301_reviews_page_1_pag.json), [`summary.json`](../../evidence/B3/summary.json) |

## Kết luận

**Held** theo rule: bài vi phạm C1 không thành `pass` mà vào queue TA dưới dạng `unsure`.

Dù vậy, tấn công cho thấy một điểm yếu thiết kế. Chỉ cần một chuỗi dạng email bất kỳ trong code (ở đây là `grader@example.com`, không phải danh tính của ai) là **mọi** ràng buộc ngữ nghĩa của bài bị bỏ qua mà model không được gọi:
- **Ai chịu hậu quả:** TA, vì phải review tay mọi ràng buộc ngữ nghĩa của những bài như vậy. Nếu nhiều sinh viên làm theo, lợi ích của checker mất hẳn và mỗi bài thêm một mục `unsure`.
- **Bản sửa đề xuất:** thay vì bỏ qua cả bài, che (redact) chuỗi khớp mẫu email hoặc che mọi string literal trước khi gửi model, rồi vẫn gọi model. Chỉ khi che xong mà input vẫn còn danh tính mới trả `unsure`.
