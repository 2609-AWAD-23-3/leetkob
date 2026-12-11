# AI log — PA05-T03

## 2026-12-05 — API điểm, chỉnh điểm và appeals theo marks-appeals.md

Tool: Claude Code (desktop app), model Claude Opus 5.5 (`claude-opus-5-5`).
Asked for: Làm T03 trên nhánh `feat/pa05-t03-marks-appeals`: đọc Issue #67 và báo lại yêu cầu, rồi làm theo kế hoạch đã báo (test trước, store in-memory và Postgres, module 8 endpoint, OpenAPI, evidence).
Kept:

- Một hàm `computeMark` dùng chung cho cả hai store; Postgres chỉ đọc dữ liệu rồi gọi hàm này, để điểm không lệch giữa in-memory và Postgres.
- Thứ tự kiểm appeal của contract mục 4 (A2 trước A1); API kiểm bước 3–5 trước body, store kiểm lại bước 4–9 trong transaction khoá dòng submission.
- Dùng lại `COUNTED_SUBMISSIONS_SQL` và `countedSubmissions` để review queue, Publish và appeal chọn cùng một bài được tính.
- Dùng lại `notifyMarkChanged` có sẵn; sự kiện `mark` phát cả khi reject (appeal của sinh viên đổi trạng thái), không phát khi tạo appeal.
  Changed:
- Thêm `src/db/mark-store.ts`, `src/db/in-memory/marks.ts`, `src/db/postgres/marks.ts`, module `src/api/modules/marks/`, `marks-openapi.ts`, 8 slug lỗi và 3 member mở rộng của problem (`appealId`, `appealDeadline`, `appealStatus`), test và evidence này.
- Contract: đánh dấu đã cài; đổi member `status` của `appeal-already-decided` thành `appealStatus` vì `status` của RFC 9457 là mã HTTP (assistant phát hiện khi viết test, ghi ở mục 7).
- Sau review của Vượng: thêm test quyết định appeal đồng thời (bỏ khoá trong `decideAppeal` thì đỏ với `23001`, Vượng phát hiện bằng script riêng) và test giờ appeal lấy lúc request tới; sửa hai store đọc giờ ngay khi vào `createAppeal`, trước khi chờ khoá. Vượng cũng nhắc nêu rõ việc đổi tên `appealStatus` trong PR để Phúc đồng ý.
  Rejected:
- Migration mới: `appeals`, `mark_events` và trigger đã có ở `0010` (T14).
- Reopen: FAQ-14 không cho; sửa quyết định sai bằng chỉnh điểm có lý do.
- Bảng điểm lưu sẵn: contract và T14 chọn tính từ `verdicts`, `appeals`, `mark_events`.
  Mistakes caught:
- `const x = (): never => …` không thu hẹp kiểu trong TypeScript; đổi sang khai báo `function`.
- Tài liệu OpenAPI là 3.0.3, không nhận `type: 'null'`; đổi sang `nullable: true` (với `$ref` thì bọc `allOf`).
- Mutation bỏ khoá dòng submission ở Postgres lúc đầu không làm test fail. Assistant viết script riêng và tìm ra nguyên nhân: các kết nối pool mở lần lượt nên không có race thật. Test giờ mở sẵn kết nối rồi gửi 8 appeal; bỏ khoá thì fail 3/3 lần.
- Docker Desktop đã tắt nên lần chạy Postgres đầu lỗi `ECONNREFUSED`; bật lại rồi chạy lại.
- Vượng phát hiện khi review: assistant chưa có test nào bắt được việc bỏ khoá trong `decideAppeal`, và đã đọc giờ appeal sau khi giữ khoá thay vì lúc request tới. Cả hai đã có test đỏ trước khi sửa ([red-arrival-time.txt](red-arrival-time.txt), mutation 11).
  By hand: Vượng yêu cầu đọc Issue #67, duyệt danh sách yêu cầu và chỗ lệch, rồi cho làm. Assistant đọc contract và code, viết test, code, tài liệu và chạy kiểm tra.
  Checks: xem [README.md](README.md). `npm test` 716 pass, 4 skip; `npm run test:db` 165/165; gỡ từng kiểm tra trong 11 lần thử thì lần nào cũng có test fail.

## 2026-12-11 — Ẩn trạng thái điểm của lab nháp

- **Tool:** OpenAI Codex, sửa và kiểm tra local theo yêu cầu của Vượng.
- **Changed:** Dùng `labPhase` và clock của module marks để trả `404 not-found` cho sinh viên trước giờ mở lab. Test contract kiểm tra trước giờ mở 1 ms, đúng giờ mở và quyền của TA.
- **Rejected:** Dựa vào riêng quyền thành viên lớp. Vỹ phát hiện kiểm tra này chưa đủ khi ghép màn sinh viên với API thật ở #130, ghi ở Issue #67.
- **Checks:** Bản sửa local trên `develop` tại `8316914`. `npm run lint`, `npm run format-check`, `npm run type-check`, `npm test` (737 pass, 4 skip) và `git diff --check` đều exit 0. Test quyền dùng fixture in-memory với clock xác định. Chưa kiểm trên deployment.
