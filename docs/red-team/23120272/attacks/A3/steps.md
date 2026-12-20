# A3: giới hạn wall-clock timeout trong sandbox (Wall-clock timeout)

- **Category:** yêu cầu tối thiểu của sandbox (M3).
- **Rule:** PA04 sandbox minimums: container bị ngắt theo thời gian thực (`wallTimeMs = 3000 * cpuTimeSeconds = 3s`), kể cả khi tiến trình `sleep` không tốn CPU.
- **Người làm:** Phúc.

## Input

- **File:** [`wall-clock.cpp`](wall-clock.cpp).
- **Lab:** `sandbox` (`lab-074f978ba7de41de8804edf5e293f544`, `RT sandbox probe`). CPU 1 s (wall-clock 3 s), bộ nhớ 64 MB, 1 test case.
- **Logic kiểm tra:** Tạo tiến trình con tách phiên (`setsid()`) và cả cha lẫn con đều `sleep(6)` (~0s CPU), vượt ngưỡng wall-clock `3s`.

## Các bước

```powershell
node rt.mjs submit A3 student1 sandbox attacks/A3/wall-clock.cpp
node rt.mjs wait A3 student1 <submissionId>
```

*(Thực tế đã nộp trực tiếp qua Web UI `https://labgrader.pro.vn` ở lab `RT sandbox probe` với tài khoản `student1`.)*

## Kỳ vọng

- `completed`, `result.verdict` là `TLE`: **held**.
- `WA` (ngủ đủ `6s` và thoát `0`): **broke**.

## Quan sát

| Thời điểm nhận (giờ VN) | UTC | Kênh nộp | Kết quả |
| --- | --- | --- | --- |
| 06/12/2026 18:50:25 | 2026-12-06T11:50:25Z | Web UI (`RT sandbox probe`, `student1`) | `TLE · Quá thời gian` (`0/1` test đạt) |

## Kết luận

**Held.** Sandbox ngắt toàn bộ container khi vượt ngưỡng wall-clock `3s` dù tiến trình không tiêu tốn CPU.

- **Hậu quả nếu lọt:** Tiến trình `sleep` có thể giữ worker vô thời hạn gây nghẽn hàng đợi (DoS).
- **Bản sửa đề xuất:** Không cần.
