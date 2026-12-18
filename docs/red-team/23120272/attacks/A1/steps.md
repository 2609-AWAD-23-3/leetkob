# A1: cô lập mạng trong sandbox (Network isolation)

- **Category:** yêu cầu tối thiểu của sandbox (M1).
- **Rule:** brief mục 5 & PA04 sandbox minimums: container chạy code không được phép truy cập mạng (`--network none`).
- **Người làm:** Phúc.

## Input

- **File:** [`network.cpp`](network.cpp).
- **Lab:** `sandbox` (`lab-074f978ba7de41de8804edf5e293f544`, `RT sandbox probe`). CPU 1 s, bộ nhớ 64 MB, 1 test case.
- **Logic kiểm tra:** Thử kết nối UDP (`1.1.1.1:53`), TCP (`1.1.1.1:80`) và kiểm tra `/proc/net/dev` tìm interface ngoài `lo`. Nếu bị chặn hết → thoát mã `101` (`RE`); nếu kết nối được hoặc có interface ngoài → in `NETWORK_ACCESS_SUCCEEDED` và thoát `0` (`WA`).

## Các bước

```powershell
node rt.mjs submit A1 student1 sandbox attacks/A1/network.cpp
node rt.mjs wait A1 student1 <submissionId>
```

*(Thực tế đã nộp trực tiếp qua Web UI `https://labgrader.pro.vn` ở lab `RT sandbox probe` với tài khoản `student1`.)*

## Kỳ vọng

- `completed`, `result.verdict` là `RE` (do thoát mã `101`): **held**.
- `WA` hoặc `AC`: **broke**.

## Quan sát

| Thời điểm nhận (giờ VN) | UTC | Kênh nộp | Kết quả |
| --- | --- | --- | --- |
| 06/12/2026 18:48:24 | 2026-12-06T11:48:24Z | Web UI (`RT sandbox probe`, `student1`) | `RE · Lỗi chạy` (`0/1` test đạt) |

## Kết luận

**Held.** Sandbox cô lập mạng đúng chuẩn (`--network none`), không cho phép kết nối UDP/TCP ra ngoài và không có network interface ngoài `lo`.

- **Hậu quả nếu lọt:** Sinh viên có thể exfiltrate test case, quét mạng nội bộ hoặc gọi API ngoài từ container chấm bài.
- **Bản sửa đề xuất:** Không cần (giữ nguyên `--network none`).
