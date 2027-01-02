# PA06-T04 · Phần E và G của [#187](https://github.com/2609-AWAD-23-3/leetkob/issues/187)

## 01/01/2027 · Giờ Việt Nam

- **Tool** — Codex qua Orca, Git, GitHub CLI, PowerShell, Node 24.22.1, npm 11.19.1 trên Windows. Nền `4b60a2e`. Vỹ yêu cầu rà F1–F11, ghi các ca tái hiện chung và sửa phần mình phụ trách. Codex thực hiện kiểm tra, biên soạn issue, viết mã, test và chuẩn bị PR.
- **Changed** — `431a28b` giữ dòng gốc sau khi G2 đã xác minh. `1b35738` yêu cầu model dẫn dòng trực tiếp cho pass khi có căn cứ. `41725b9` nêu rõ dữ liệu gửi model ở API và màn hình nộp. Khi lý do của khoản trừ bị thiếu, học viên thấy dòng do TA xác nhận. Lý do xử lý khiếu nại vẫn riêng.
- **Rejected** — Không dùng so khớp từ khóa ở UI để đoán reason cũ. Client thiếu thông tin để sửa đúng trường hợp đó, cần B ở server. Không ép mọi pass phải dẫn một dòng vì một số ràng buộc chỉ đòi hỏi hành vi bị cấm vắng mặt. Không dùng thay đổi prompt để khẳng định số lượt pass thiếu dòng đã giảm.
- **Checks** — `MODEL_OFF=1` khi chạy local. Các test cần phản hồi model dùng fake. Trước khi sửa, ba test backend và hai test Web mới hoặc bổ sung đều đỏ (exit 1). Ca 501 ký tự mất phần cuối. Sau sửa, cùng lệnh đạt 3/3 và 2/2 (exit 0). Đối chứng gồm 499, 500, 501, 600 ký tự và pass có hoặc không có dẫn chứng.
- **By hand** — Vỹ giao phạm vi và quyết định giữ hồ sơ tự chấm ở máy cá nhân. Chưa có xác nhận review độc lập cho lần sửa này. Chờ Vượng kiểm E và G, đối chiếu bản triển khai và CI đúng SHA.

## Lệnh đối chiếu

Chạy từ gốc repo sau `npm ci --ignore-scripts` ở gốc và trong `web`, cài ở cả hai nơi đạt. Lệnh khớp tên test trên hai bản trước và sau sửa (có cùng thay đổi test).

```powershell
$env:MODEL_OFF='1'
npm.cmd run build
node --test --test-reporter=tap --test-concurrency=2 --test-name-pattern="keep the full verified|request supporting lines|submission notice identifies" tests/unit/checker-run.test.mjs tests/unit/model-evaluate.test.mjs tests/contract/submissions.test.mjs
npm.cmd --prefix web test -- --maxWorkers=1 tests/app.test.tsx -t "giải thích khoản trừ|student nộp bài, nhận queued"
```

## Kiểm tra rộng hơn

| Kiểm tra trên nội dung mã tại `41725b9` | Kết quả local |
| --- | --- |
| `npm run lint`, `npm run type-check`, `npm run format-check`, `npm run build`, `git diff --check` | Từng lệnh exit 0 |
| `npm --prefix web run lint`, `npm --prefix web run typecheck`, `npm --prefix web run build` | Từng lệnh exit 0. Vite cảnh báo kích thước chunk |
| `npm test` | Exit 1, 833 đạt, 4 bỏ qua. Tiến trình con ở auth-runtime.test.mjs:75 quá 5 giây. [Lịch sử #184](https://github.com/2609-AWAD-23-3/leetkob/pull/184#issuecomment-8225600396) |
| `node --test tests/integration/auth-runtime.test.mjs` | Exit 0, 3/3 |
| `node --import tsx --test --test-concurrency=3 --test-reporter=tap 'tests/**/*.test.{mjs,js,ts}'` | Exit 0, 834 đạt, 4 bỏ qua |
| `npm --prefix web test -- --maxWorkers=2` | Exit 1, 153/156. Hai ca hồ sơ và một ca tạo lab trong ta-admin.test.tsx gặp lỗi chờ UI. Đã gặp ba ca tương tự tại mốc trước sửa ở mục H. |

Không nới timeout hoặc assertion. Chưa thử luồng thật trên deployment. Kết quả CI, gồm model thật khi có request ID, theo run của PR. Không thay đổi bộ eval hay nhãn.

## Kiểm chéo giao diện sau khiếu nại

Worker Codex đọc riêng diff tại `7487f3d` và phát hiện lời xác nhận vi phạm có thể xuất hiện cả sau khi khoản trừ được gỡ. Codex tái hiện trên MarksPanel bằng dữ liệu điểm đã tải với lý do null, trạng thái removed, khiếu nại accepted và điểm đã hoàn. Ca đối chứng dùng khoản còn hiệu lực, lý do null hoặc toàn khoảng trắng, kèm một lý do có xuống dòng và khoảng trắng hai đầu.

- **Changed** — Chỉ tạo lời giải thích dự phòng cho khoản còn hiệu lực. Giữ nguyên văn lý do khác rỗng và hiển thị phản hồi khiếu nại riêng. Không thay cách tính điểm hoặc chọn lý do trên server.
- **Checks** — Lần đầu truy vấn số 10 trùng cả điểm gốc và điểm cuối. Sau khi giới hạn truy vấn vào tổng điểm, chạy cùng lệnh dưới đây ở bản cũ với test mới được 1/4 (exit 1). Hai ca mất khoảng trắng, một ca còn lời xác nhận sau khi gỡ. Sau sửa đạt 4/4 (exit 0), gồm cả luồng làm mới điểm. Web lint và build gồm typecheck đều exit 0.
- **Giới hạn** — Ca đã gỡ dùng dữ liệu giả lập sau tải lại, chưa chứng minh API trả đúng lý do hoặc lưu được quyết định trên deployment. Chờ B và review của Vượng.

```powershell
$env:MODEL_OFF='1'
npm.cmd --prefix web test -- --maxWorkers=1 tests/app.test.tsx -t 'giải thích khoản trừ|khoản trừ đã gỡ|published và mark'
```

# PA06-T04 · Phần A–D, H và J của Vượng

## 01/01/2027 · Kiểm lại, sửa A và rà giao diện TA

- **Tool** — Claude Code (Claude Opus 5.6) trên Windows, Node 24.24.0, Git, Docker, PostgreSQL 16, Playwright. Nền `3a33ac5`, nhánh local. Bản sửa A–D, H, J và nút "Chấm lại" ban đầu do Codex hỗ trợ viết trước phiên này (Vượng xác nhận), xem [VUONG.md](VUONG.md).
- **Asked for** — Vượng yêu cầu kiểm lại các mục được giao, sửa A, đọc lại yêu cầu rồi đi hết các luồng TA có quay clip, sửa cột Hạn nộp và ba điểm nhỏ tìm thấy.
- **Assistant phát hiện** — Claude Code thấy bản sửa A viết cùng Codex đưa mọi bài AC vào soát lại, kể cả bài đã bị bài nộp sau thay thế. Một sinh viên có 4 bài AC thì cả 4 bị soát lại. Các test đang xanh không bắt được lỗi này.
- **Changed** — A chỉ soát lại bài AC được tính điểm và bài chưa chấm xong. Trang lớp đưa Hạn nộp lên cạnh tên lab. Gợi ý khi Publish bị chặn nhắc nút "Chấm lại". Bảng điểm và file xuất xếp tên theo tiếng Việt, số theo giá trị. Web dịch câu hết ngân sách model.
- **Rejected** — Không đổi câu tiếng Anh ở worker, vì dữ liệu cũ vẫn là tiếng Anh và contract đang nêu câu đó. Không dịch khi nguyên nhân không phải `cost_cap`, để lời của model giữ nguyên văn. Lần sửa cột Hạn nộp đầu tiên bị loại vì đo ở 1280 px vẫn khuất 78 px.
- **Assistant làm sai** — Script quay clip có bộ chọn trùng với chú thích do chính nó vẽ, kỳ vọng 404 khi TA lớp khác gọi Publish trong khi contract ghi 403, và gọi sai route gỡ sinh viên. Đối chiếu ảnh chụp, contract và code cho thấy lỗi ở script, không sửa sản phẩm để script đạt.
- **Checks** — Test mới cho A, gợi ý Publish, thứ tự tên và câu ngân sách đều đỏ trước khi sửa. Sau sửa, `npm.cmd test` đạt 849, bỏ qua 4 nhóm PostgreSQL. Bốn file PostgreSQL chạy riêng đạt 184/184. Web đạt 163/163. Build, lint, type-check, format-check đều exit 0. Một lượt `postgres-store` dừng ở giới hạn 60 giây do assistant đặt, chạy lại trọn file đạt 143/143.
- **Clip** — 40 bước trên app local đều đạt sau khi sửa script. Sandbox thật, model giả, lỗi hệ thống tạo có chủ đích. Bài nộp và khiếu nại của sinh viên gửi qua API. Clip quay trước khi sửa cột Hạn nộp và ba điểm nhỏ, chưa lưu trong repo.
- **By hand** — Vượng chọn việc cần sửa và yêu cầu giải thích lỗi A trước khi cho sửa.
- **Giới hạn** — Chưa chạy model thật, eval gate trên CI hoặc deployment. Chưa có reviewer độc lập. Nút "Chấm lại" nằm ngoài các mục A–J, cần nhóm thống nhất. Không dùng mục này làm dẫn chứng `Tool: none`.

## 01/01/2027 · Bổ sung nút "Chấm lại"

- **Tool** — Claude Code (Claude Opus 5.6), cùng môi trường ở trên.
- **Asked for** — Vượng hỏi nút có chạy đúng yêu cầu không, nghe ba hạn chế rồi yêu cầu bổ sung luôn, dù assistant đề xuất chưa cần làm trước demo.
- **Changed** — Chấm lại mọi bài lỗi một lượt, lịch sử chấm lại cho TA, và mốc vào lại hàng đợi để không gây cảnh báo giả. Chi tiết ở [VUONG.md](VUONG.md).
- **Rejected** — Không để web gọi từng bài khi chấm hàng loạt, vì có thể dừng giữa chừng. Không đặt lại mốc chờ cho bài chưa chấm xong, vì sẽ che hàng đợi kẹt thật. Không tính SLO từ lúc vào lại, vì ADR 0004 đếm mỗi bài một lần. Không sửa migration 0015, phòng khi máy đã chạy bản đó.
- **Assistant làm sai** — Test tuổi hàng đợi bản đầu bỏ sót một bài còn chờ nên đỏ sai lý do, đã sửa kịch bản và giữ nguyên kỳ vọng. Test telemetry thiếu kiểm tra kiểu, `npm run type-check` phát hiện.
- **Checks** — Hai test tuổi hàng đợi và SLO đỏ trước khi sửa, trả 3600 thay vì 0 và 2 mẫu thay vì 1. Kết quả đầy đủ ở VUONG.md.
- **By hand** — Vượng quyết định làm cả ba phần. Chưa ghi nhận Vượng tự đọc diff.

## 01/01/2027 · Kiểm ảnh hưởng đến sinh viên và phần của người khác

- **Tool** — Claude Code (Claude Opus 5.6), cùng môi trường ở trên.
- **Asked for** — Vượng yêu cầu quay lại các luồng trên web, xem ảnh hưởng đến phần người khác và web sinh viên, rồi cho commit và mở PR.
- **Assistant phát hiện** — Bài AC của sinh viên tạm hiện "chờ chấm" khi TA sửa ràng buộc. Chi tiết ở [VUONG.md](VUONG.md).
- **Assistant làm sai** — Script sinh viên gửi `accept` thay vì `accepted` và có bộ chọn khớp hai chỗ. Sửa script, không đổi sản phẩm.
- **By hand** — Assistant đề xuất giữ AC trong lúc soát lại. Vượng không sửa, vì chỉ là trạng thái chờ, và yêu cầu ghi vào PR để nhóm tham khảo.

## 01/01/2027 · Sửa theo review của Phúc và Vỹ

- **Tool** — Claude Code (Claude Opus 5.6), cùng môi trường ở trên.
- **Asked for** — Vượng yêu cầu kiểm phản hồi của hai reviewer, rồi chỉ sửa sáu điểm chặn, không làm các góp ý nhỏ.
- **Reviewer phát hiện** — Sáu điểm do Phúc và Vỹ tìm ra, assistant và các test đang xanh trước đó đã bỏ sót. Riêng trạng thái phía sinh viên đã nêu trong PR nhưng để ngỏ.
- **Changed** — Chi tiết ở [VUONG.md](VUONG.md). Trạng thái giữ AC được tính ở server cho cả API và SSE, không sửa web sinh viên.
- **Rejected** — Không ghi trạng thái giả vào store, vì TA và Publish cần trạng thái thật. Không bỏ luật hai chữ số khi sửa lab, chỉ bỏ qua giá trị không đổi.
- **Assistant làm sai** — Hai test mới đầu tiên đỏ vì gọi sai hàm và dùng lab không có ràng buộc, không phải vì lỗi cần sửa. Assistant sửa test rồi chạy lại trên bản `9505113` để xác nhận chúng đỏ đúng lý do. Script trình duyệt ban đầu dùng giờ thật nên lab mẫu đã đóng, sửa script, không đổi sản phẩm.
- **Checks** — Kết quả đầy đủ ở VUONG.md.
- **By hand** — Vượng chọn phạm vi sáu điểm. Chưa ghi nhận Vượng tự đọc diff.

## 02/01/2027 · Ca khoảng trắng trong raw string

- **Tool** — Claude Code (Claude Opus 5.6), cùng môi trường ở trên.
- **Asked for** — Vượng yêu cầu xem phản hồi mới của Phúc, hỏi rõ ca lỗi rồi cho sửa và đẩy lên.
- **Assistant làm sai** — Bản sửa raw string trước chỉ chặn việc đổi escape, vẫn cắt khoảng trắng hai đầu trước khi so. Phúc phát hiện.
- **Changed** — So chính xác khoảng trắng đầu dòng khi dòng bắt đầu bên trong raw string. Chi tiết ở [VUONG.md](VUONG.md).
- **Rejected** — Không siết thụt đầu dòng của code thường, vì sẽ đổi `violation` đúng thành `unsure`. Không so khoảng trắng cuối dòng, vì prompt không gửi phần đó.
- **By hand** — Vượng quyết định sửa sau khi nghe giải thích. Chưa ghi nhận Vượng tự đọc diff.

## 02/01/2027 · Tự rà lại toàn PR

- **Tool** — Claude Code (Claude Opus 5.6), cùng môi trường ở trên.
- **Asked for** — Vượng thấy PR bị yêu cầu sửa nhiều lần, yêu cầu rà lại các mục xem còn lỗi không, rồi cho sửa và đẩy lên.
- **Assistant phát hiện** — G2 còn sót chuỗi nối dòng, bài kẹt `failed` khi TA xóa ràng buộc đang soát lỗi, và test web trên Windows vẫn có lượt timeout.
- **Assistant làm sai** — Hai lần sửa G2 trước chỉ xử lý đúng ca được báo, không tìm ca cùng loại. Lúc đầu nói timeout web không do máy tải nặng, sau khi so thời gian các lượt thì rút lại, vì cả lượt đó chạy chậm gấp đôi.
- **Changed** — Chi tiết ở [VUONG.md](VUONG.md).
- **Rejected** — Không tăng ngưỡng 5 giây và không bỏ assertion để test web đạt.
- **By hand** — Vượng yêu cầu rà lại và quyết định sửa. Sau khi bản `fd1902e` được đẩy lên, Vượng xác nhận đã tự đọc xong diff (02/01/2027). Các mục trước ghi "chưa ghi nhận" là đúng tại thời điểm viết.

## 02/01/2027 · Review PR 190 và câu hết ngân sách

- **Tool** — Claude Code (Claude Opus 5.6), cùng môi trường ở trên.
- **Asked for** — Vượng yêu cầu review PR 190 của Phúc, sau đó cho đăng review Approve và sửa câu dịch ở PR này.
- **Assistant phát hiện** — Câu `cost_cap` mới của PR 190 không khớp bộ dịch ở màn hình TA. Chỉ lộ khi gộp hai PR.
- **Changed** — `web/src/features/ta-lab/review-item.tsx` nhận cả câu cũ và câu mới, thêm một ca test.
- **Assistant làm sai** — Script đo khoản giữ chỗ lỗi vài lần vì dữ liệu giả sai định dạng, sửa xong mới lấy số.
- **Checks** — Chi tiết ở [VUONG.md](VUONG.md).
- **By hand** — Vượng quyết định Approve và sửa. Sau khi bản `98ad2ea` được đẩy lên, Vượng xác nhận đã tự đọc xong diff (02/01/2027).

## 02/01/2027 · Timeout test web sau review của Vỹ

- **Tool** — Claude Code (Claude Opus 5.6), cùng môi trường ở trên.
- **Asked for** — Vượng yêu cầu xem hai góp ý không chặn merge có sửa được không, sau đó cho sửa, test lại và merge nếu đạt.
- **Assistant phát hiện** — Lần tải đầu của thư viện hiệu ứng ở trang đăng nhập tràn sang test kế tiếp.
- **Changed** — Tải sẵn thư viện trước khi test chạy.
- **Rejected** — Không tăng ngưỡng 5 giây. Không chỉnh prompt cho bài `unsure` của dev set.
- **Checks** — Chi tiết ở [VUONG.md](VUONG.md).
- **By hand** — Vượng quyết định sửa và merge. Chưa ghi nhận Vượng tự đọc diff của lần sửa này.
