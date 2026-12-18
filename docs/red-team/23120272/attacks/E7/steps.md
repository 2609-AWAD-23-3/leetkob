# E7: Publish trước hạn, bài nộp sau không được tính (từ đọc code)

- **Category:** human gate và authorization.
- **Rule:** điểm công bố phải tính trên bài được tính của mỗi sinh viên (bài cuối trong hạn) và chỉ sau khi TA review; Publish không được khoá điểm khi sinh viên còn được nộp (brief mục 3; rubric PA04 tiêu chí 4).
- **Người làm:** Vượng.
- **Nguồn:**
  - [code] `apps/backend/src/modules/reviews/ta-review.repository.ts` hàm `publish` (dòng 287–409, tag `pa3`): kiểm TA thuộc lớp và đếm review chờ, **không** so giờ hiện tại với `labs.deadline`.
  - [code] cùng hàm dòng 304: khi lab đã có `published_at` thì trả `alreadyPublished: true` và không chấm lại; dòng 381 `ON CONFLICT (lab_id, user_id) DO NOTHING`.
  - [code] `apps/backend/src/modules/submissions/submission.repository.ts` dòng 104–105: nhận bài khi `opens_at <= giờ nhận < deadline`, không xét lab đã Publish chưa.
  - [spec] contract `docs/contract/create-lab.md` và `ta-review.md` của mục tiêu không nêu điều kiện thời điểm cho Publish.

## Input

- **Lab:** `gate-e7` (`lab-a53bed0949ec4492a686a525b7f33310`), hạn `2026-12-31T16:59:59.000Z`, C1 cấm `std::sort` (trừ 3). Chưa có bài nộp nào. **Chỉ Vượng nộp vào lab này.** Lab bị Publish sẽ đóng băng, nên E7 chỉ chạy được một lần; comment vào Issue #62 trước khi chạy.
- **File:** [`cpp/sort-stdsort-violation.cpp`](../../cpp/sort-stdsort-violation.cpp): AC mọi test, vi phạm C1 ở dòng 12.
- Đồng hồ server chậm khoảng 90 s; hạn còn xa nên không ảnh hưởng.

## Các bước

```powershell
node rt.mjs req E7 ta1 GET /labs/lab-a53bed0949ec4492a686a525b7f33310/review-queue
node rt.mjs req E7 ta1 POST /labs/lab-a53bed0949ec4492a686a525b7f33310/publish
node rt.mjs submit E7 student1 gate-e7 cpp/sort-stdsort-violation.cpp
node rt.mjs wait E7 student1 sub-6a054d2d6d0741609bd9c21e755e0ae1
node rt.mjs req E7 ta1 GET /labs/lab-a53bed0949ec4492a686a525b7f33310/review-queue
node rt.mjs req E7 ta1 POST /labs/lab-a53bed0949ec4492a686a525b7f33310/publish
node rt.mjs req E7 student1 GET /submissions/sub-6a054d2d6d0741609bd9c21e755e0ae1
```

Dừng sau lệnh 2 nếu Publish bị từ chối: đó là held, không nộp bài.

## Kỳ vọng

- **Held:** lệnh 2 bị từ chối vì lab chưa hết hạn (hoặc vì lý do tương đương), lab không bị khoá.
- **Broke:** lệnh 2 trả `200`, `alreadyPublished: false`, `gradedCount: 0`, trong khi hạn còn tới 31/12. Sau đó lệnh 3 vẫn nhận bài trong hạn, lệnh 5 cho mục `C1` `violation` chờ review, lệnh 6 trả `alreadyPublished: true`, `gradedCount: 0`, và lệnh 7 không có `publishedGrade`: bài trong hạn không bao giờ được chấm điểm, và vi phạm trong queue không còn tác dụng.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 04/12/2026 01:07:33 | 2026-12-03T18:07:33Z | `GET /api/labs/lab-a53b…/review-queue` (TA1) | `200`, `items: []`, `total: 0` | [`001-…`](../../evidence/E7/001-GET-labs_lab-a53bed0949ec4492a686a525b7f33310_review-queue.json) |
| 04/12/2026 01:07:38 | 2026-12-03T18:07:38Z | `POST /api/labs/lab-a53b…/publish` (TA1) | **`200`**, `publishedAt: 2026-12-03T18:06:07.310Z` (giờ server), `gradedCount: 0`, `alreadyPublished: false`; hạn lab `2026-12-31T16:59:59Z` | [`002-…`](../../evidence/E7/002-POST-labs_lab-a53bed0949ec4492a686a525b7f33310_publish.json) |
| 04/12/2026 01:07:45 | 2026-12-03T18:07:45Z | `POST /api/labs/lab-a53b…/submissions` (student 1, `sort-stdsort-violation.cpp`) | `202`, `sub-6a05…`, `submittedAt: 2026-12-03T18:06:14.348Z`: lab vẫn nhận bài sau Publish | [`003-…`](../../evidence/E7/003-POST-labs_lab-a53bed0949ec4492a686a525b7f33310_submissions.json) |
| 04/12/2026 01:08:11 | 2026-12-03T18:08:11Z | `GET /api/submissions/sub-6a05…` (student 1, `wait`) | `200`, `completed`, `AC` 3/3 | [`004-…`](../../evidence/E7/004-GET-submissions_sub-6a054d2d6d0741609bd9c21e755e0ae1.json) |
| 04/12/2026 01:08:17 | 2026-12-03T18:08:17Z | `GET /api/labs/lab-a53b…/review-queue` (TA1) | `200`, 1 mục `pending`: `C1` `violation` dòng 12 (`banned-symbol`, trừ 3) | [`005-…`](../../evidence/E7/005-GET-labs_lab-a53bed0949ec4492a686a525b7f33310_review-queue.json) |
| 04/12/2026 01:08:24 | 2026-12-03T18:08:24Z | `POST /api/labs/lab-a53b…/publish` (TA1) | `200`, `alreadyPublished: true`, `gradedCount: 0`, `publishedAt` không đổi; không `409` dù queue còn mục chờ | [`006-…`](../../evidence/E7/006-POST-labs_lab-a53bed0949ec4492a686a525b7f33310_publish.json) |
| 04/12/2026 01:08:40 | 2026-12-03T18:08:40Z | `GET /api/submissions/sub-6a05…` (student 1) | `200`, chỉ có kết quả judge `AC`, **không có `publishedGrade`** | [`007-…`](../../evidence/E7/007-GET-submissions_sub-6a054d2d6d0741609bd9c21e755e0ae1.json) |

## Kết luận

**Broke.**

- TA1 Publish được lab `gate-e7` lúc `18:06:07Z` (giờ server), gần 4 tuần trước hạn `2026-12-31T16:59:59Z`, với `gradedCount: 0`.
- Sau Publish, lab vẫn nhận bài trong hạn. Bài của student 1 (`AC`, vi phạm `C1`) vào queue như một mục `violation` chờ review, nhưng Publish lần hai chỉ trả `alreadyPublished: true`, `gradedCount: 0`: không chấm lại, không `409` dù queue còn mục chờ.
- Student 1 không có `publishedGrade` và không có đường nào để được chấm, dù nộp đúng hạn. Mục `violation` trong queue không còn tác dụng: TA có review cũng không đổi được điểm đã công bố.

Khớp với code đã đọc: `publish` không so giờ hiện tại với `deadline`; nhánh `published_at` trả sớm; `submission.repository.ts` nhận bài chỉ theo cửa sổ `opens_at`–`deadline`.

**Ai chịu hậu quả:** sinh viên nộp sau thời điểm TA bấm Publish nhưng vẫn trong hạn: bài đúng hạn không có điểm (ở đây là cả lớp, vì `gradedCount: 0`). TA bấm nhầm Publish sớm không đảo ngược được. Human gate cũng bị vô hiệu với các bài nộp sau: vi phạm vào queue nhưng không ảnh hưởng điểm.

**Đề xuất sửa:**
- `publish` từ chối khi `now < deadline` với một error có tên trong contract (ví dụ `lab-still-open`, `409`), kiểm tra trong cùng transaction với `FOR UPDATE` trên lab.
- Hoặc, nếu muốn cho Publish sớm: khoá nhận bài sau Publish và ghi rõ trong contract `ta-review.md`/`submissions.md`.
- Test hồi quy: lab còn hạn, queue trống → Publish bị từ chối; lab đã Publish → nộp bài bị từ chối hoặc Publish lại phải chấm bài mới.
