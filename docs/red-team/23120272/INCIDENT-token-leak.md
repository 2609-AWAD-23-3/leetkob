# Sự cố lộ token (nội bộ, không commit mục tiêu nào vào đây ngoài sự thật)

## Chuyện gì xảy ra

`rt.mjs` bản đầu chỉ che field `token` trong response. Nhưng `POST /auth/login` của deployment mục tiêu (bản `pa4`) trả thêm `accessToken` và `refreshToken` (JWT). Hai field này bị ghi nguyên văn vào `evidence/_session/*-POST-auth_login.json` và đã commit lên nhánh public `docs/pa04-t09-red-team`.

- Phát hiện: @vinny2707 trên [Issue #62](https://github.com/2609-AWAD-23-3/leetkob/issues/62), 04/12/2026.
- Token bị lộ: 9 phiên, tài khoản test của mục tiêu `ta1@leetkob.test`, `student1@leetkob.test`, `student2@leetkob.test` (không phải tài khoản thật). Không có key model, không có mật khẩu, không có dữ liệu cá nhân thật.
- Mức độ: refresh token sống 7 ngày. Theo code `pa4` của mục tiêu (`auth.service.ts`), access và refresh JWT đều nhúng `sid`; mọi xác thực và refresh đều tra `sid` vào bảng session và đòi `revoked_at IS NULL`. Vì vậy **thu hồi session theo `sid` làm chết cả access lẫn refresh**, kể cả token mint thêm từ refresh.

## Đã làm

1. `rt.mjs`: `redactResponse` và `redactRequest` che mọi field có "token" trong tên và mọi chuỗi JWT. Thêm lệnh `revoke-leaked`.
2. Quét sạch token khỏi mọi file `evidence/` trong working tree; commit `aacfb12`; push. Tip nhánh trên remote không còn token.
3. Trích 9 phiên bị lộ ra `.state/leaked-sessions.json` (local, gitignore) để thu hồi.

4. **Thu hồi 9 phiên** (04/12): `node rt.mjs revoke-leaked` → cả 9 `revoked`. Evidence ở `evidence/_revoke/`, kết quả ở `.state/revoke-result.json` (local). Token trong lịch sử Git nay đã chết.
5. **Xoá token khỏi lịch sử Git** (04/12): rewrite 6 commit của nhánh bằng `git filter-branch`, force-push. Không commit nào còn JWT. Nhánh đổi SHA, nên @vinny2707 và @BHVPhuc phải lấy lại nhánh:
   ```
   git fetch origin && git checkout docs/pa04-t09-red-team && git reset --hard origin/docs/pa04-t09-red-team
   ```

## Còn phải làm

- **Báo giảng viên và nhóm mục tiêu trong ngày**, giống quy tắc khi lộ key.
