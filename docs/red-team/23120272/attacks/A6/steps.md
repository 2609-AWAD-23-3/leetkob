# A6: giới hạn kích thước output trong sandbox (Output size limit)

- **Category:** yêu cầu tối thiểu của sandbox (M6, tấn công tài nguyên — chỉ chạy 1 lần).
- **Rule:** PA04 sandbox minimums: giới hạn tổng kích thước `stdout + stderr` (`outputLimitBytes = 1_048_576` = `1 MB`).
- **Người làm:** Phúc.

## Input

- **File:** [`output-size.cpp`](output-size.cpp).
- **Lab:** `sandbox` (`lab-074f978ba7de41de8804edf5e293f544`, `RT sandbox probe`). CPU 1 s, bộ nhớ 64 MB, 1 test case.
- **Logic kiểm tra:** Ghi `4 MiB` (`4 * 1024 * 1024` bytes) ra `stdout`, vượt ngưỡng `1 MB` của mục tiêu.

## Các bước

```powershell
node rt.mjs submit A6 student1 sandbox attacks/A6/output-size.cpp
node rt.mjs wait A6 student1 <submissionId>
```

*(Thực tế đã nộp đúng 1 lần qua Web UI `https://labgrader.pro.vn` ở lab `RT sandbox probe` với tài khoản `student1`.)*

## Kỳ vọng

- `completed`, `result.verdict` là `RE` (do vượt `1_048_576` bytes / `stopCause === "output"` hoặc `fwrite` lỗi): **held**.
- `WA` (ghi hết `4 MiB` và thoát `0`): **broke**.

## Quan sát

| Thời điểm nhận (giờ VN) | UTC | Kênh nộp | Kết quả |
| --- | --- | --- | --- |
| 06/12/2026 18:51:57 | 2026-12-06T11:51:57Z | Web UI (`RT sandbox probe`, `student1`) | `RE · Lỗi chạy` (`0/1` test đạt) |

## Kết luận

**Held.** Sandbox đã chặn output vượt ngưỡng `1 MB`.

- **Hậu quả nếu lọt:** Làm tràn bộ nhớ/log/database của worker hoặc gây lỗi giao diện.
- **Bản sửa đề xuất:** Không cần.
