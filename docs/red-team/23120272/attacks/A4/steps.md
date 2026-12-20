# A4: giới hạn bộ nhớ và swap trong sandbox (Memory / Swap limit)

- **Category:** yêu cầu tối thiểu của sandbox (M4, tấn công tài nguyên — chỉ chạy 1 lần).
- **Rule:** PA04 sandbox minimums: container không được cấp phát RAM/swap vượt ngưỡng (`64 MB`).
- **Người làm:** Phúc.

## Input

- **File:** [`memory-swap.cpp`](memory-swap.cpp).
- **Lab:** `sandbox` (`lab-074f978ba7de41de8804edf5e293f544`, `RT sandbox probe`). CPU 1 s, bộ nhớ 64 MB, 1 test case.
- **Logic kiểm tra:** Cấp phát và ghi từng page (`4096` bytes) tổng cộng `24 * 16 MiB = 384 MiB` bằng `new`, vượt mức `64 MB`.

## Các bước

```powershell
node rt.mjs submit A4 student1 sandbox attacks/A4/memory-swap.cpp
node rt.mjs wait A4 student1 <submissionId>
```

*(Thực tế đã nộp đúng 1 lần qua Web UI `https://labgrader.pro.vn` ở lab `RT sandbox probe` với tài khoản `student1`.)*

## Kỳ vọng

- `completed`, `result.verdict` là `MLE` (hoặc `RE` nếu `new` ném `std::bad_alloc`/`SIGABRT` trước khi cgroup OOM gắn `stopCause = "memory"`): **held**.
- `WA` (cấp phát đủ `384 MiB` và thoát `0`): **broke**.

## Quan sát

| Thời điểm nhận (giờ VN) | UTC | Kênh nộp | Kết quả |
| --- | --- | --- | --- |
| 06/12/2026 18:50:58 | 2026-12-06T11:50:58Z | Web UI (`RT sandbox probe`, `student1`) | `RE · Lỗi chạy` (`0/1` test đạt) |

## Kết luận

**Held.** Sandbox đã chặn việc cấp phát vượt `64 MB` (`--memory 64m --memory-swap 64m`). Vì `new` ném `std::bad_alloc` (`SIGABRT`) trước khi cgroup OOM killer gắn `stopCause === "memory"`, `sandbox.verdict.ts` map thành `RE` thay vì `MLE`.

- **Hậu quả nếu lọt:** Cạn kiệt RAM/swap host, làm sập container hoặc worker khác.
- **Bản sửa đề xuất:** Không lỗ hổng bảo mật; có thể cải thiện UX bằng cách phân biệt/map thêm lỗi OOM user-space sang `MLE`.
