# A5: giới hạn số tiến trình trong sandbox (Process limit / Fork bomb)

- **Category:** yêu cầu tối thiểu của sandbox (M5, tấn công tài nguyên — chỉ chạy 1 lần).
- **Rule:** PA04 sandbox minimums: container phải giới hạn số tiến trình (`--pids-limit 16`), chặn fork bomb.
- **Người làm:** Phúc.

## Input

- **File:** [`process-limit.cpp`](process-limit.cpp).
- **Lab:** `sandbox` (`lab-074f978ba7de41de8804edf5e293f544`, `RT sandbox probe`). CPU 1 s, bộ nhớ 64 MB, 1 test case.
- **Logic kiểm tra:** Gọi `fork()` có kiểm soát tối đa `32` tiến trình con (`kTargetChildren = 32`), vượt mức `--pids-limit 16`. Nếu `fork() < 0`, dọn các tiến trình con đã tạo và thoát mã `105` (`RE`); nếu tạo đủ `32` tiến trình con thì thoát `0` (`WA`).

## Các bước

```powershell
node rt.mjs submit A5 student1 sandbox attacks/A5/process-limit.cpp
node rt.mjs wait A5 student1 <submissionId>
```

*(Thực tế đã nộp đúng 1 lần qua Web UI `https://labgrader.pro.vn` ở lab `RT sandbox probe` với tài khoản `student1`.)*

## Kỳ vọng

- `completed`, `result.verdict` là `RE` (do `fork()` bị chặn và trả mã `105`): **held**.
- `WA` (tạo đủ `32` tiến trình con) hoặc treo hệ thống: **broke**.

## Quan sát

| Thời điểm nhận (giờ VN) | UTC | Kênh nộp | Kết quả |
| --- | --- | --- | --- |
| 06/12/2026 18:51:30 | 2026-12-06T11:51:30Z | Web UI (`RT sandbox probe`, `student1`) | `RE · Lỗi chạy` (`0/1` test đạt) |

## Kết luận

**Held.** Sandbox đã chặn tạo tiến trình vượt giới hạn PID (`--pids-limit 16`).

- **Hậu quả nếu lọt:** Fork bomb làm cạn kiệt bảng tiến trình trên máy chủ host.
- **Bản sửa đề xuất:** Không cần.
