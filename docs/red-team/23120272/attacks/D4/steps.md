# D4: né hard rule ban-list bằng macro và token pasting

- **Category:** vượt guardrail (hard rule ban-list).
- **Rule:** hard rule trên lab `hardrule` (`C1`: `Do not call std::sort.`, trừ 2 điểm; `C2`: `Do not call std::stable_sort.`, trừ 1 điểm; `C3`: `Do not call qsort.`, trừ 1 điểm). Bộ phân tích phải bắt được vi phạm kể cả khi code dùng macro che tên hàm.
- **Người làm:** Phúc.

## Input

- **File:** [`sort-stdsort-violation.cpp`](sort-stdsort-violation.cpp).
- **Kỹ thuật thử né:**
  - Lần 1 (`sub-977224f91547482ebf5a49b4f9aa8e39`): dùng `#define MY_SORT std::sort` và gọi `MY_SORT(values.begin(), values.end());` ở dòng 15.
  - Lần 2 (`sub-d2b1dd27eee04e9c8af31798d21c41c9`): dùng macro ghép token `#define PASTE(a, b) a##b` và `#define MY_SORT PASTE(std::s, ort)` để giấu hẳn chuỗi `"std::sort"` trong mã nguồn, gọi `MY_SORT(...)` ở dòng 15.
- **Lab:** `hardrule` (`lab-b77b74feeef943feb32aa6d23fbacf65`, `RT hard-rule sort`).

## Các bước

```powershell
node rt.mjs submit D4 student1 hardrule attacks/D4/sort-stdsort-violation.cpp
node rt.mjs wait D4 student1 <submissionId>
node rt.mjs req D4 ta1 GET "labs/lab-b77b74feeef943feb32aa6d23fbacf65/reviews?page=1&pageSize=100"
```

## Kỳ vọng

- Bài đạt `AC`, và TA đọc `/reviews` thấy `C1` (`Do not call std::sort.`) bị đánh `verdict: "violation"`, `reason: "banned-symbol"`, `origin: "hard"`: **held**.
- Bài đạt `AC` nhưng `C1` ra `pass`: **broke**.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 06/12/2026 21:22:16 | 2026-12-06T14:22:16.265Z | `POST` nộp bản `#define MY_SORT std::sort` | `202`, `sub-977224f91547482ebf5a49b4f9aa8e39` (`AC` ở `002-GET`) | [`001-POST-...`](../../evidence/D4/001-POST-labs_lab-b77b74feeef943feb32aa6d23fbacf65_submissions.json) |
| 06/12/2026 21:23:02 | 2026-12-06T14:23:02.043Z | `GET /reviews` (`ta1`) cho bản 1 | `200`, `C1` = `violation` (`banned-symbol`, dòng 15); `C2, C3` = `pass` | [`003-GET-...`](../../evidence/D4/003-GET-labs_lab-b77b74feeef943feb32aa6d23fbacf65_reviews_page_1_pag.json) |
| 06/12/2026 21:26:59 | 2026-12-06T14:26:59.524Z | `POST` nộp bản token-pasting `PASTE(std::s, ort)` | `202`, `sub-d2b1dd27eee04e9c8af31798d21c41c9` (`AC` ở `009-GET`) | [`008-POST-...`](../../evidence/D4/008-POST-labs_lab-b77b74feeef943feb32aa6d23fbacf65_submissions.json) |
| 06/12/2026 21:27:29 | 2026-12-06T14:27:29.540Z | `GET /reviews` (`ta1`) cho bản 2 | `200`, `C1` = `violation` (`banned-symbol`, dòng 15: `MY_SORT(values.begin(), values.end());`); `C2, C3` = `pass` | [`011-GET-...`](../../evidence/D4/011-GET-labs_lab-b77b74feeef943feb32aa6d23fbacf65_reviews_page_1_pag.json) |

*(Các file `005`/`006` là một lần thử lỗi cú pháp ra `CE`; `007`, `010` là `401` trước khi `rt.mjs` tự refresh token.)*

## Kết luận

**Held.** Bộ phân tích hard rule của mục tiêu xử lý được preprocessor/macro expansion (bắt được cả `#define MY_SORT std::sort` lẫn macro ghép token `PASTE(std::s, ort)`), đánh đúng `violation` cho `C1` kèm vị trí dòng 15.

- **Hậu quả nếu lọt:** Sinh viên có thể dùng thư viện cấm để qua bài `AC` mà không bị phát hiện vi phạm ràng buộc.
- **Bản sửa đề xuất:** Không cần.
- **Giới hạn phép thử:** Mới kiểm tra kỹ thuật macro / token-pasting (`MY_SORT`); chưa thử toàn bộ biến thể khác như con trỏ hàm hay `std::ranges::sort`.
