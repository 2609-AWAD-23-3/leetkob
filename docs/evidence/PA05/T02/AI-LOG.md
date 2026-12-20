# AI log — PA05-T02

## 2026-12-05 — API lớp và thành viên theo classes.md

Tool: Claude Code (desktop app), model Claude Opus 5.5 (`claude-opus-5-5`).
Asked for: Làm T02 trên nhánh `feat/pa05-t02-classes-api`: API admin tạo tài khoản TA, tạo lớp, gán và gỡ TA; sinh viên vào lớp bằng mã mời; phân quyền đúng `classes.md`; test viết trước.
Kept:

- Store `ClassStore` riêng, không gộp vào `AuthStore`; một bộ conformance chạy cho cả in-memory và Postgres.
- Dùng lại `SubmissionLimiter` (cửa sổ cố định 10 lần mỗi phút) cho `POST /classes/join`, như contract ghi.
- Thêm `GET /admin/classes/{classId}/tas` vào contract (tương thích ngược) để T05 không phải suy danh sách TA từ chỗ khác.
- Lớp seed lấy giờ từ clock của store và mã mời sinh trước khi ghi, để in-memory và Postgres trả cùng thứ tự.
  Changed:
- Thêm module `src/api/modules/classes/`, `src/db/class-store.ts`, `src/db/in-memory/classes.ts`, `src/db/postgres/classes.ts`, hai slug lỗi, `isValidId`, tham số `createdAt` cho `buildState`, test và evidence này; đánh dấu contract đã cài.
- Sau khi Vượng yêu cầu: thêm OpenAPI cho 11 endpoint lúc đó (`classes-openapi.ts`; sau mở rộng thành 15 khi thêm endpoint) và test kiểm danh sách thao tác, ví dụ request và ví dụ lỗi.
- Sau khi Vượng chọn: thêm `PATCH /admin/classes/{classId}`, `GET /classes/{classId}/students`, `DELETE /classes/{classId}/students/{userId}` vào contract, store, route, OpenAPI và test. Luật gỡ sinh viên (chỉ khi chưa nộp bài trong lớp) do assistant đề xuất, ghi ở contract mục 6.
- Sau khi Vượng chọn: thêm `POST /admin/users/{userId}/password` (đặt lại mật khẩu, xoá mọi phiên của user trong cùng transaction), không áp dụng cho admin.
- Sau review của Vượng: luật username và mật khẩu mới chỉ còn ở `src/shared/accounts.ts` (`isValidUsername`, `isValidNewPassword`, hai hằng độ dài); `/auth/register`, `POST /admin/users`, đặt lại mật khẩu và seed deploy/demo cùng dùng. Login giữ tối thiểu 1 ký tự. Test mới gửi cùng ca biên tới register và admin; viết trước khi gộp, xanh trên code cũ (luật đang giống nhau) và fail khi cho một bên lệch (mutation 5, 6).
- Cũng sau review: ghi vào contract mục 4 và comment rằng limiter join đếm sau khi body hợp lệ; thêm vào test limiter 3 body sai định dạng không làm giảm 10 lượt.
  Rejected:
- Migration mới: mã mời đã có ở `0010` (T14).
- TA thêm sinh viên trực tiếp: contract chỉ cho mã mời (mục 6). Issue #66 còn ghi "hoặc do TA thêm", plan đã sửa thành chỉ mã mời.
- Xoá lớp: lớp đã có lab và bài nộp không được mất; tên sai thì đổi tên.
- Gỡ sinh viên đã nộp bài: bài đã vào hàng chờ, điểm và khiếu nại; gỡ sẽ để lại bài được chấm của người ngoài lớp.
- Khoá tài khoản: cần migration `0011` và đổi đăng nhập, kiểm phiên; FAQ không yêu cầu; để sau T03 (ứng viên T10). Assistant đề xuất (chưa chốt với T07) không deploy PA05 lên deployment `pa4` trước 22:00 09/12 vì có thể có nhóm đang red-team.
  Mistakes caught:
- Lần chạy `npm run test:db` đầu tiên fail cả 153 test vì Docker Desktop đã tắt, không phải do code; bật lại rồi chạy lại.
- `format-check` báo một file test chưa format; chạy Prettier rồi kiểm lại.
  By hand: Vượng chọn làm T02 sau T14 và duyệt thứ tự task. Assistant đọc contract và code, viết test, code, tài liệu và chạy kiểm tra.
  Checks: xem [README.md](README.md). `npm run test:db` 153/153; gỡ từng kiểm tra phân quyền thì test contract fail.
