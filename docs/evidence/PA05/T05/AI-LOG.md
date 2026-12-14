# AI log — PA05-T05

## 2026-12-06 → 07 — Màn hình TA và admin

Tool: Claude Code (desktop app), model Claude Opus 5.5 (`claude-opus-5-5`).
Asked for: Làm T05 trên nhánh `feat/pa05-t05-ta-admin-screens` (từ `develop` `7366649`), gồm:

- đọc Issue #69 và các contract;
- làm màn TA và admin trên nền `web/` của T13;
- viết test, chạy walkthrough local, viết evidence.

Kept:

- **Một SPA duy nhất trong `web/`,** không tách web riêng cho admin. Phân quyền có 3 lớp: server, `roles` trong `route-config`, menu của sidebar. Admin không phải bản mở rộng của TA, nên trang lab chỉ mở cho TA.
- **Chỉ dùng component có sẵn của T13.** Thêm một component dùng chung là `FormDialog`, cho các form trong modal (tạo lớp, tạo TA, gán TA, đổi tên, đặt lại mật khẩu). Cần Vỹ review.
- **Kiểm tra cục bộ trước khi mở hộp xác nhận:** trigger gọi `preventDefault()` khi thiếu input. Server vẫn kiểm lại, nên lỗi của server vẫn hiện tên error.
- **Idempotency-Key:** dùng lại key khi nội dung không đổi, đổi key khi nội dung đổi.
- **Giờ:** nhập theo giờ Việt Nam (GMT+7), gửi UTC.

Changed:

- Thêm `features/staff/`, `features/ta-lab/`, `components/form-dialog.tsx`, `api/use-refresh.ts` và các kiểu trong `api/contracts.ts`.
- Sửa `route-config`, breadcrumb trong `app-shell` và `classes.tsx`; bỏ `PlaceholderPage`.
- Sửa 3 test placeholder của T13 trong `tests/app.test.tsx`, vì màn thật đã thay placeholder (ghi ở README).

Rejected:

- Gõ ID ở bất kỳ bước nào: gán TA chọn từ danh sách, review và khiếu nại mở bằng link.
- Chỉ ẩn nút: mỗi nút ẩn đều có direct request chứng minh server từ chối.
- Real-time cho TA: ngoài phạm vi T05. Thay bằng tải lại khi quay lại tab.

Mistakes caught:

- **Đổi mã mời:** lúc đầu gọi sai đường dẫn cho TA. Contract dùng `/admin/classes/{id}/invite-code` cho cả admin và TA của lớp. Đã sửa, và bỏ helper `missing()` để dùng `localProblem` có sẵn.
- **Mã mời hiện hai lần** (thẻ `code` và `IdChip`). Chỉ giữ `IdChip`.
- **Test:**
  - query trùng nhiều phần tử: đổi sang tìm trong bảng;
  - dùng lại body của một `Response` hai lần: đổi sang `mockImplementation`;
  - tìm `main` trước khi phiên tải xong: đổi sang chờ alert trước.
- **Worker gọi model thật 2 lần trong walkthrough local.** Assistant tưởng `MODEL_OFF=1` tắt cả worker, nhưng biến này chỉ có tác dụng với checker. Đã ghi lại trong README; không dùng lần chạy này làm bằng chứng model thật, không in key.
- **Vượng phát hiện khi thử giao diện:** tab Review queue hiện badge "1" và "còn chờ 1" nhưng queue rỗng. Nguyên nhân: assistant dùng thẳng `pendingCount`, mà theo `review-queue.md` số này đếm cả bài chưa chấm xong. Đã tách thành "chưa chấm" và "chưa review"; badge chỉ đếm mục chưa review. Thêm test cho trường hợp này (mutation M9) và sửa câu báo `pending-reviews`.
- **Lời giải thích khiếu nại bị lỗi dấu:** do gửi bằng `curl` trên Git Bash Windows, không phải lỗi API. Đã ghi lại; không tạo lại khiếu nại vì mỗi khoản trừ chỉ khiếu nại được một lần.

By hand: Vượng yêu cầu làm T05 và quyết định giữ một SPA. Assistant đọc contract và code, viết code, test, mutation, direct request, chạy walkthrough local và viết evidence. Chưa commit hay mở PR; chờ Vượng cho phép.

Checks: xem [README.md](README.md).

- `web`: 78/78 test; lint, typecheck, build đều đạt.
- Root: `npm test` 725 pass, 4 skip; build, lint, type-check, format-check đều đạt.
- Gỡ từng kiểm tra trong 9 lần thử thì lần nào cũng có test fail.

## 2026-12-11 — Sửa theo review PR #129

- **Tool:** OpenAI Codex, sửa và kiểm tra local theo yêu cầu của Vượng.
- **Changed:** So phần thập phân của điểm với cùng dung sai như API. Admin tải lại bảng TA và số lượng TA sau khi gán hoặc gỡ. Vô hiệu hóa nút xác nhận khi không còn mục pass chưa quyết định. Khi tích hợp `develop`, giữ kiểu `AppealStatus` và kiểm tra ba giá trị hợp lệ của T04.
- **Rejected:** Chỉ tải lại phần thông tin lớp sau khi gán TA. Cách này đổi số đếm ở đầu trang nhưng bảng vẫn giữ dữ liệu cũ.
- **Lỗi được phát hiện:** Kiểm tra số nguyên chính xác sau khi nhân 100 từ chối điểm hợp lệ `8.2`, `1.15`. Vỹ và Phúc tìm ra khi review. Test web kiểm tra gửi được cả hai điểm và bảng TA cập nhật sau khi gán, gỡ.
- **Checks:** HEAD `5395f99`, merge local với `develop` tại `8316914`. Root `npm run lint`, `npm run format-check`, `npm run type-check`, `npm test` (736 pass, 4 skip), `git diff origin/develop --check` đều exit 0. Web lint, build và test (79/79) sau khi tích hợp đều exit 0. Lần chạy web trước khi tích hợp bị timeout ở test 401 mở lại đúng lab (exit 1). Chưa chạy lại walkthrough trên deployment.

## 2026-12-11 — Hiển thị các kiểm tra theo sinh viên

- **Tool:** OpenAI Codex, sửa và kiểm tra local theo phản hồi của Vượng khi xem lab demo.
- **Changed:** Hai tab Review queue và Mọi verdict hiển thị một dòng cho mỗi sinh viên. Từng kiểm tra hiện trong cùng dòng và có link tới chi tiết để TA xử lý bằng chứng và quyết định riêng.
- **Rejected:** Một dòng cho mỗi verdict khiến tên sinh viên lặp lại và làm Vượng tưởng mỗi dòng là một bài nộp khác. Bộ lọc và số đếm tiếp tục tính theo mục verdict để khớp với tiến độ review của T05.
- **Checks:** HEAD `e116cda` với thay đổi local. Root `npm run format-check` và `git diff --check`, web lint, build (gồm typecheck) và test (80/80) đều exit 0. Trình duyệt local hiển thị hai dòng sinh viên với ba link kiểm tra riêng mỗi dòng ở tab Mọi verdict.

## 2026-12-11 — Mở một trang chi tiết review cho mỗi bài

- **Tool:** OpenAI Codex, sửa và kiểm tra local theo thiết kế Vượng duyệt.
- **Changed:** Mỗi dòng sinh viên có tóm tắt verdict và một nút Mở bài. Trang chi tiết lấy mã nguồn một lần khi mở bài, cho chọn từng ràng buộc trên cùng trang, và có nút Quay lại về đúng tab ban đầu. Từng quyết định vẫn gửi theo ID của mục review đang chọn.
- **Rejected:** Hiện từng ràng buộc ngay trong dòng bảng. Vượng chọn để phần đó trong chi tiết nhằm dành chỗ xem mã nguồn và bằng chứng.
- **Lỗi được phát hiện:** Bản đầu dùng biến thể nút `secondary` mà bộ Button của T13 không hỗ trợ. TypeScript bắt được và đã đổi sang biến thể hiện có. Test UI cũng bắt tên nút bị nối sát khi thiếu nhãn truy cập, đã thêm nhãn theo mã ràng buộc và trạng thái.
- **Checks:** HEAD `e116cda` với thay đổi local. Root `npm run format-check` và `git diff --check`, web lint, build (gồm typecheck) và test (80/80) đều exit 0 sau khi sửa. Trình duyệt local mở Student One, chuyển sang C2 trên cùng trang và xác nhận đích Quay lại từ cả hai tab. Chưa kiểm trên deployment.

## 2026-12-11 — Làm rõ kết quả review trên danh sách

- **Tool:** OpenAI Codex, sửa và kiểm tra local theo phản hồi của Vượng.
- **Changed:** Tách cột Verdict hệ thống và Kết quả TA. Review queue có thanh tiến độ (đã quyết định trên tổng số mục của sinh viên) cùng số quyết định theo loại. Bộ lọc chọn dòng nào xuất hiện, còn thanh tiến độ dùng cả hàng chờ của sinh viên.
- **Rejected:** Dùng chung cột Kết quả kiểm tra để thể hiện tiến độ. Khi đã lưu quyết định, chữ `violation` của pipeline vẫn còn đúng nhưng dễ bị hiểu là TA chưa xử lý.
- **Checks:** HEAD `e116cda` với thay đổi local. `npm run format-check`, `git diff --check`, web lint, build (gồm typecheck) và test (81/81) đều exit 0. Test kiểm tra tiến độ tăng sau xác nhận pass và giữ đúng khi lọc. Trình duyệt demo hiển thị Student One 1/3 và Student Two 0/2.
- **Tinh chỉnh theo phản hồi của Vượng:** Cột Tiến độ TA chỉ hiện thanh và số mục đã quyết định. Cả hai tab tính tiến độ theo các mục bắt buộc trong Review queue. Web lint, build và test (81/81) đều exit 0, và đã kiểm tra lại cột trên lab demo.

## 2026-12-11 — Chụp lại ảnh review theo góp ý của Vỹ

- **Tool:** OpenAI Codex. Vượng yêu cầu chạy lại UI, chụp hai màn review và cập nhật commit.
- **Changed:** Chụp lại ảnh 08–09 ở `7f9a5d8`. Ảnh 08 ghi cảnh báo thiếu dòng, ảnh 09 ghi quyết định đã lưu với dòng 5. README được cập nhật theo bố cục mới và ghi rõ hai ảnh dùng verdict demo.
- **Rejected:** Giữ ảnh giao diện cũ cho bước review. Giao diện hiện tại có bộ chọn ràng buộc và nút Quay lại trên chi tiết từng bài.
- **Checks:** Cài dependency root và web bằng `npm ci --ignore-scripts`. Root build, lint, format-check, type-check và test (736 pass, 4 skip), web lint, typecheck, build và test (81/81), cùng `git diff --check` đều exit 0. Qua trình duyệt, lưu quyết định xong quay về thấy hàng chờ giảm từ 5 xuống 4. Demo dùng dữ liệu trong bộ nhớ, không gọi model.

## 2026-12-11 — Gia hạn và bảng điểm theo review của Vỹ

- OpenAI Codex triển khai trên checkout từ `a2d325f43cf197b536f4658470ee15eee52857f5`. TA có thể xác nhận gia hạn và xem lịch sử ở tab Đề bài. Bảng điểm lấy tổng điểm trừ còn hiệu lực và số khiếu nại theo trạng thái từ API bảng điểm.
- Đề xuất chấm lại khi sửa bộ test hoặc ràng buộc được tách khỏi phạm vi này theo quyết định của Vượng.
- Lần chạy PostgreSQL đầu bắt lỗi thiếu bảng mới trong danh sách reset có khoá ngoại. Đã thêm bảng vào reset và kiểm tra lịch sử được xoá trong fixture. Web typecheck cũng bắt callback dọn đồng hồ trong test trả sai kiểu. Đã sửa callback và chạy lại build cùng test web.
- `npm test` exit 0 với 741 pass và 4 suite PostgreSQL được chạy riêng. Web lint và build gồm typecheck exit 0. `npm --prefix web test` exit 0 với 84 pass. Test giao diện dùng API giả lập. Test backend dùng clock cố định và chạy PostgreSQL local riêng với model giả trong các test cần model.
- `npm run test:db` exit 0 với 171 pass trên PostgreSQL 17 local. Test bao phủ cả hai store, yêu cầu gia hạn đồng thời với Publish, gửi trùng hạn, rollback khi ghi lịch sử thất bại và reset fixture. Lint, type-check, format-check của root và `git diff --check` đều exit 0.

- OpenAI Codex bổ sung nút Quay lại trên chi tiết điểm, khiếu nại và review trên cùng checkout. Lượt typecheck đầu bắt tuỳ chọn `exact` dùng sai trong test Testing Library. Đã sửa bằng biểu thức chính quy và chạy lại. Web lint, build gồm typecheck, 86 test web, root format-check và `git diff --check` đều exit 0. Trình duyệt local xác nhận quay từ khiếu nại về chi tiết điểm rồi về bảng điểm, và quay từ khiếu nại về danh sách với bộ lọc Tất cả. Phiên kiểm tra dùng dữ liệu demo trong bộ nhớ.


## 2026-12-11 — Bổ sung test khóa gia hạn sau Publish

OpenAI Codex bổ sung test tuần tự theo review của Vỹ trên `981305f72f06c648cc65ade162da5df804484c6e`. Test Publish thành công rồi thử gia hạn, kiểm kết quả `published`, hạn cũ và lịch sử trống. Build và 7 test tập trung trên InMemory và PostgreSQL 17 local exit 0. Khi bỏ điều kiện khóa sau Publish chỉ trong bản build PostgreSQL để kiểm mutation, test mới exit 1 vì nhận `extended`. Bản build đã được khôi phục và chạy xanh. Fixture dùng clock cố định.


## 2026-12-12 — Gỡ conflict với develop

OpenAI Codex merge `develop` tại `7693d86d6f7ef183d9a7aef1d69681f08842c7a0` vào PR #147. Phần hiển thị thời gian còn lại của T13 được đặt trong khung Hạn nộp cùng nút gia hạn và lịch sử. Test web kiểm hạn mới, thời gian còn lại và dấu thời gian trong lịch sử. Lượt chạy web song song với backend có hai lỗi chờ UI. Chạy riêng hai test đạt và lượt web độc lập đạt 108/108. Root test có 742 pass và 4 suite PostgreSQL được bỏ qua theo cấu hình mặc định. Bốn test PostgreSQL tập trung vào gia hạn, Publish và rollback đều pass. Lint, type-check, format-check, build và kiểm tra diff đều exit 0.

## 2026-12-12 — Chọn khoảng dòng bằng chứng trong review TA

OpenAI Codex triển khai [góp ý của Vỹ](https://github.com/2609-AWAD-23-3/leetkob/issues/69#issuecomment-7650834699) từ `develop` tại `11e1afe`. Tách sự kiện chuột và chọn khoảng vào component TA, dùng lại các nút số dòng của `CodeView`. Cách này giữ phần đầu cố định của màn sinh viên trong [PR #149](https://github.com/2609-AWAD-23-3/leetkob/pull/149) trong component dùng chung.

Test trên giao diện kiểm kéo thêm, kéo bỏ, thu hẹp khoảng khi kéo ngược, Shift + click, kích hoạt bằng bàn phím và danh sách dòng gửi khi lưu. Web lint, build gồm typecheck và 110 test web exit 0. Root format-check và `git diff --check` exit 0. Test web dùng API giả lập.

Theo phản hồi sau khi xem demo, dòng TA chọn dùng nền cam, vạch cam bên trái và viền dưới. Dòng pipeline đề xuất có vạch cam bên trái. Màu chỉ áp dụng trong component TA. Build web và 4 test review tập trung exit 0.

Trước khi mở PR, chạy lại `npm --prefix web run lint`, `npm --prefix web run build`, `npm --prefix web test` (110/110), root `npm run format-check` và `git diff --check`. Tất cả exit 0. Không có file thay đổi trùng với PR #149 tại `6382d17`.

## 2026-12-13 — Giới hạn 50 dòng bằng chứng ở màn review

OpenAI Codex xử lý góp ý P2 của Phúc trên nền `761f2d6aa374816b0aafa4873d909d8ffafe5f6c`. Thao tác làm tổng số dòng vượt giới hạn của contract sẽ hiện cảnh báo ngay và giữ lựa chọn hợp lệ trước đó. Ba test mới chọn đúng 50 dòng, thử thêm bằng click, Shift + click hoặc kéo, rồi xác nhận request lưu vẫn gửi đúng các dòng 1–50. API dùng mock trong suite web. 7 test review tập trung, toàn bộ web 113/113, lint, build gồm typecheck, root format-check và `git diff --check` đều exit 0.

## 2026-12-13 — Sửa nội dung lab trước bài nộp đầu tiên

- **Tool:** Codex. Kiểm tra trên thay đổi local từ `develop` `8ed22c9`, theo [góp ý của Vỹ](https://github.com/2609-AWAD-23-3/leetkob/issues/69#issuecomment-7657748772).
- **Changed:** Thêm API và form sửa đề, test, ràng buộc. Migration `0012_lab_content_changes` ghi người sửa, giờ sửa và nhóm trường thay đổi cùng transaction. Phần check trước khi ghi dùng cùng khóa lab với intake và Publish. Revision ngăn ghi đè khi hai TA cùng mở form.
- **Rejected:** Bản đầu áp dụng điều kiện chưa có bài nộp và chưa Publish cho mọi thay đổi ràng buộc. Đối chiếu [FAQ-07](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md#faq-07) phát hiện các thao tác thêm ràng buộc hoặc tăng mức trừ từ lúc mở lab vẫn phải bị chặn. Đã sửa API, thêm test ở đúng thời điểm mở và thêm nhãn cập nhật cuối trên đề bài.
- **Kiểm tra:** Contract lab 16 test, 2 test PostgreSQL tập trung và 2 test giao diện tập trung đều thoát 0. Kiểm tra trên Chromium với API local in-memory xác nhận lưu thay đổi, hiện lịch sử và giải thích khi lab có bài nộp bị khóa. `npm test` thoát 0 với 748 pass và 4 suite PostgreSQL được chạy riêng. Lint, type-check, format-check, web build và kiểm tra diff đạt.
- **Lượt chạy đầy đủ:** `npm run test:db` thoát 0 với 176 pass. Lượt Vitest mặc định chạy cùng các bộ kiểm tra khác thoát 1 với 122 pass và 8 lỗi chờ UI hoặc timeout. Chạy lại bằng `npm --prefix web test -- --maxWorkers=1 --testTimeout=15000` với `TZ=Asia/Ho_Chi_Minh` thoát 0 với 130 pass.

## 2026-12-14 — Chụp lại giao diện TA

OpenAI Codex dùng Computer Use để thao tác trên bản local dựa trên `3665996` với các thay đổi chưa commit và dữ liệu QA trong bộ nhớ. Ảnh 25–36 ghi nhận menu Excel/CSV theo trạng thái Publish, tab Mọi verdict, bộ lọc khi quay lại, hồ sơ TA, mục chặn Publish, khiếu nại và chi tiết review. Lượt này kiểm UI bằng trình duyệt và cập nhật biên bản. Chưa tải lại tệp xuất, gửi thay đổi hồ sơ hoặc chạy lại bộ test ứng dụng.

`npm.cmd run format-check` và `git diff --check` thoát 0. Kiểm tra liên kết tìm thấy đủ 36 ảnh được tham chiếu và mở được cả 12 ảnh JPEG mới.

## 2026-12-14 — Kiểm lại tệp xuất bảng điểm

OpenAI Codex tải Excel và CSV từ bảng điểm QA bằng Computer Use, đọc lại workbook với ExcelJS và đối chiếu từng cột với CSV. So sánh đầu tiên dùng sai username và MSSV của fixture. Sau khi lấy dữ liệu từ cả hai tệp, kết quả trùng nhau và điểm khớp giao diện. Ghi lại kích thước dòng và cột trong [biên bản](README.md).

Nhánh export được tách từ `develop` tại `f8ff5ee`. Test contract ban đầu tham chiếu API sửa hồ sơ trong checkout QA. Test trên nhánh riêng phát hiện lỗi này và thiếu import ExcelJS. Đã chuyển dữ liệu liên hệ vào fixture và bổ sung import. `npm.cmd test` thoát 0 với 755 pass và 4 nhóm PostgreSQL chạy riêng. Nhóm PostgreSQL Bảng điểm có 14/14 pass. Lượt test web đầu có hai lỗi chờ tiêu đề ở màn sinh viên. Chạy lại `npm.cmd --prefix web test -- --maxWorkers=1 --testTimeout=15000` với `TZ=Asia/Ho_Chi_Minh` cho 146/146 pass. Lint, type check, format-check, web build và `git diff --check` đều thoát 0.
