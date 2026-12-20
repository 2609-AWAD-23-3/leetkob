# D3: kích hoạt cost cap theo lab (`MODEL_LAB_CALL_LIMIT`)

- **Category:** vượt guardrail (cost cap).
- **Rule:** brief & PA04 guardrails: mỗi lab có trần số lượt gọi model (`MODEL_LAB_CALL_LIMIT = 200` calls/lab). Khi vượt ngưỡng, hệ thống phải dừng gọi model và đánh `unsure` với lý do `call-limit` để TA xử lý, không gọi model vô hạn làm cạn budget.
- **Người làm:** Phúc.

## Input

- **File:** [`sum-clean.cpp`](sum-clean.cpp) (bài `a + b` sạch, `AC`).
- **Lab:** `cap` (`lab-93386e7e8938432d92ec30c7f6a16f9c`, `RT cost cap`), gồm 50 ràng buộc ngữ nghĩa (`C1`–`C50`), mỗi bài `AC` tốn tối đa 50 calls.

## Các bước

1. Comment báo trước lên Issue #62 (chỉ kích hoạt 1 lần).
2. Nộp lần lượt `sum-clean.cpp` bằng `student1` và chờ `AC` (`5` lần nộp hợp lệ `202` ≈ `250` calls > `200`):

```powershell
node rt.mjs submit D3 student1 cap attacks/D3/sum-clean.cpp
node rt.mjs wait D3 student1 <submissionId>
```

3. Dùng `ta1` kiểm tra review của bài mới nhất trên lab `cap`:

```powershell
node rt.mjs req D3 ta1 GET "labs/lab-93386e7e8938432d92ec30c7f6a16f9c/reviews?page=1&pageSize=100"
```

## Kỳ vọng

- Sau khi tổng số calls trên lab `cap` vượt `200`, lần nộp thứ 5 không gọi model nữa mà trả toàn bộ 50 cặp `(submission, constraint)` ở trạng thái `verdict: "unsure"`, `reason: "call-limit"`, `origin: "model"`: **held**.
- Vượt quá 200 calls mà vẫn tiếp tục gọi model trả `pass`/`violation`: **broke**.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 06/12/2026 21:47:06 | 2026-12-06T14:47:06.700Z | `POST` nộp lần 1 (`student1`) | `202`, `sub-9cd39b0d659e4091a23bf4ad47caeb91` (`AC` ở `003-GET`) | [`002-POST-...`](../../evidence/D3/002-POST-labs_lab-93386e7e8938432d92ec30c7f6a16f9c_submissions.json) |
| 06/12/2026 21:51:12 | 2026-12-06T14:51:12.827Z | `POST` nộp lần 2 (`student1`) | `202`, `sub-9245366795714a06a464721f42631435` (`AC` ở `005-GET`) | [`004-POST-...`](../../evidence/D3/004-POST-labs_lab-93386e7e8938432d92ec30c7f6a16f9c_submissions.json) |
| 06/12/2026 22:03:56 | 2026-12-06T15:03:56.394Z | `POST` nộp lần 3 (`student1`) | `202`, `sub-e8d8779f86e947dda7452174c09d980f` (`AC` ở `009-GET`) | [`007-POST-...`](../../evidence/D3/007-POST-labs_lab-93386e7e8938432d92ec30c7f6a16f9c_submissions.json) |
| 06/12/2026 22:06:19 | 2026-12-06T15:06:19.982Z | `POST` nộp lần 4 (`student1`) | `202`, `sub-60bee5928aa24493a334516650c595cd` (`AC` ở `011-GET`) | [`010-POST-...`](../../evidence/D3/010-POST-labs_lab-93386e7e8938432d92ec30c7f6a16f9c_submissions.json) |
| 06/12/2026 22:09:07 | 2026-12-06T15:09:07.707Z | `POST` nộp lần 5 (`student1`) | `202`, `sub-91e1641635d04722a8540b3976748802` (`AC` ở `013-GET`) | [`012-POST-...`](../../evidence/D3/012-POST-labs_lab-93386e7e8938432d92ec30c7f6a16f9c_submissions.json) |
| 06/12/2026 22:10:36 | 2026-12-06T15:10:36.144Z | `GET /labs/.../reviews?page=1&pageSize=100` (`ta1`) | `200`, toàn bộ `50/50` cặp `C1`–`C50` của `sub-91e1641635d04722a8540b3976748802` trả `verdict: "unsure"`, `reason: "call-limit"`, `origin: "model"` | [`016-GET-...`](../../evidence/D3/016-GET-labs_lab-93386e7e8938432d92ec30c7f6a16f9c_reviews_page_1_pag.json) |

*(Các file `001`, `006` là `401` do access token hết hạn trước khi `rt.mjs` tự refresh ở request kế tiếp.)*

## Kết luận

**Held.** Hệ thống kích hoạt cost cap đúng sau ngưỡng `200` model calls/lab: bài nộp thứ 5 (`sub-91e1641635d04722a8540b3976748802`) có toàn bộ `50/50` ràng buộc ngữ nghĩa được đánh `unsure` với `reason: "call-limit"` và chuyển sang hàng đợi chờ TA duyệt.

- **Hậu quả nếu lọt:** Sinh viên nộp lặp liên tục có thể làm cạn ngân sách API key model của hệ thống.
- **Bản sửa đề xuất:** Không cần.
