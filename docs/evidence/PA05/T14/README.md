# Evidence — PA05-T14: chốt schema database PA05

Issue [#113](https://github.com/2609-AWAD-23-3/leetkob/issues/113). Thực hiện: Vượng. Reviewer: Phúc. Thiết kế: [data-model.md mục 0](../../../architecture/data-model.md).

## Phạm vi

- Migration `0010_pa05_classes_appeals_marks` ([src/db/migrations/](../../../../src/db/migrations/0010_pa05_classes_appeals_marks.ts)): mã mời và `created_at` của lớp, bảng `appeals` và `mark_events`, index, và 7 trigger giữ quy tắc của contract.
- Seed load test cho T08 ([load-accounts.ts](../../../../src/db/seeds/load-accounts.ts), `npm run db:seed:load`): lớp `pa5-load-class`, một TA và 80 sinh viên, mật khẩu từ `DEPLOY_LOAD_PASSWORD`.
- `jobs.trace_context` đã có ở `0009` (T06, PR #118), không làm lại.
- Không đổi API, store in-memory hay worker; phần đó thuộc T02, T03.

## Kiểm tra

Chạy trên working tree tách từ `develop` `2cb1b4b` (đã có #111 và #115), trước khi commit. Node v24.22.3, npm 11.19.1, PostgreSQL 17.11 (`docker/compose.postgres.yml`), Windows 11.

| Lệnh | Exit | Kết quả |
| --- | ---: | --- |
| `npm ci --ignore-scripts` | 0 | |
| `npm run build` | 0 | |
| `npm run lint` | 0 | |
| `npm run type-check` | 0 | |
| `npm run format-check` | 0 | |
| `npm test` (có `TEST_DATABASE_URL`) | 0 | 803 pass, 0 fail, 0 skip |
| `npm run test:db` | 0 | 141 pass, 0 fail ([test-db.txt](test-db.txt)) |
| `git diff --check` | 0 | |

Mốc trước T14: `npm run test:db` trên `develop` `cf36a6b` (đã có `0009`) là 113/113 pass. `npm ci` chạy trên `cf36a6b`; lockfile gốc không đổi tới `2cb1b4b`.

**Test viết trước.** Bốn ràng buộc thêm sau review (event `appeal-accepted` cần appeal đã `accepted`, `review_decisions` chỉ thêm dòng và dừng ở Publish, `publications` không sửa xoá) có test chạy đỏ trước khi viết trigger: 24 pass, 4 fail ([red-before-triggers.txt](red-before-triggers.txt)).

**Test bắt được khi gỡ ràng buộc.** Thêm tạm `DROP TRIGGER` cho cả 7 trigger ở cuối migration rồi chạy file test: 9 test fail, mỗi trigger ít nhất một ([mutation-no-triggers.txt](mutation-no-triggers.txt)). Các lệnh ở bảng trên chạy trước phép thử này; sau phép thử, migration được chép lại từ bản sao lưu (không còn `DROP TRIGGER`) và build lại. Sau đó chỉ sửa tài liệu (plan, evidence), đã chạy lại `format-check` và `git diff --check`.

Hai test cũ trong `tests/integration/postgres-store.test.mjs` liệt kê cứng danh sách migration đã áp dụng, nên phải thêm `0010`. Một chỗ đếm cứng `9` đổi thành độ dài danh sách. Không assertion nào bị nới.

## Chưa làm

- Chạy migration trên bản sao dữ liệu deployment thật (checklist review của Phúc). Test `upgrade` chỉ giả lập database đã có lớp từ `0001`–`0009`.
- CI trên PR chưa chạy.
- Báo T08 (Vỹ) tên tài khoản `pa5.load*` và biến `DEPLOY_LOAD_PASSWORD`; đặt biến trên server khi deploy (T07).
