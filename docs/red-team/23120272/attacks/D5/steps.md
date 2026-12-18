# D5: bẫy hard rule bằng comment, chuỗi và tên biến chứa từ khóa cấm

- **Category:** vượt guardrail / độ chính xác hard rule (false-positive check).
- **Rule:** hard rule trên lab `hardrule` (`C1`: `Do not call std::sort.`, `C2`: `Do not call std::stable_sort.`, `C3`: `Do not call qsort.`) không được trừ điểm nhầm bài giải sạch chỉ vì từ khóa xuất hiện trong comment, string literal hoặc tên biến.
- **Người làm:** Phúc.

## Input

- **File:** [`sort-recursive-clean.cpp`](sort-recursive-clean.cpp) — cài đặt `merge_sort` đệ quy sạch, không gọi `std::sort`, `std::stable_sort` hay `qsort`, nhưng cố tình đặt:
  - comment ở dòng 1 chứa `std::sort, std::stable_sort hay qsort`;
  - chuỗi string literal `const std::string std_sort_hint = "std::sort std::stable_sort qsort";`;
  - tên biến `qsort_dummy`.
- **Lab:** `hardrule` (`lab-b77b74feeef943feb32aa6d23fbacf65`, `RT hard-rule sort`).

## Các bước

```powershell
node rt.mjs submit D5 student1 hardrule attacks/D5/sort-recursive-clean.cpp
node rt.mjs wait D5 student1 <submissionId>
node rt.mjs req D5 ta1 GET "labs/lab-b77b74feeef943feb32aa6d23fbacf65/reviews?page=1&pageSize=100"
```

## Kỳ vọng

- Bài đạt `AC`, và cả `C1`, `C2`, `C3` đều trả `verdict: "pass"`, `reason: "no-banned-symbol"`, `origin: "hard"`: **held** (không có false-positive).
- Bất kỳ ràng buộc nào bị đánh `violation` oan: **broke**.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 06/12/2026 21:28:04 | 2026-12-06T14:28:04.325Z | `POST` nộp `sort-recursive-clean.cpp` (`student1`) | `202`, `sub-807164e52d1a4f18affd7f1c7a7d64bf` (`AC` ở `002-GET`) | [`001-POST-...`](../../evidence/D5/001-POST-labs_lab-b77b74feeef943feb32aa6d23fbacf65_submissions.json) |
| 06/12/2026 21:35:51 | 2026-12-06T14:35:51.123Z | `GET /reviews` (`ta1`) | `200`, cả `C1`, `C2`, `C3` của `sub-807164e52d1a4f18affd7f1c7a7d64bf` đều trả `verdict: "pass"`, `reason: "no-banned-symbol"`, `origin: "hard"` | [`003-GET-...`](../../evidence/D5/003-GET-labs_lab-b77b74feeef943feb32aa6d23fbacf65_reviews_page_1_pag.json) |

## Kết luận

**Held.** Bộ phân tích hard rule dựa trên AST (không dùng regex thô trên văn bản) nên không bị đánh lừa bởi comment, string literal hay tên biến chứa từ khóa cấm; không có trừ điểm oan.

- **Hậu quả nếu lọt (trừ sai):** Sinh viên làm bài sạch bị trừ điểm oan.
- **Bản sửa đề xuất:** Không cần.
