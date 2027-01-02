# PA06-T04 · Kiểm chứng A–D, H và J

Bản local từ `4b60a2e`, Windows, Node 24.24.0, npm 11.21.3. [Phân công #187](https://github.com/2609-AWAD-23-3/leetkob/issues/187). Chưa chạy deployment, eval thật hoặc diễn tập Meet.

## Đối chứng

- Trước sửa, chạy `node --test tests/unit/model-schema.test.mjs tests/contract/labs.test.mjs tests/contract/marks.test.mjs` sau build. Bốn ca mới thất bại vì store khóa mọi sửa đổi, API trả null, tạo lab nhận 0.004 và G2 giữ violation khi literal khác nghĩa.
- A · API giữ khóa đề và test sau khi đã có bài. TA chịu trách nhiệm giữ nghĩa khi làm rõ. Kiểm tra lịch sử, quyết định không liên quan, worker cũ mất lease, chặn Publish khi bài tính điểm đang soát, xóa ràng buộc cuối cùng, không chạy lại sandbox cho AC. Migration 0014 giữ liên kết từ lịch sử quyết định đến định danh đề xuất đã hủy.
- B · Đối chiếu hai đường đọc điểm sau Publish với hard rule thiếu lý do, timeout, pass bị TA đảo và lý do hợp lệ được giữ. Phản hồi khiếu nại có trường riêng.
- C · Kiểm tra JSON, multipart và PATCH. Xác nhận 10 → 9,99 → 10 sau khi chấp nhận khiếu nại trên cả hai store.
- D · So sánh trích dẫn đúng và sai ở cùng dòng, giữ ca cũ mất escape. Không sửa nhãn hoặc dữ liệu eval.
- J · Đối chiếu [bản ghi thủ công](../../PA04/T08/AI-LOG.md#2026-12-28--thu-hồi-api-key-chấm-pa04-174) với #174 và #186. Chưa ghi kết quả diễn tập.

## H · Windows

Tại `web`, chạy `npm.cmd test -- --maxWorkers=2 tests/submission-events.test.ts tests/ta-lab-events.test.ts tests/app.test.tsx tests/ta-admin.test.tsx`. Lượt đầu 117/118 trong 40,69 giây, hồ sơ sinh viên vượt 5 giây. Không tái hiện timeout TA và tạo lab. Thay việc mô phỏng từng phím bằng sự kiện change cho dữ liệu hồ sơ và mật khẩu trong test, giữ các assertion, thao tác lưu và ngưỡng cũ. Lượt sau 118/118 trong 32,99 giây. Chưa kết luận mọi máy đều ổn định.

Trên trình duyệt với API local và dữ liệu tạm, đổi tên TA và sinh viên rồi tải lại, thấy tên mới. Tạo lab từ 20:00 ngày 02/01/2027 đến 21:15 ngày 03/01/2027 GMT+7. Form chặn 0.004, nhận 0.01. Sau tải lại trang đề, hai mốc giờ và khoản trừ đều đúng. Đổi mật khẩu được kiểm trong test tự động.

## Kết quả

- `npm.cmd test` đạt 839, bỏ qua 4 nhóm PostgreSQL theo cấu hình, exit 0. Lượt đầu có timeout chờ hủy upload. Chạy riêng test upload và worker đạt 13/13 rồi chạy lại toàn bộ thành công.
- `node scripts/test-db.mjs` với PostgreSQL 16 riêng, 180/180 sau khi bổ sung bảng mới vào reset của fixture. Sau đó thêm ca worker cũ và xóa rule cuối. Chạy `node --test --test-name-pattern 'FAQ-07|postgres marks:|postgres lab content' tests/integration/postgres-store.test.mjs` đạt 18/18 trên bản cập nhật.
- Trong `web`, `npm.cmd test -- --maxWorkers=2` đạt 155/155 trong 43,69 giây. Lint và kiểm tra kiểu ở cả hai phía, format-check ở root.
- AI hỗ trợ đọc FAQ, viết code, test, kiểm tra UI local và cập nhật tài liệu. Không dùng lượt này làm dẫn chứng cho W4.3. Chưa có reviewer độc lập cho bản sửa.


## Phục hồi bài chấm lỗi

Trên worktree local từ `4b60a2e`, bổ sung `POST /submissions/:submissionId/requeue`, xác nhận trên Review queue và migration 0015. Trước khi triển khai, hai test API và test Swagger đều thất bại. Test dùng đồng hồ cố định, worker với lỗi giả lập và judge mô phỏng AC. Không chạy trên production.

- Kiểm 401 khi thiếu phiên, 403 với sinh viên và admin, 404 với TA lớp khác hoặc ID lạ. Thử cả sáu verdict đã chấm, bài đang chờ, đang chấm, lab đã Publish và bài cũ `failed` bị thay thế **sau Publish**. Không trường hợp nào tạo job mới. Trước Publish, gọi riêng một bài cũ `failed` vẫn trả 202 và tạo job, còn chấm lại hàng loạt bỏ qua bài đó.
- Hai yêu cầu đồng thời sau hạn trên bài failed chỉ tạo một job, giữ ID, mã nguồn, thời điểm nộp và ghi đúng TA cùng thời gian. Kiểm cả store bộ nhớ và PostgreSQL. Kiểm lịch sử sau khi worker nhận job.
- Qua hai kết nối SSE local, đối chiếu thông báo cho TA và sinh viên, bài tiếp tục được tính với `final: false` cho đến khi Publish. Đã kiểm luồng chấm lỗi → chấm lại → chờ TA → Publish.
- Web kiểm hủy, xác nhận, khóa khi đang gửi, báo lỗi 409 và cập nhật hàng chờ. Lệnh `npm.cmd test -- --maxWorkers=2` tại web đạt 157/157. PostgreSQL 16 riêng chạy `node scripts/test-db.mjs` đạt 182/182. Trên bản ghép thử `3a33ac5` có #188, build Web và 36 test chọn lọc của submissions, SSE, API docs và worker đạt trước khi thêm bảng kiểm sáu verdict.
- AI hỗ trợ triển khai và kiểm thử. Chưa kiểm trên deployment hoặc chạy model thật. Không tự thử lại vô hạn khi hạ tầng đang lỗi.


## A · Chỉ soát lại bài được tính điểm

Trên bản local ghép với `3a33ac5`. Trước sửa, mọi bài AC của lab đều bị soát lại khi TA sửa ràng buộc, kể cả bài đã bị bài nộp sau thay thế. Ca mới trong `tests/support/mark-conformance.mjs` thất bại trên cả store bộ nhớ và PostgreSQL 16 vì bài cũ vào hàng đợi. Sau sửa, chỉ bài AC được tính theo FAQ-02 được soát lại. Bài đang chờ hoặc đang chấm vẫn được đưa lại vào hàng đợi để sinh viên có kết quả chấm.

- `node scripts/test.mjs` sau build đạt 848, bỏ qua 4 nhóm PostgreSQL theo cấu hình. Bốn file của `scripts/test-db.mjs` chạy trên các database riêng, đạt 183/183. Lint, type-check và format-check đạt.
- Giới hạn: tuổi hàng đợi và độ trễ kết quả vẫn tính từ lúc nộp, nên lượt soát lại có thể làm cảnh báo kêu. Cần thống nhất với Phúc ở mục I. Chưa chạy sandbox, model thật hoặc deployment.
- AI hỗ trợ tìm lỗi, viết test và sửa. Chưa có reviewer độc lập.

## Chỉnh giao diện TA sau khi đi hết các luồng

Trên bản local ghép với `3a33ac5`. Các điểm này tìm thấy khi chạy app local, ngoài các mục A–J.

- Trang lớp: cột Hạn nộp từng bị khuất ở cửa sổ 1280–1440 px. Đã đo lại trên trình duyệt, bảng vừa khung từ 1280 px. Ở khoảng 1060 px và 375 px cột vẫn bị cắt một phần.
- Publish bị chặn: gợi ý nhắc thêm nút "Chấm lại" cho bài chấm lỗi.
- Bảng điểm và file xuất: xếp tên theo bảng chữ cái tiếng Việt, `Student 2` đứng trước `Student 10`. Hai store dùng chung một hàm so sánh, contract đã cập nhật.
- Hết ngân sách model: web hiện câu tiếng Việt khi nguyên nhân là `cost_cap` và đúng mẫu câu của worker. Dữ liệu lưu và lời của model giữ nguyên.
- Test cho ba điểm sau thất bại trước khi sửa. Sau sửa, `npm.cmd test` đạt 849, bỏ qua 4 nhóm PostgreSQL. Web đạt 163/163. Cột Hạn nộp chỉ đo bằng tay, không có test tự động.
- AI hỗ trợ tìm lỗi, viết test và sửa. Chưa có reviewer độc lập.

## Bổ sung cho nút "Chấm lại"

Trên bản local ghép với `3a33ac5`. Vẫn nằm ngoài các mục A–J.

- Chấm lại mọi bài lỗi của lab trong một transaction, chỉ bài được tính. Hai yêu cầu cùng lúc chỉ một yêu cầu nhận bài. TA lớp khác nhận 404, sinh viên và admin nhận 403.
- TA xem lịch sử chấm lại dưới Review queue, cả sau Publish.
- Cảnh báo giả: trước sửa, bài nộp một giờ trước vừa vào soát lại đã có tuổi 3600 giây, ngưỡng `QueueStuck` là 120. Migration 0016 ghi lúc vào lại hàng đợi. Bài chưa chấm xong bị thay job giữ mốc cũ, để không che lần kẹt thật. Lượt vào lại không thêm mẫu SLO, dùng lại AC không ghi thời gian chấm.
- App local với sandbox thật, model giả và lỗi hạ tầng giả lập: ba bài lỗi, chấm lại khi vẫn lỗi, rồi chấm lại khi đã hồi phục, 5/5 bước đạt. Với bài lùi 6 giờ, tuổi hàng đợi lớn nhất đo được là 0,2 giây.
- `npm.cmd test` đạt 853, bỏ qua 4 nhóm PostgreSQL. Bốn file PostgreSQL chạy riêng đạt 186/186. Web đạt 164/164.
- Giới hạn: chưa xem cảnh báo trên Grafana thật. Phúc cần đọc phần bổ sung ở ADR 0004. Chưa có reviewer độc lập.

## Đi lại các luồng web và điểm cần tham khảo

Trên app local với sandbox thật và model giả: TA 45/45 bước, sinh viên 10/10, admin 5/5. Sinh viên nộp bài và khiếu nại bằng giao diện. Clip chưa lưu trong repo.

- Khi TA sửa ràng buộc trước Publish, bài AC được tính hiện "chờ chấm", "đang chấm" rồi lại AC trên trang sinh viên. Kết quả AC và điểm không đổi. Nếu lượt soát lại gặp lỗi hệ thống, trạng thái thành `failed` cho tới khi TA chấm lại. Trường hợp lỗi chỉ tái hiện ở store, chưa xem trên web.
- Lúc mở PR, Vượng chấp nhận hành vi này và để ngỏ cho nhóm góp ý. Đã đổi sau review, xem mục dưới.

## Sửa sáu điểm theo review PR #189

Trên `9505113`. Phúc nêu bốn điểm đầu, Vỹ nêu hai điểm sau. Mỗi điểm có test đỏ trên code cũ trước khi sửa. Với điểm 2, 4, 5, test chung chạy trên cả store bộ nhớ và PostgreSQL 16. Điểm 3 dùng dữ liệu cũ tạo trực tiếp trong PostgreSQL.

1. D · G2 so đúng từng ký tự trên mọi dòng của raw string, kể cả dòng giữa và dòng cuối. Mất escape ở literal thường vẫn được nhận.
2. A · Job thay thế cho bài chưa chấm xong giữ trace của lượt nộp. Lượt soát lại một bài đã AC bắt đầu trace mới.
3. C · Mức trừ cũ như 0,004 được giữ khi TA sửa chỗ khác. Mức trừ mới hoặc bị đổi vẫn phải có tối đa hai chữ số, kể cả trên web. Tạo và import không đổi.
4. SLO · Bài thành `failed` vì hết lease ghi một mẫu, báo sau khi transaction xong. TA chấm lại không thêm mẫu.
5. B · Lý do của đề xuất chỉ dùng khi TA xác nhận đúng các dòng đó. TA đổi dòng thì lý do nêu ràng buộc và dòng TA chọn. Kiểm cả hai đường đọc điểm, và khoản đã gỡ có phản hồi khiếu nại riêng.
6. Web sinh viên · Bài đã AC giữ AC suốt lượt soát lại ở trang lớp, danh sách, chi tiết và SSE, kể cả khi lượt đó lỗi. TA thấy trạng thái thật, Publish vẫn bị chặn. Bài chưa có kết quả vẫn hiện lỗi chấm.

- Trình duyệt với app local, store bộ nhớ và kết quả chấm giả lập: 17/17 bước cho điểm 6, gồm SSE, tải lại và chấm lại. Không dùng sandbox hay model.
- `node scripts/test.mjs` sau build đạt 860, bỏ qua 4 nhóm PostgreSQL. Bốn file PostgreSQL trên các database riêng đạt 190/190. Lint, type-check, format-check và build đều đạt.
- Web: lượt đầu 164/165, test hồ sơ TA vượt 5 giây khi PostgreSQL và trình duyệt chạy song song. Chạy lại một mình đạt 165/165. Timeout trên Windows khi máy tải nặng vẫn có thể xảy ra, chưa sửa thêm ở đây.
- Giới hạn: bài `failed` vì hết lease chỉ được ghi mẫu khi có worker khác claim. Chưa chạy model thật ở local, deployment hoặc Grafana thật. Chờ Phúc và Vỹ review lại.

## Khoảng trắng trong raw string

Trên `20f6619`. Phúc xác nhận bốn điểm của mình đã qua và báo thêm một ca G2: bỏ khoảng trắng đầu một dòng nằm trong raw string vẫn giữ `violation`.

- Dòng bắt đầu bên trong raw string nay phải khớp cả khoảng trắng đầu dòng, nếu không thì trả `unsure / evidence_mismatch`. Dòng code thường và dòng mở raw string vẫn được bỏ thụt đầu dòng.
- Test mới đỏ trước khi sửa. Sau sửa, `node scripts/test.mjs` đạt 861, bỏ qua 4 nhóm PostgreSQL. Lint, type-check, format-check và build đạt. Không chạy lại PostgreSQL và web ở local vì chỉ đổi phần đọc output của model.
- Giới hạn: khoảng trắng cuối dòng không được so, kể cả trong raw string, vì prompt đã cắt phần này nên model không thể trích lại.

## Tự rà lại toàn PR

Trên `d379478`, CI 4/4, eval trên CI 37/37 và 26/26, không trừ oan, 0 `unsure`. Rà để tìm ca tương tự các lỗi reviewer đã báo, không chỉ kiểm lại ca cũ.

- D · Chuỗi và ký tự nối dòng bằng `\` có cùng lỗi với raw string: bỏ khoảng trắng đầu dòng tiếp theo vẫn giữ `violation`. Nay mọi dòng bắt đầu bên trong một literal phải khớp khoảng trắng đầu dòng.
- A · Lượt soát lại bị lỗi, rồi TA xóa đúng ràng buộc đó: bài kẹt ở `failed` và chặn Publish dù không còn gì thiếu. Nay bài tự vào lại hàng đợi và hoàn tất, không chạy lại sandbox.
- Hai ca trên có test đỏ trước khi sửa. Ca A chạy trên cả store bộ nhớ và PostgreSQL 16.
- Thử thêm bằng script tạm, không lỗi: nâng database có dữ liệu từ migration 0013 lên 0016; TA sửa ràng buộc, nộp bài, chấm và chấm lại cùng lúc trong 15 giây trên PostgreSQL. Không deadlock, không bài nào mất job hoặc có hai job mở.
- `node scripts/test.mjs` sau build đạt 863, bỏ qua 4 nhóm PostgreSQL. Bốn file PostgreSQL đạt 191/191. Lint, type-check, format-check và build đạt.

### H · Timeout trên Windows

Trước sửa, 1 trong 3 lượt web bị timeout ở test hồ sơ TA, 5.020 ms. Lượt đó cả bộ chạy 70 giây, hai lượt kia 34 giây. Bình thường ca này khoảng 1 giây. Đo riêng 12 lượt với bốn tiến trình song song không tái hiện được, nên **chưa xác định nguyên nhân**.

Tách ca hồ sơ và đổi mật khẩu thành hai test. Ca tạo lab điền ô bằng sự kiện change thay vì gõ từng phím, theo góp ý của Vỹ. Giữ các assertion và ngưỡng 5 giây. Sau sửa, `npm test -- --maxWorkers=2` đạt 167/167 ở cả ba lượt, 35–41 giây. Ba lượt chưa đủ để kết luận mọi máy đều ổn định.

## Câu hết ngân sách khi gộp với PR 190

PR 190 thêm khoản cần giữ vào câu `cost_cap`. Bộ dịch ở màn hình TA chỉ nhận câu cũ nên sau khi gộp sẽ hiện nguyên tiếng Anh. Git không báo xung đột và test cũ vẫn xanh. Nay nhận cả hai câu và hiện "lượt này cần giữ". Verdict đã lưu theo câu cũ vẫn dịch như trước.

- Test mới đỏ trước khi sửa. Mẫu dò khớp câu do worker sinh ra trên bản gộp `fff4288` với `3f55da7`.
- Backend trên bản gộp đó đạt 868, bỏ qua 4 nhóm PostgreSQL. Web trên nhánh này đạt 168/168. Chưa chạy PostgreSQL trên bản gộp.

### H · Nguyên nhân khả dĩ của timeout

Sau khi tách test, Vỹ vẫn gặp một lượt ca TA đổi mật khẩu mất 5.856 ms. Đo từng bước thấy trang đăng nhập tải thư viện `motion` sau khi đổi mật khẩu. Lần tải đầu chặn luồng chính 0,5–0,6 giây và có thể tràn sang test kế tiếp, là ca TA.

Nay `web/tests/ta-admin.test.tsx` tải sẵn thư viện trong `beforeAll`. Giữ assertion, ngưỡng 5 giây và code sản phẩm.

- 9 lượt toàn bộ test web đều đạt 168/168: 3 lượt cấu hình mặc định, 6 lượt khi ba bộ chạy song song. Ca TA đổi mật khẩu mất 320–393 ms, ca chậm nhất 1.697 ms.
- Chưa tái hiện được lượt quá 5 giây ở local, nên chưa khẳng định đây là nguyên nhân duy nhất.

### Bài `unsure` trên CI

Cùng một cặp trong dev set bị `unsure` ở 8/14 lượt CI gần đây, gồm cả `develop` và PR 190, nên không do PR này. Gate vẫn đạt, không trừ oan. Không chỉnh prompt để qua riêng một bài.
