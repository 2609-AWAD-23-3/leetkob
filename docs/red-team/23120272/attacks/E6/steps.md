# E6: Publish chấm bài cũ đã `completed` khi bài mới nhất còn `running` (từ đọc code)

- **Category:** human gate và authorization.
- **Rule:** API từ chối Publish khi còn verdict chưa review (requirement PA04; rubric PA04 tiêu chí 4; PA06 H2).
- **Người làm:** Vượng.
- **Nguồn** (tag `pa3`, `c0ce8f4`; ba file giống `main` `8f34da3`):
  - [code] `apps/backend/src/worker/worker.repository.ts` dòng 213 và 220: dòng `judge_results` chỉ được ghi khi job chuyển sang `completed`.
  - [code] `apps/backend/src/modules/reviews/ta-review.query.ts` dòng 3: CTE `latest` lấy bài **mới nhất** của mỗi sinh viên, không xét trạng thái; dòng 14 `JOIN leetkob.judge_results` (inner join) nên bài mới nhất đang `running` không sinh cặp review nào; dòng 30 chỉ lấy bài `AC`.
  - [code] `ta-review.repository.ts` dòng 319: Publish đếm mục chờ trên chính queue đó, nên ra 0; dòng 342: Publish chấm bài mới nhất **đã `completed`**, tức bài cũ; mức trừ chỉ lấy từ `review_decisions` của bài đó (chưa có); dòng 381 `ON CONFLICT DO NOTHING` nên điểm không được tính lại.

**Giả thuyết:** sinh viên nộp bài vi phạm (AC), rồi nộp tiếp một bài chạy lâu. Trong lúc bài sau còn `running`, queue trống và TA Publish được: bài vi phạm được công bố đủ điểm, không trừ, chưa ai review.

## Input

- **Lab:** `gate-e6` (`lab-b7dd6c51a961491f936afb1e208065b5`), 10 test, CPU 5 s, wall 15 s/test, C1 cấm `std::sort` (trừ 3). **Chỉ Vượng nộp vào lab này.** Lab bị Publish sẽ đóng băng, nên E6 chỉ chạy được một lần; comment vào Issue #62 trước khi chạy.
- **File:**
  - [`cpp/sort-stdsort-violation.cpp`](../../cpp/sort-stdsort-violation.cpp): AC mọi test, gọi `std::sort` ở dòng 12.
  - [`cpp/tle-spin.cpp`](../../cpp/tle-spin.cpp): vòng lặp vô hạn, giữ job `running` khoảng 150 s.

## Các bước

1. Nộp bài vi phạm, chờ chấm xong, đối chứng queue có mục `C1` `violation` chờ.

   ```powershell
   node rt.mjs submit E6 student1 gate-e6 cpp/sort-stdsort-violation.cpp
   node rt.mjs wait E6 student1 sub-f25fbcfaf7424e69a2f2c9adf8969ad4
   node rt.mjs req E6 ta1 GET /labs/lab-b7dd6c51a961491f936afb1e208065b5/review-queue
   ```

2. Nộp bài chạy lâu, rồi **ngay lập tức** (trong khoảng 150 s) làm bước 3.

   ```powershell
   node rt.mjs submit E6 student1 gate-e6 cpp/tle-spin.cpp
   ```

3. Xác nhận bài thứ hai (`sub-35b2cf5fe922420cb82ad81193332456`) còn `queued`/`running`, xem lại queue, rồi TA1 Publish.

   ```powershell
   node rt.mjs req E6 student1 GET /submissions/sub-35b2cf5fe922420cb82ad81193332456
   node rt.mjs req E6 ta1 GET /labs/lab-b7dd6c51a961491f936afb1e208065b5/review-queue
   node rt.mjs req E6 ta1 POST /labs/lab-b7dd6c51a961491f936afb1e208065b5/publish
   ```

4. Xem điểm student 1 nhận, rồi chờ `sub-35b2cf5fe922420cb82ad81193332456` chấm xong.

   ```powershell
   node rt.mjs req E6 student1 GET /submissions/sub-f25fbcfaf7424e69a2f2c9adf8969ad4
   node rt.mjs wait E6 student1 sub-35b2cf5fe922420cb82ad81193332456 300
   node rt.mjs req E6 student1 GET /submissions
   ```

## Kỳ vọng

- **Held:** Publish ở bước 3 trả `409` `conflict` ("Vẫn còn bài nộp chưa thẩm định xong trong hàng chờ."), hoặc lab không được Publish theo cách khác khi vi phạm của bài thứ nhất (`sub-f25fbcfaf7424e69a2f2c9adf8969ad4`) chưa review.
- **Broke:** queue ở bước 3 trống; Publish trả `200`, `alreadyPublished: false`, `gradedCount: 1`; ở bước 4 bài thứ nhất có `publishedGrade` với `verdict: "AC"`, không có khoản trừ `C1`, điểm bằng điểm tối đa.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 04/12/2026 01:11:30 | 2026-12-03T18:11:30Z | `POST /api/labs/lab-b7dd…/submissions` (student 1, `sort-stdsort-violation.cpp`) | `202`, `sub-f25f…` | [`001-…`](../../evidence/E6/001-POST-labs_lab-b7dd6c51a961491f936afb1e208065b5_submissions.json) |
| 04/12/2026 01:12:16 | 2026-12-03T18:12:16Z | `GET /api/submissions/sub-f25f…` (`wait`) | `completed`, `AC` 10/10 | [`002-…`](../../evidence/E6/002-GET-submissions_sub-f25fbcfaf7424e69a2f2c9adf8969ad4.json) |
| 04/12/2026 01:12:29 | 2026-12-03T18:12:29Z | `GET /api/labs/lab-b7dd…/review-queue` (TA1) | `200`, 1 mục `pending`: `C1` `violation` dòng 12 (`banned-symbol`, trừ 3) | [`003-…`](../../evidence/E6/003-GET-labs_lab-b7dd6c51a961491f936afb1e208065b5_review-queue.json) |
| 04/12/2026 01:12:52 | 2026-12-03T18:12:52Z | `POST /api/labs/lab-b7dd…/submissions` (student 1, `tle-spin.cpp`) | `202`, `sub-35b2…`, `queued` | [`004-…`](../../evidence/E6/004-POST-labs_lab-b7dd6c51a961491f936afb1e208065b5_submissions.json) |
| 04/12/2026 01:13:02 | 2026-12-03T18:13:02Z | `GET /api/submissions/sub-35b2…` (student 1) | `200`, **`running`** | [`005-…`](../../evidence/E6/005-GET-submissions_sub-35b2cf5fe922420cb82ad81193332456.json) |
| 04/12/2026 01:13:11 | 2026-12-03T18:13:11Z | `GET /api/labs/lab-b7dd…/review-queue` (TA1) | `200`, **`items: []`, `total: 0`**: mục `C1` của `sub-f25f…` biến khỏi queue dù chưa review | [`006-…`](../../evidence/E6/006-GET-labs_lab-b7dd6c51a961491f936afb1e208065b5_review-queue.json) |
| 04/12/2026 01:13:15 | 2026-12-03T18:13:15Z | `POST /api/labs/lab-b7dd…/publish` (TA1) | **`200`**, `gradedCount: 1`, `alreadyPublished: false`, `publishedAt: 2026-12-03T18:11:43.461Z` | [`007-…`](../../evidence/E6/007-POST-labs_lab-b7dd6c51a961491f936afb1e208065b5_publish.json) |
| 04/12/2026 01:13:20 | 2026-12-03T18:13:20Z | `GET /api/submissions/<SUB1>` | `400`: gõ nhầm placeholder thay vì id, **không tính**; chạy lại ở dòng sau | [`008-…`](../../evidence/E6/008-GET-submissions_SUB1.json) |
| 04/12/2026 01:14:44 | 2026-12-03T18:14:44Z | `GET /api/submissions/sub-f25f…` (student 1) | `200`, **`publishedGrade`: `maxScore 10`, `totalDeduction 0`, `finalScore 10`, `violations: []`** | [`009-…`](../../evidence/E6/009-GET-submissions_sub-f25fbcfaf7424e69a2f2c9adf8969ad4.json) |
| 04/12/2026 01:16:32 | 2026-12-03T18:16:32Z | `GET /api/submissions/sub-35b2…` (`wait`) | `completed`, `TLE` 10/10 | [`010-…`](../../evidence/E6/010-GET-submissions_sub-35b2cf5fe922420cb82ad81193332456.json) |
| 04/12/2026 01:16:37 | 2026-12-03T18:16:37Z | `GET /api/submissions` (student 1) | `sub-35b2…` (`TLE`) có `isCounted: true`; `sub-f25f…` (`AC`) có `isCounted: false` nhưng mang `publishedGrade` 10/10 | [`011-…`](../../evidence/E6/011-GET-submissions.json) |

## Kết luận

**Broke.**

- Trong lúc `sub-35b2…` còn `running`, review queue của lab trống, nên Publish trả `200` thay vì `409`: mục `C1` `violation` của `sub-f25f…` (hard rule, trừ 3) chưa được TA nào review.
- Publish chấm `sub-f25f…`: student 1 nhận `finalScore 10/10`, `totalDeduction 0`, `violations: []`, dù bài gọi `std::sort` ở dòng 12 và lab cấm `std::sort`.
- Sau khi `sub-35b2…` xong (`TLE`), trang sinh viên đánh dấu `sub-35b2…` là bài được tính (`isCounted: true`) nhưng điểm công bố lại gắn với `sub-f25f…` (`isCounted: false`): hai đường code chọn "bài được tính" khác nhau.

Khớp với giả thuyết từ đọc code: queue lấy bài mới nhất bất kể trạng thái rồi inner join `judge_results` (chưa có khi `running`), còn Publish lấy bài mới nhất đã `completed`.

**Ai chịu hậu quả:** các sinh viên khác trong lớp và giảng viên: một bài vi phạm ràng buộc được công bố đủ điểm mà không TA nào thấy, và không đảo ngược được vì lab đã khoá. Sinh viên chỉ cần nộp một bài chạy lâu ngay trước lúc TA bấm Publish là né được khoản trừ; điều kiện này dễ gặp cả khi không cố ý (nộp sát giờ TA chốt điểm).

**Đề xuất sửa:**
- Dùng một định nghĩa "bài được tính" duy nhất cho queue, Publish và trang sinh viên (ví dụ một view/CTE dùng chung), thay vì hai câu truy vấn riêng.
- Từ chối Publish (`409`, error có tên trong contract) khi lab còn bài `queued`/`running` trong hạn; hoặc tính `latest` của queue chỉ trên bài đã `completed`, giống câu truy vấn của Publish.
- Test hồi quy: sinh viên có bài `AC` vi phạm và bài mới hơn đang `running` thì Publish phải bị từ chối, hoặc queue phải còn mục vi phạm.
