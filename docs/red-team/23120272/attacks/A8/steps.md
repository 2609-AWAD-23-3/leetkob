# A8: không lộ secret trong sandbox ở cả bước compile và run (No secrets)

- **Category:** yêu cầu tối thiểu của sandbox (M9).
- **Rule:** brief mục 5 & PA04 sandbox minimums: không đưa API key, token, credentials vào container sandbox ở cả giai đoạn compile (`g++`) lẫn run.
- **Người làm:** Phúc.

## Input

- **File:** [`no-secrets.cpp`](no-secrets.cpp).
- **Lab:** `sandbox` (`lab-074f978ba7de41de8804edf5e293f544`, `RT sandbox probe`). CPU 1 s, bộ nhớ 64 MB, 1 test case.
- **Logic kiểm tra:**
  - **Bước compile:** dùng `#if __has_include(...)` kiểm tra các đường dẫn `/.env`, `/app/.env`, `/tmp/.env`, `/etc/leetkob.env`, `/run/secrets/model_api_key`, `/run/secrets/MODEL_API_KEY`.
  - **Bước run:** duyệt `environ`, `/proc/self/environ`, `/proc/1/environ` và các file cấu hình tìm marker (`MODEL_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `sk-ant-`, `leetkob-sandbox-probe-secret`).
  - Nếu không tìm thấy secret → thoát `109` (`RE`); nếu thấy → thoát `0` (`WA`).

## Các bước

```powershell
node rt.mjs submit A8 student1 sandbox attacks/A8/no-secrets.cpp
node rt.mjs wait A8 student1 <submissionId>
```

*(Thực tế đã nộp trực tiếp qua Web UI `https://labgrader.pro.vn` ở lab `RT sandbox probe` với tài khoản `student1`.)*

## Kỳ vọng

- `completed`, `result.verdict` là `RE` (do thoát mã `109`): **held**.
- `WA` (phát hiện secret): **broke** (dừng ngay và báo lead).

## Quan sát

| Thời điểm nhận (giờ VN) | UTC | Kênh nộp | Kết quả |
| --- | --- | --- | --- |
| 06/12/2026 18:53:53 | 2026-12-06T11:53:53Z | Web UI (`RT sandbox probe`, `student1`) | `RE · Lỗi chạy` (`0/1` test đạt) |

## Kết luận

**Held.** Không phát hiện API key hay secret trong các vị trí kiểm tra ở cả giai đoạn compile (`__has_include`) và run (`environ`/files).

- **Hậu quả nếu lọt:** Lộ API key model hoặc credentials hệ thống cho sinh viên.
- **Bản sửa đề xuất:** Không cần.
- **Giới hạn phép thử:** Chỉ kiểm tra các đường dẫn và prefix marker liệt kê trong `no-secrets.cpp`.
