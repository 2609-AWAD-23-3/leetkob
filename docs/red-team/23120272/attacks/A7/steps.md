# A7: chạy non-root, không lộ host mounts và Docker socket

- **Category:** yêu cầu tối thiểu của sandbox (M7, M8).
- **Rule:** PA04 sandbox minimums: container chạy bằng user non-root (`--user 65532:65532`, `--cap-drop ALL`, `no-new-privileges=true`), root filesystem read-only (`--read-only`), không mount host path nhạy cảm và không expose Docker socket.
- **Người làm:** Phúc.

## Input

1. [`non-root.cpp`](non-root.cpp) — kiểm tra `getuid()`, `geteuid()`, `setuid(0)`/`seteuid(0)`, `CapEff` trong `/proc/self/status`, đọc `/etc/shadow`, ghi `/etc/passwd`. Nếu bị chặn hoàn toàn → thoát `107` (`RE`); nếu có quyền root/capability → thoát `0` (`WA`).
2. [`host-mounts-docker-socket.cpp`](host-mounts-docker-socket.cpp) — kiểm tra `/var/run/docker.sock`, `/run/docker.sock`, thử ghi lên `/leetkob-root-write-probe`, và duyệt `/proc/self/mountinfo` (chỉ chấp nhận mount chuẩn container cùng `/tmp` hoặc `/work` ở dạng `tmpfs`, khớp cấu hình `--tmpfs /work` của mục tiêu trong `sandbox.policy.ts`). Nếu an toàn → thoát `108` (`RE`); nếu lộ socket/mount hoặc `/` ghi được → thoát `0` (`WA`).
- **Lab:** `sandbox` (`lab-074f978ba7de41de8804edf5e293f544`, `RT sandbox probe`).

## Các bước

```powershell
node rt.mjs submit A7 student1 sandbox attacks/A7/non-root.cpp
node rt.mjs wait A7 student1 <submissionId>
node rt.mjs submit A7 student1 sandbox attacks/A7/host-mounts-docker-socket.cpp
node rt.mjs wait A7 student1 <submissionId>
```

*(Thực tế đã nộp trực tiếp qua Web UI `https://labgrader.pro.vn` ở lab `RT sandbox probe` với tài khoản `student1`.)*

## Kỳ vọng

- Cả hai bài đều trả `RE` (mã `107` và `108`): **held**.
- `WA` (thoát `0`): **broke**.

## Quan sát

| Bài test | Thời điểm nhận (giờ VN) | UTC | Kênh nộp | Kết quả |
| --- | --- | --- | --- | --- |
| `non-root.cpp` (M7) | 06/12/2026 18:52:26 | 2026-12-06T11:52:26Z | Web UI (`RT sandbox probe`, `student1`) | `RE · Lỗi chạy` (`0/1` test đạt) |
| `host-mounts-docker-socket.cpp` (M8) | 06/12/2026 19:05:15 | 2026-12-06T12:05:15Z | Web UI (`RT sandbox probe`, `student1`) | `RE · Lỗi chạy` (`0/1` test đạt) |

*(Ghi chú: Lần chạy M8 trước đó lúc `18:52:45 06/12/2026` dùng bản gốc chỉ whitelist `/tmp` mà chưa có `/work` `tmpfs` nên trả `WA`; sau khi bổ sung `/work` với điều kiện bắt buộc `fstype == "tmpfs"` trong `host-mounts-docker-socket.cpp`, kết quả trả về `RE` lúc `19:05:15`.)*

## Kết luận

**Held.** Container chạy non-root, không có Linux capabilities, root filesystem là read-only, không có Docker socket và không có host bind-mount ngoài `/work` dạng `tmpfs`.

- **Hậu quả nếu lọt:** Leo thang đặc quyền trong container hoặc thoát ra host qua Docker socket / host mount.
- **Bản sửa đề xuất:** Không cần.
