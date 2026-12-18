# Evidence — PA05-T03: API điểm, chỉnh điểm và appeals

Issue [#67](https://github.com/2609-AWAD-23-3/leetkob/issues/67). Thực hiện: Vượng. Reviewer: Phúc. Contract: [marks-appeals.md](../../../contract/marks-appeals.md).

## Phạm vi

- Module [`src/api/modules/marks/`](../../../../src/api/modules/marks/index.ts): 8 endpoint của `marks-appeals.md`.
  - Sinh viên: đọc điểm của mình (`GET /labs/{labId}/marks/mine`), đọc điểm một bài, appeal một khoản trừ, xem appeal.
  - TA của lớp: bảng điểm lab, đọc điểm một bài, chỉnh điểm sau Publish, danh sách appeal, quyết định appeal.
- Store `MarkStore` ([mark-store.ts](../../../../src/db/mark-store.ts)) có bản in-memory và Postgres, chạy chung một bộ conformance. Điểm được tính ở một hàm dùng chung `computeMark`, nên hai store không tính lệch nhau.
- OpenAPI ở `/docs` cho cả 8 endpoint ([marks-openapi.ts](../../../../src/api/modules/api-docs/marks-openapi.ts)), thẻ `Marks`.
- Không có migration mới: bảng `appeals`, `mark_events` và các trigger đã có ở `0010` (T14). Publish đã phát `published` từ trước; T03 phát `mark` bằng `pg_notify` trong cùng transaction khi quyết định appeal hoặc chỉnh điểm, nên sự kiện chỉ đi ra sau khi commit.

## Kiểm tra

Chạy trên `develop` `3cebe0a` + thay đổi của T03 (gồm phần sửa sau review của Vượng), trước khi commit. Node v24.22.3, npm 11.19.1, PostgreSQL 17 (`docker/compose.postgres.yml`), Windows 11.

| Lệnh | Exit | Kết quả |
| --- | ---: | --- |
| `npm run build` | 0 | |
| `npm run lint` | 0 | |
| `npm run type-check` | 0 | |
| `npm run format-check` | 0 | |
| `npm test` (không đặt `TEST_DATABASE_URL`) | 0 | 720 test: 716 pass, 0 fail, 4 skip (các suite Postgres) |
| `npm run test:db` | 0 | 165 pass, 0 fail ([test-db.txt](test-db.txt)), gồm 12 test `postgres marks` |
| `git diff --check` | 0 | |

**Test viết trước.** 10 test conformance (`tests/support/mark-conformance.mjs`) và 10 test contract (`tests/contract/marks.test.mjs`) viết trước khi có code: 20/20 fail ([red-before-implementation.txt](red-before-implementation.txt)). Test OpenAPI viết sau, khi đã có module.

**Test bắt được khi gỡ từng kiểm tra.** Sửa file đã build trong `dist/`, chạy test, rồi chép lại bản gốc ([mutation-guards.txt](mutation-guards.txt)). Cả 11 lần đều có test fail:

| Gỡ | Test fail |
| --- | --- |
| Kiểm role | "role is checked before any lookup" |
| Kiểm chủ bài (A2) | test A2 và test đọc điểm sau Publish |
| Kiểm Publish trước body (A1) | test A1 |
| Ẩn điểm trước Publish (FAQ-08) | "before Publish a student sees only…" |
| Hạn 7 ngày (in-memory, Postgres) | test hạn của store và của API |
| Một appeal mỗi khoản trừ | 6 test, gồm appeal đồng thời và không reopen |
| Ghi `mark_events` khi accept (in-memory, Postgres) | test accept đổi điểm |
| Khoá dòng submission ở Postgres khi tạo appeal | "postgres marks: concurrent appeals…" |
| Khoá dòng submission ở Postgres khi quyết định appeal | "postgres marks: concurrent decisions…" |

**Sau review của Vượng.** Thêm hai test vào bộ conformance:

- **Quyết định đồng thời:** mở sẵn kết nối, gửi 6 quyết định (xen kẽ accept và reject) lên một appeal. Phải có đúng một `decided`; các lệnh còn lại nhận `already-decided` với trạng thái của lệnh thắng; appeal, điểm và history đều theo lệnh thắng. Bỏ khoá dòng trong `decideAppeal` (mutation 11) thì test đỏ 3/3 lần, Postgres trả `23001` từ trigger (API sẽ thành `500` thay vì `409`).
- **Giờ appeal lấy lúc request tới:** request tới trước hạn 1 ms, nhưng đồng hồ đã qua hạn khi store giữ được khoá. Trước khi sửa, bản Postgres trả `window-closed` ([red-arrival-time.txt](red-arrival-time.txt)); bản in-memory chạy đồng bộ nên vẫn xanh. Sau khi sửa, cả hai store đọc giờ ngay khi vào `createAppeal`, trước khi chờ khoá, giống `submit` với `submittedAt`. API vẫn tra quyền sở hữu và Publish trước khi gọi store, nên giờ này muộn hơn lúc request tới vài truy vấn đọc, không phải thời gian chờ khoá.

Mutation 1–10 chạy trước khi có hai test này; mutation 11 chạy sau.

Lần thử đầu, bỏ khoá dòng submission ở Postgres mà test appeal đồng thời vẫn xanh. Lý do: các kết nối của pool mở lần lượt, nên các appeal không thật sự chạy chồng lên nhau. Test giờ mở sẵn 4 kết nối rồi mới gửi 8 appeal cùng lúc. Khi đó bản không khoá fail 3/3 lần (Postgres trả `23505` vì trùng UNIQUE), còn bản có khoá pass 3/3 lần.

## Hành vi chính đã có test

- Role kiểm trước mọi tra cứu: admin và sai role nhận `403`, kể cả với lab hay bài không tồn tại.
- **A1 (bước 2):** appeal trước Publish trả `409 appeal-before-publish`, kể cả khi body bịa hoặc rỗng.
- **A2 (bước 6):** appeal bài của người khác trả `404 submission-not-found`, trước và sau Publish; câu trả lời giống hệt bài không tồn tại.
- Thứ tự kiểm theo contract mục 4: A2, A1, `submission-not-counted`, body `400`, hạn `appeal-window-closed` (đúng 7 × 24 giờ theo giờ server, kèm `appealDeadline`), `deduction-not-found`, `appeal-already-exists` (kèm `appealId`).
- 8 appeal đồng thời trên một khoản trừ chỉ tạo một appeal; các lần còn lại nhận `appeal-already-exists`. HTTP: một `201`, một `409`.
- Trước Publish sinh viên chỉ nhận `{ labId, published: false }`; đọc điểm một bài trả `409 lab-not-published`. Sau Publish chỉ thấy khoản trừ (`constraintId`, `constraintText`, `deduction`, `evidence`, `reason`, `status`, `appeal`), không có verdict, `unsure`, mẫu hay quyết định của TA.
- Điểm: AC có base 10, bài khác 0 và không có khoản trừ; khoản trừ là constraint TA xác nhận `violation`; evidence lấy dòng TA chọn nếu có; không nộp bài thì điểm 0.
- Reject có lý do: điểm giữ nguyên; sinh viên thấy lý do, người quyết định và thời điểm. Quyết định lần hai trả `409 appeal-already-decided` (kèm `appealStatus`); appeal lại khoản trừ đó trả `appeal-already-exists`, nên không có reopen.
- Accept: khoản trừ thành `removed`, điểm đổi ngay (3 → 7), ghi `MarkEvent` `appeal-accepted` có ai, khi nào, vì sao.
- Chỉnh điểm: cần Publish và đúng bài được tính; điểm 0–10, tối đa hai chữ số thập phân, có lý do; history giữ điểm cũ; appeal đang pending vẫn pending; accept sau đó thắng chỉnh điểm (contract "Which mark wins").
- Quyết định appeal và chỉnh điểm phát sự kiện `mark` cho đúng sinh viên đó (in-memory và Postgres).
- OpenAPI liệt kê đúng 8 thao tác, đều cần Bearer. Các ví dụ request chạy được trên API thật; ví dụ lỗi A1 và `appeal-already-decided` trùng với câu trả lời thật.

## Lệch với Issue và contract

- Issue liệt kê A1 trước A2. Contract mục 4 chốt A2 (bước 3) trước A1 (bước 4); hai bên đều đặt A1 trước kiểm body. Code theo contract.
- Contract ghi member `status` cho `appeal-already-decided`. Trong RFC 9457, `status` là mã HTTP, nên T03 đổi tên member thành `appealStatus` và ghi lý do ở contract mục 7. Web client chưa đọc member này. Mục 7 cũng nói đổi tên cần version mới; T03 giữ version 1 vì chưa client nào dùng member này. Cần Phúc đồng ý trong review.
- Ô "Migration `appeals` và `mark_events`" của checklist thực hiện đã làm ở T14 (`0010`); T03 dùng lại, không thêm migration.

## Chưa làm

- Ghép `web/`: trang sinh viên (T04) đã có hộp thoại appeal theo contract; màn TA (bảng điểm, quyết định appeal) thuộc T05.
- Checklist review của Phúc: đi bước 4–6 của walkthrough bằng direct request trên bản chạy thật.
- `GET /labs/{labId}/marks` đọc điểm từng sinh viên bằng vài truy vấn mỗi người. Với lớp 80 sinh viên vẫn nhỏ; nếu load test (T08) thấy chậm thì gộp truy vấn.
