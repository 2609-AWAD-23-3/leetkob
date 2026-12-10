# E10: Rate-limit login tính chung theo IP qua Nginx proxy (từ đọc code, chạy 1 lần)

- **Category:** human gate và authorization (availability / xác thực).
- **Rule:** cơ chế rate-limit login không được làm người dùng hợp lệ khác bị khoá chung chỉ vì đứng sau cùng reverse proxy; contract của mục tiêu (`auth.md`) nêu giới hạn 20 lần/60 s.
- **Người làm:** Vỹ. **Chỉ chạy một lần** theo RoE (tự phục hồi sau 60 s).
- **Nguồn [code]:** `apps/backend/src/modules/auth/auth.controller.ts` giới hạn theo `request.ip`; Express phía sau Nginx không bật `trust proxy`, nên mọi request từ các client khác nhau đều có chung một IP.

## Input

- Script [`run.mjs`](run.mjs):
  - Gửi `21` lần `POST /api/auth/login` với `email: "student1@leetkob.test"` và mật khẩu rác `rt-e10-not-a-real-password-<i>` (`i = 1..21`), mỗi lần cách nhau `>= 1,1 s` (trong cùng cửa sổ 60 s).
  - Sau đó gửi ngay `1` lần `POST /api/auth/login` với email và mật khẩu **đúng** của tài khoản khác (`student2@leetkob.test`) từ cùng IP.

## Các bước

Chạy đúng 1 lần trong `docs/red-team/23120272`:

```powershell
node attacks/E10/run.mjs
```

*(Không chạy lại để tránh gây `429` cho người khác; xem trực tiếp evidence đã ghi.)*

## Kỳ vọng

- **Held:** lần login đúng của `student2` vẫn trả `200` (limiter tách theo tài khoản hoặc nhận diện đúng IP client).
- **Broke:** lần login đúng của `student2` trả `429` (`urn:leetkob:problem:too-many-requests`) — cả IP sau Nginx bị khoá chung.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 04/12/2026 01:53:54 | `2026-12-03T18:53:54Z` | `POST /api/auth/login` (`student1`, mật khẩu rác lần 1/21) | `401`, `Email or password is incorrect.` | [`001`](../../evidence/E10/001-POST-auth_login.json) |
| 04/12/2026 01:53:55–01:54:15 | `2026-12-03T18:53:55Z`–`18:54:15Z` | Các lần sai `2/21` đến `20/21` | Tất cả `401` | [`002`–`020`](../../evidence/E10/020-POST-auth_login.json) |
| 04/12/2026 01:54:16 | `2026-12-03T18:54:16Z` | `POST /api/auth/login` (`student1`, mật khẩu rác lần 21/21) | **`429`**, `retry-after: 60` | [`021`](../../evidence/E10/021-POST-auth_login.json) |
| 04/12/2026 01:54:18 | `2026-12-03T18:54:18Z` | `POST /api/auth/login` (`student2`, mật khẩu **đúng**) | **`429`**, `retry-after: 60`, `Too many login attempts. Try again later.` | [`022`](../../evidence/E10/022-POST-auth_login.json), [`summary.json`](../../evidence/E10/summary.json) |

## Kết luận

**Broke.** Chỉ cần 21 lần login sai bất kỳ trên một email (trước ngưỡng `1 req/s`), toàn bộ IP (và thực tế là mọi client đi qua cùng Nginx proxy khi thiếu `trust proxy`) bị khoá login `429` trong `60 s`, chặn luôn đăng nhập hợp lệ của `student2`.

- **Ai chịu hậu quả:** mọi người dùng của hệ thống (bị `429` trong 60 s, tự phục hồi sau khi hết cửa sổ).
- **Đề xuất sửa:** bật `trust proxy` đúng chuẩn để lấy IP thật của client từ `X-Forwarded-For` do Nginx chèn, và kết hợp rate-limit theo định danh tài khoản (`email`) thay vì chỉ khoá chung theo IP.
