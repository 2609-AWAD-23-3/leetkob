# Evidence PA04-T07 — Human gate

**Thực hiện:** Vượng · **Reviewer độc lập:** Phúc (chưa nghiệm thu).
**Issue:** #60 · **Nhánh local:** `feat/pa04-t07-human-gate`.
**Nguồn:** `develop` tại `21b6022`; code, test và evidence được đóng gói cùng commit implementation. Log và source fingerprint được đo trên working tree trước commit; không dùng fingerprint làm commit SHA.
**Trạng thái:** triển khai và kiểm thử local; chưa chứng minh trên deployment, chưa đóng T07.

## 1. Quyết định đã được Vượng chốt

Ngày 29/11/2026, Vượng duyệt bốn đề xuất trong chat, sau đó giao thực hiện:

1. Chọn mẫu sau deadline, khi mọi bài được tính đã chấm xong và đủ verdict.
2. Lưu mẫu cố định trong DB; đếm verdict pass của toàn lab, lấy `ceil(10%)`.
3. Dữ liệu chấm thay đổi trước Publish làm mẫu mất hiệu lực; chỉ giữ quyết định TA còn hợp lệ. Sau Publish tiếp tục khóa.
4. TA vẫn xem và sửa verdict ngoài mẫu; mọi thay đổi có nhật ký và violation cần chỉ dòng.

Contract chi tiết: [review queue](../../../contract/review-queue.md), [Publish](../../../contract/publish.md).

## 2. Thay đổi

- `src/db/review-sampling.ts`: lấy mẫu không hoàn lại bằng partial Fisher–Yates; RNG truyền qua options của hai store. Test dùng Mulberry32, seed 42 chọn C6/C7, seed 99 chọn C3/C10 trên 11 pass, theo thứ tự constraint khi trả queue.
- Migration `0008_review_samples`: lưu fingerprint quần thể và ID pass được chọn; thêm fingerprint đầu vào của quyết định TA và verdict gốc vào nhật ký. Không sửa migration đã merge.
- Queue mặc định chỉ chứa violation, unsure và pass được chọn. Trước khi mẫu sẵn sàng chỉ violation/unsure vào queue; `samplingReady` cho TA biết trạng thái. Jobs queued/judging/failed và verdict thiếu vẫn chặn Publish.
- `GET /labs/{labId}/review-items` trả mọi verdict của các bài Accepted được tính, không kèm code. Item detail và decision tiếp tục dùng được cho pass ngoài mẫu, có cùng auth/class ownership/evidence validation.
- `confirm-passes` chỉ xác nhận pass trong mẫu; không tự xác nhận pass ngoài mẫu.
- Các count và summary của queue/Publish chỉ đếm queue bắt buộc. Quyết định TA ngoài mẫu vẫn được lưu trên verdict và trong nhật ký, không bị biến thành pass tự động.
- Mỗi quyết định mới có fingerprint của code, constraint và kết quả checker. Queue/state/Publish kiểm lại: đầu vào đổi thì reset quyết định bị ảnh hưởng về chưa review, giữ lịch sử; đầu vào không đổi thì giữ quyết định. Verdict cũ của bài bị thay thế không còn reviewable.
- Postgres: lấy mẫu, quyết định TA, nhận bài, requeue và worker completion đồng bộ qua lab row lock. Completion khóa lab trước job/submission. Publish không đọc quần thể nửa cũ nửa mới.
- Sau Publish, review/intake/requeue và kết quả bài được tính bị khóa. Job đang chạy của bài cũ đã bị thay thế vẫn được hoàn tất để cập nhật judge status, không đổi điểm/queue/mẫu/publication. Checker/pipeline và API đọc điểm sinh viên không được mở rộng trong T07.

**Giới hạn:** application hiện chỉ requeue bài failed, chưa có API rejudge bài judged. T07 không tự thêm API này. Khi khởi động bản nâng cấp, store lập fingerprint nền cho các quyết định PA03 trước khi nhận công việc; không xóa review/audit cũ. Fingerprint bảo vệ thay đổi từ thời điểm nâng cấp, không thể tái dựng đầu vào lịch sử nếu dữ liệu từng bị sửa ngoài application trước đó. Phần đọc điểm đã Publish thuộc PA05; T07 kiểm ranh giới Publish và việc verdict không lộ trước đó.

## 3. Kiểm thử và bằng chứng

- [red-before-code.txt](red-before-code.txt): 7 test mới chạy trước implementation, exit 1; lỗi ở số pass, trạng thái mẫu và thiếu all-items API store.
- `tests/support/human-gate.mjs` chạy cùng hành vi trên in-memory/Postgres: 0/1/10/11 pass, mọi violation/unsure, chưa đến hạn/chưa chấm xong, thay bài được tính, đọc đồng thời, seed xác định và quyết định ngoài mẫu.
- `tests/unit/human-gate.test.mjs`: thay criterion chỉ reset quyết định liên quan, không xóa audit.
- `tests/integration/review-queue-postgres.test.mjs`: restart trước Publish với RNG cố tình throw vẫn đọc được mẫu đã lưu; đổi criterion làm mẫu thay thế và bắt review lại đúng mục.
- `tests/contract/human-gate.test.mjs`: bảo vệ cả danh sách, item detail, quyết định ngoài mẫu và Publish; violation không evidence bị 400; student/TA lớp khác không ghi được audit.
- `tests/integration/human-gate-http.test.mjs`: gọi HTTP thật qua loopback cho ba refusal, không chỉ `app.inject`. Đây là local, không phải deployment.
- Test PA03 được sửa đúng phần contract đã thay đổi: từ mọi pass sang mẫu 10%. Test worker vẫn kiểm đủ verdict qua all-items; e2e vẫn đi qua worker và Publish. Các lỗi parser, evidence, ownership và locking cũ được giữ.

Log `db-targeted.txt` (17 pass) và `targeted.txt` (87 pass) thuộc giai đoạn trước review, không đại diện fingerprint cuối. Log `test-first-implementation.txt` và `db-first.txt` là lần chạy đầu chưa hoàn chỉnh: còn kỳ vọng PA03 hoặc migration cũ, không phải kết quả nghiệm thu cuối. Log kiểm chứng cuối được ghi trong `npm-test.txt`, `test-db.txt`, `http-local.txt` và `checks.txt`.

Không gọi model thật, không dùng key model, không sửa dev set/label/eval data trong task này. Postgres test dùng container local của `docker/compose.postgres.yml`, mỗi fixture một schema và tự dọn schema.

### Kết quả kiểm tra local

Môi trường: Node `v24.22.3`, npm `11.19.1`, Windows PowerShell; Postgres 17 theo Compose của repo. Tất cả command dưới đây dùng source working tree ghi trong [source-snapshot.json](source-snapshot.json), không giả là một commit đã tồn tại.

| Command | Exit | Kết quả |
| --- | ---: | --- |
| `npm.cmd run lint` | 0 | Không warning/error |
| `npm.cmd run format-check` | 0 | Prettier local; check, không tự sửa |
| `npm.cmd run type-check` | 0 | TypeScript strict |
| `npm.cmd test` | 0 | 639 test: 636 pass, 0 fail, 3 skipped do không đặt TEST_DATABASE_URL |
| `node --test tests/integration/human-gate-http.test.mjs` | 0 | HTTP loopback thật, 1 pass |
| `npm.cmd run test:db` với TEST_DATABASE_URL local | 0 | 113 pass, 0 fail, 0 skip; log `test-db.txt` |
| `git diff --check` | 0 | Không lỗi whitespace |

Các command đã hoàn tất trên source fingerprint `6bd370486a5c3864b1b1edc6b560be475c9875caf178ddffce10bb40b382669a` (30 file source/test thay đổi). Đã đối chiếu lại từng hash sau test. Không sửa package/lockfile, workflow, dev set hoặc eval-cases.

## 4. Where we stop it — bàn giao cho T10

**Ai chịu hậu quả?** Student có thể bị trừ oan khi checker báo violation sai; một pass sai có thể làm bỏ sót vi phạm. TA chịu công kiểm chứng và sửa trước công bố. Verdict model không tự thay mức trừ do TA đặt.

**Làm sao biết?** Trong fixture API, có 4 verdict: 1 violation, 1 unsure, 2 pass. Queue cuối gồm 3 mục (violation + unsure + 1 pass), giảm 1/4 số mục bắt buộc. Trong fixture sampling 11 pass + 1 violation + 1 unsure, queue gồm 4/13 mục, giảm 9/13 (69.2%). Các số này là fixture xác định, không phải số liệu production hoặc tỉ lệ lỗi thực tế.

**Chặn ở đâu?** API Publish từ chối khi còn mục bắt buộc chưa review (`409 pending-reviews`), student hoặc TA lớp khác (`403 forbidden`), và trước deadline (`409 before-deadline`). Store kiểm trạng thái và ghi publication trong cùng transaction với lab lock. Đặt gate ở Publish cho TA xử lý verdict dần và cho pipeline hoàn tất trước hành động công bố; không biến mỗi prediction thành một quyết định điểm đã công bố.

**Chi phí của pass không lấy mẫu:** với 11 pass, chỉ 2 được chọn; 9 pass (81.8%) không có kiểm tra bắt buộc. Nếu đúng một pass sai và lấy mẫu đều, xác suất phát hiện qua mẫu là 2/11 (18.2%), bỏ sót là 9/11. Đây là tính toán từ cơ chế lấy mẫu, không phải hiệu quả đo được. TA có thể tự mở các pass ngoài mẫu; mọi sửa đổi có audit. Sampling không bảo đảm phát hiện hết false negative. Chưa đo thời gian review thực tế của TA hoặc quy đổi công sức ra tiền.

## 5. Nghiệm thu deployment và review độc lập còn lại

Deploy API và worker cùng bản source đã review, áp migration 0008; tránh chạy lẫn worker cũ không dùng lab lock mới. Sau khi bản được review đã deploy, Phúc và Vượng dùng một lab thử sau deadline với queue còn pending, tài khoản TA sở hữu lớp, student và TA lớp khác:

1. GET queue bằng TA sở hữu, xác nhận `samplingReady: true`, đúng số mẫu và `pendingCount > 0`.
2. POST `/labs/{labId}/publish` bằng ba vai: lần lượt 409 pending-reviews, 403 forbidden, 403 forbidden. Lưu thời gian, source SHA/build, method/path, status và body đã loại credential. Không dùng verbose curl hoặc ghi Bearer token vào evidence.
3. Phúc tự chạy test seed và kiểm số mẫu; thử ngoài mẫu không evidence phải 400, quyết định hợp lệ có audit.
4. Review hết queue bắt buộc, giữ ít nhất một pass ngoài mẫu chưa review: Publish được 200. Lần sau giữ publication cũ; đổi quyết định sau Publish bị 409.
5. Bổ sung số liệu run/deployment vào `Where we stop it`, AI-LOG và plan; reviewer ký nhận rồi mới đóng Issue #60.

Chưa tick bất kỳ checklist review nào của Phúc; chưa triển khai production hoặc sửa Issue/PR trong phiên này.

## 6. Review trước commit

Xem [REVIEW.md](REVIEW.md) để đối chiếu từng yêu cầu và lỗi đã sửa trong vòng review. Đây là tự kiểm tra của assistant, không phải approval/review độc lập của Phúc.

Log terminal đã chuẩn hóa LF, bỏ whitespace cuối dòng và ẩn đường dẫn máy local; giữ nguyên assertion, kết quả và lỗi lịch sử. Kiểm tra staged diff được chạy lại trước commit để bao phủ cả evidence mới.
