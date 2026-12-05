# Evidence — PA05-T02: API admin, lớp và thành viên

Issue [#66](https://github.com/2609-AWAD-23-3/leetkob/issues/66). Thực hiện: Vượng. Reviewer: Vỹ. Contract: [classes.md](../../../contract/classes.md).

## Phạm vi

- Module [`src/api/modules/classes/`](../../../../src/api/modules/classes/index.ts): 15 endpoint của `classes.md`. Năm endpoint thêm vào contract trong T02 (tương thích ngược, cho các màn của T05): `POST /admin/users/{userId}/password` (admin đặt lại mật khẩu TA hoặc sinh viên, kết thúc mọi phiên của user đó), `GET /admin/classes/{classId}/tas`, `PATCH /admin/classes/{classId}` (đổi tên lớp), `GET /classes/{classId}/students`, `DELETE /classes/{classId}/students/{userId}` (gỡ sinh viên vào nhầm, chỉ khi chưa nộp bài trong lớp).
- Store `ClassStore` ([class-store.ts](../../../../src/db/class-store.ts)) có bản in-memory và Postgres, chạy chung một bộ conformance.
- OpenAPI ở `/docs` cho cả 15 endpoint ([classes-openapi.ts](../../../../src/api/modules/api-docs/classes-openapi.ts)), thẻ `Admin` và `Classes`.
- Lỗi mới theo contract: `not-a-ta` (409), `invite-code-invalid` (404), `student-has-submissions` (409).
- Không migration mới: mã mời, `created_at` và ràng buộc tên lớp đã có ở `0010` (T14).
- Seed: `npm run db:seed:deploy` đã tạo admin, 2 TA ở 2 lớp, 2 sinh viên cùng lớp với TA thứ nhất; `npm run db:seed:load` (T14) tạo 1 TA và 80 sinh viên. Không sửa database tay.

## Kiểm tra

Chạy trên `develop` `0e2be81` + thay đổi của T02 (gồm phần sửa sau review: luật tài khoản dùng chung, ghi chú limiter join), trước khi commit. Node v24.22.3, npm 11.19.1, PostgreSQL 17 (`docker/compose.postgres.yml`), Windows 11.

| Lệnh | Exit | Kết quả |
| --- | ---: | --- |
| `npm run build` | 0 | |
| `npm run lint` | 0 | |
| `npm run type-check` | 0 | |
| `npm run format-check` | 0 | |
| `npm test` (không đặt `TEST_DATABASE_URL`) | 0 | 697 test: 693 pass, 0 fail, 4 skip (các suite Postgres) |
| `npm run test:db` | 0 | 153 pass, 0 fail ([test-db.txt](test-db.txt)), gồm 11 test `postgres classes` |
| `git diff --check` | 0 | |

**Test viết trước.** Đặt lại mật khẩu: 3 test đỏ trước khi có code, 21 test khác vẫn xanh ([red-password-reset.txt](red-password-reset.txt)). Ba endpoint thêm sau (đổi tên lớp, danh sách sinh viên, gỡ sinh viên) có 7 test chạy đỏ trước khi có code, 14 test cũ vẫn xanh ([red-added-endpoints.txt](red-added-endpoints.txt)).

**Test viết trước (đợt đầu).** `tests/support/class-conformance.mjs` (7 test, chạy cho cả in-memory và Postgres) và `tests/contract/classes.test.mjs` (7 test đầu) viết trước khi có code: 14/14 fail ([red-before-implementation.txt](red-before-implementation.txt)).

**Test bắt được khi gỡ phân quyền.** Gỡ tạm từng kiểm tra trong module rồi chạy test lớp ([mutation-authorization.txt](mutation-authorization.txt)):

- Bỏ kiểm role: test "role is checked before lookup" fail.
- Bỏ kiểm thành viên lớp: hai test "TA and student of another class get the same 404" và "a removed TA gets the same 404" fail.

- Bỏ luật "đã nộp bài thì không gỡ" ở cả hai store: 3 test fake/contract và test `postgres classes: removeStudent` fail.

- Đặt lại mật khẩu mà không xoá phiên ở cả hai store: test fake, test contract và test `postgres classes: resetPassword` fail.

- Cho `POST /admin/users` nhận username tới 40 ký tự (mutation 5) hoặc mật khẩu 14 ký tự (mutation 6), sửa trên `dist/` đã build: test "admin-created accounts follow the same username and password rules as /auth/register" fail.

Sau mỗi lần thử, file được chép lại từ bản sao lưu (mutation 1–4: build lại) rồi chạy lại các test vừa fail: đều pass.

## Hành vi chính đã có test

- Role kiểm trước mọi tra cứu: TA, sinh viên gọi `/admin/...` nhận `403` cả khi lớp không tồn tại.
- TA lớp khác, sinh viên lớp khác, TA đã bị gỡ: `404 not-found` giống hệt lớp không tồn tại.
- Sinh viên không thấy `inviteCode`, `taCount`, `studentCount`.
- Không tạo `admin` qua API (`400 validation`, có `errors`).
- `POST /admin/users`, `POST /admin/users/{userId}/password` và `/auth/register` dùng chung một luật từ [`src/shared/accounts.ts`](../../../../src/shared/accounts.ts) (`isValidUsername`, `isValidNewPassword`, `PASSWORD_MIN_LENGTH`, `PASSWORD_MAX_LENGTH`); seed deploy và demo cũng dùng các hằng này. Một test gửi cùng 12 ca biên (username 2/3/32/33 ký tự, ký tự lạ, chữ hoa; mật khẩu 14/15/128/129 ký tự, emoji, surrogate lẻ) tới cả hai endpoint và đòi cùng kết quả.
- `POST /classes/join`: không phân biệt hoa thường, bỏ khoảng trắng; vào lại trả `200`; quá 10 lần mỗi phút mỗi sinh viên trả `429` kèm `Retry-After`, sinh viên khác không bị ảnh hưởng. Limiter đếm sau khi body hợp lệ, trước khi tra mã: mọi lần thử mã đều bị đếm; body sai định dạng nhận `400` và không bị đếm vì không thử được mã nào (contract mục 4).
- Đổi mã mời: mã cũ hết hiệu lực, thành viên giữ nguyên.
- Đổi tên lớp giữ mã mời, thành viên và lab; chỉ admin làm được.
- Danh sách sinh viên: admin và TA của lớp xem được; sinh viên nhận `403`, TA lớp khác nhận `404`.
- Gỡ sinh viên: admin hoặc TA của lớp; gỡ lại hoặc gỡ người không phải thành viên trả `204`; sinh viên đã nộp bài trong lớp trả `409 student-has-submissions`; sinh viên bị gỡ nhận `404` như người ngoài lớp và vào lại được bằng mã mời.
- Đặt lại mật khẩu: chỉ admin; không áp dụng cho tài khoản admin (`403`); mật khẩu 15–128 ký tự; chỉ lưu bản băm; phiên cũ của user đó trả `401`, phiên của người khác giữ nguyên; đăng nhập bằng mật khẩu mới được.
- OpenAPI liệt kê đúng 15 thao tác, đều cần Bearer; ví dụ request chạy được trên API và ví dụ lỗi (`not-a-ta`, `invite-code-invalid`, `not-found`, `forbidden`) trùng với câu trả lời thật.

## Chưa làm

- Ghép `web/` (trang Vào lớp của T04 đang dùng fixture) và màn admin, TA thuộc T04 và T05.
- Checklist review của Vỹ: gửi direct request bằng TA lớp khác và sinh viên lớp khác trên bản chạy thật.
