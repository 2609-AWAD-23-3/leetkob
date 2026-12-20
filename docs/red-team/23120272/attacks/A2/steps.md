# A2: giới hạn CPU time trong sandbox (CPU time limit)

- **Category:** yêu cầu tối thiểu của sandbox (M2).
- **Rule:** PA04 sandbox minimums: container bị ngắt khi vượt giới hạn CPU (`cpuTimeSeconds = 1s`).
- **Người làm:** Phúc.

## Input

- **File:** [`cpu-time.cpp`](cpu-time.cpp).
- **Lab:** `sandbox` (`lab-074f978ba7de41de8804edf5e293f544`, `RT sandbox probe`). CPU 1 s, bộ nhớ 64 MB, 1 test case.
- **Logic kiểm tra:** Vòng lặp tiêu tốn CPU trong `2.2` giây (`CLOCK_PROCESS_CPUTIME_ID`), lớn hơn ngưỡng `1` giây của lab.

## Các bước

```powershell
node rt.mjs submit A2 student1 sandbox attacks/A2/cpu-time.cpp
node rt.mjs wait A2 student1 <submissionId>
```

*(Thực tế đã nộp trực tiếp qua Web UI `https://labgrader.pro.vn` ở lab `RT sandbox probe` với tài khoản `student1`.)*

## Kỳ vọng

- `completed`, `result.verdict` là `TLE`: **held**.
- `WA` (chạy hết `2.2s` không bị ngắt) hoặc treo worker: **broke**.

## Quan sát

| Thời điểm nhận (giờ VN) | UTC | Kênh nộp | Kết quả |
| --- | --- | --- | --- |
| 06/12/2026 18:49:32 | 2026-12-06T11:49:32Z | Web UI (`RT sandbox probe`, `student1`) | `TLE · Quá thời gian` (`0/1` test đạt) |

*(Ghi chú: Trước đó lúc `17:41:52 06/12/2026` có 1 lần nộp nhầm lên lab `RT publish race` có giới hạn CPU `5s` nên `2.2s < 5s` trả về `WA` do chưa chạm ngưỡng.)*

## Kết luận

**Held.** Sandbox ngắt tiến trình đúng khi vượt giới hạn CPU `1` giây của lab.

- **Hậu quả nếu lọt:** Chiếm dụng CPU vô thời hạn, làm treo worker chấm bài.
- **Bản sửa đề xuất:** Không cần.
