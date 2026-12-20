# PA05-T16 — Nhật ký hỗ trợ AI ngày 20/12/2026

[Issue #177](https://github.com/2609-AWAD-23-3/leetkob/issues/177) · [PR #178](https://github.com/2609-AWAD-23-3/leetkob/pull/178) · [Lệnh, SHA, mã thoát và số đo từng lượt](README.md)

- **Tool** — OpenAI Codex CLI qua Orca, GitHub CLI, Node.js, Docker và g++. Vỹ phụ trách T16. Codex thực hiện các đợt sửa cục bộ, viết test, kiểm tra và soạn hồ sơ theo phân công của phiên lead. Lead kiểm tra lại, điều phối các lượt CI có model thật và đối chiếu artifact. Bộ test cục bộ dùng model giả hoặc tắt model.
- **Asked for** — Tìm nguyên nhân checker bỏ sót vi phạm trên hai bộ nội bộ, bổ sung đối chứng trước khi sửa, cải thiện recall mà vẫn giữ yêu cầu bằng chứng và kiểm tra nguy cơ trừ oan.

## Phân loại và chốt case

- **Changed** — Codex chấm lại sáu bộ predictions từ ba lượt #172 với dữ liệu trước mở rộng. Tách lỗi tra cứu hàm theo kiểu đối số (ADL) khỏi lỗi bằng chứng rỗng của một nhánh thoát sớm. Sau plan `f85d535`, thêm 8 lời giải riêng và 12 nhãn ở `53e9c38` trước khi đổi checker.
- **Rejected** — Không dùng kết quả 21/22 của bộ cũ làm mốc cho bộ 26 vi phạm. CI chạy lại checker cũ trên cùng 84 cặp cho 23/26, exit 1. Không sửa nhãn, tăng giới hạn hoặc bỏ qua hai ca TLE khi chạy kiểm case song song với test.
- **Checks** — Sau khi cài lại dependency bị thiếu, build exit 0. Chạy riêng kiểm case đạt 40/40. Kiểm đích gọi của sáu đối chứng bằng mã assembly và tên hàm đã giải mã.

## Sai sót của assistant trong nhận diện ADL

- **Changed** — Codex thêm nhận diện iterator chuẩn và kiểm đối số ở `2540158`. Đổi test ghi nhận giới hạn cũ của `sort` để yêu cầu bắt đúng dòng gọi. Đối chứng gồm overload tự định nghĩa, lambda và hàm trong namespace khác.
- **Rejected** — Bản đầu của Codex vẫn báo nhầm năm lời gọi hợp lệ dù cả hai bộ đo đều ghi 0 trừ oan. Lead thử riêng ban-list và kiểm đích gọi bằng một lần biên dịch chung năm ca và các đối chứng với `g++ -std=c++17 -O0 -S` (exit 0). Ba ca dùng biến che tên trong câu lệnh điều khiển, hai ca dùng namespace mở lại hoặc lồng nhau. Codex sửa phạm vi biến ở `311c6cb` và tra cứu namespace ở `552b160`. Giữ test bắt lời gọi thư viện thật bên ngoài phạm vi được che.
- **Checks** — Ba nhóm test ADL ban đầu lỗi 3/9, 9/10 và 6/7 (exit 1). Sau sửa và thêm đối chứng đạt 15/15, 12/12 và 8/8 (exit 0). Kiểm hard rule riêng đạt 55/55 cặp dev và 40/40 cặp riêng. Eval toàn bộ khi tắt model vẫn exit 1.

## Prompt và G2

- **Changed** — Codex cập nhật hướng dẫn xét nhánh thoát, hàm phụ và destructor ở `7cd1d82`, yêu cầu trích dòng cụ thể ở `e367c80`. Sau lượt đầu chỉ đạt 35/37 trên dev, bổ sung cách xác định đại lượng, phạm vi đếm và chứng minh giới hạn ở `7ffc305`.
- **Rejected** — Giữ G2 hạ kết luận thiếu bằng chứng xuống `unsure` dù lý do mô tả đúng. Không lấy việc CI qua ngưỡng 90% hoặc phản hồi của client giả làm bằng chứng đạt mục tiêu 95%.
- **Checks** — Mỗi test prompt mới đều đỏ trước sửa và xanh sau sửa. Tắt riêng điều kiện G2 trong bộ nhớ khiến test thiếu bằng chứng đỏ (exit 1), bỏ thay đổi thì xanh (exit 0). Hai suite evaluator và schema ở `7ffc305` đạt 110/110. Toàn bộ `npm test` tại `7ffc305` đạt 808, bỏ qua 4, exit 0.

## Tổng hợp tại `627ff97`

- **Changed** — Codex tổng hợp ba lượt cũ từ artifact, đối chiếu các mốc mới với #177, #178 và số liệu của lead. Ghi cả lượt CI đỏ, lượt dưới mục tiêu và chi phí. Lead xác nhận đã kiểm digest và chấm lại các artifact mới. Ba lượt `7ffc305` đều đạt trên từng bộ, 219/219 lượt gọi có request ID của provider.
- **Checks** — Trên nền `7ffc305` cùng thay đổi tài liệu, `npm run format-check -- '!prototype/**'`, `node node_modules/prettier/bin/prettier.cjs --ignore-path .gitignore docs/evidence/PA05/T16/*.md --check` và `git diff --check` đều exit 0. Kiểm riêng hai tệp T16 vì cấu hình Prettier mặc định bỏ qua `docs/`. Đối chiếu 22 dòng kết quả, 15 liên kết nội bộ và 15 đích GitHub, gồm 11 lượt CI. Đợt tài liệu không chạy lại model.

## Kiểm lại sau commit tài liệu và sửa đánh giá hành vi

- **Asked for** — Sau khi đẩy `627ff97`, lead kiểm lại cùng checker. [Lượt 3](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50526881612/attempts/3) có 1 ca trừ oan trên dev dù bắt đủ 37/37, eval exit 1. Bộ riêng chưa chạy. Lead giao Codex sửa hướng dẫn chung và viết test độc lập.
- **Rejected** — Ba lượt đạt tại `7ffc305` chưa đủ để loại trừ khả năng tái diễn. Cùng một dòng từng được trích cho cả `pass` và `violation`. Log thiếu `reason` của kết luận sai nên không khẳng định nguyên nhân model đổi ý. Giữ G2, ngưỡng gate, dữ liệu và nhãn.
- **Changed** — Ở `03b15b8`, Codex yêu cầu xét đối tượng thực sự đọc và ghi, phân biệt hiệu ứng của thao tác với lệnh cấm API và giải thích bằng chứng. Test cảm biến tự tạo phân biệt tham chiếu đến dãy gốc, bản sao riêng và vùng nhớ chưa rõ nguồn. Dùng phản hồi giả để kiểm prompt thực gửi và xử lý bằng chứng, không dùng kết quả giả để đánh giá độ chính xác của model.
- **Checks** — Sau build, `node --test --test-name-pattern='prompt: distinguish in-place' tests/unit/model-evaluate.test.mjs` lỗi 1/1 trên prompt `627ff97` (exit 1), đạt 1/1 ở `03b15b8` (exit 0). Hai suite evaluator và schema đạt 111/111. Build, lint, type-check, format-check trừ prototype ngoài Git, `npm test` (809 đạt, 4 bỏ qua) và `git diff --check` đều exit 0. Lead chạy cả `npm run format-check` không loại trừ trên bản trích Git của `7ffc305`, `627ff97`, `03b15b8`, đều exit 0.
- **Kết quả CI** — Lead kiểm digest, mã thoát và chấm lại các bộ predictions đã chạy. Codex đối chiếu bảng trong #177 và liên kết từng lượt. Ba lượt `03b15b8` đều đạt 36/37 trên dev, 26/26 trên bộ riêng, 0 trừ oan, một `model_unsure` trên dev mỗi lượt. Chi phí trung bình tăng từ 0,020623 lên 0,024729 USD/lượt so với `53e9c38`. Kết quả có thể dao động khi chạy lại.
- **By hand** — Lead đã [bàn giao cho #176](https://github.com/2609-AWAD-23-3/leetkob/issues/176#issuecomment-7872921548) và sẽ cập nhật liên kết báo cáo bổ sung sau khi đẩy commit. Chưa xác nhận review độc lập, merge, kiểm release hoặc có kết quả held-out mới.

## Vòng hai của review ADL trên #178

- **Tool và yêu cầu** — Codex qua Orca, GitHub CLI và Node.js. Vượng báo bản sửa trước vẫn trừ oan tham chiếu khởi tạo bằng ngoặc và lambda có kiểu trả về `decltype`.
- **Changed** — Codex viết test trước từng bản sửa. `76392f6` kiểm tra một biểu thức khởi tạo tham chiếu. `b2a4cae` đi ngược qua cả `decltype(...)` và `noexcept(...)` để tìm tham số lambda.
- **Rejected** — Nếu cứ thấy `::` rồi `&` hoặc `&&` trước lời gọi mà coi đó là khai báo, checker có thể bỏ lọt thuật toán chuẩn. Giữ đối chứng logic, thêm đối chứng bit và kiểm tra lại sau khi ra khỏi phạm vi. Giữ nguyên nhãn, guardrail và bộ đo.
- **Checks** — [Lệnh và kết quả](README.md#kiểm-tra-phạm-vi-tên-sau-review-178) ghi hai lượt đỏ 2/8 và 4/12, sau sửa đạt 8/8 và 12/12. Kiểm riêng C1 đạt 6/6 với model tắt. Docker không chạy, WSL thiếu g++, nên chưa xác nhận bằng trình biên dịch C++ ở vòng này.

## Vòng ba của review ADL trên #178

- **Yêu cầu** — Vượng báo lỗi bỏ lọt lời gọi sau phép AND theo bit và trừ oan lời gọi khi tham chiếu rvalue che tên.
- **Changed** — Codex qua Orca thêm test trước từng thay đổi. `ef62505` kiểm tra ngữ cảnh đầu khai báo. `60ce0e4` mở rộng khởi tạo trực tiếp sang tham chiếu rvalue.
- **Rejected** — Ví dụ một dòng ban đầu gộp cả hai lời gọi nên không chứng minh được dòng nào bị trừ oan. Đã dùng lại ví dụ nhiều dòng của reviewer, thêm đối chứng ngoài block và kiểm đích gọi trong assembly.
- **Checks** — [Kết quả vòng ba](README.md#phân-biệt-toán-tử-và-tham-chiếu-sau-review-vòng-ba) ghi test đỏ trước sửa, xanh sau sửa và giới hạn của phân tích token.

## P3 sau review trên #178

- **Yêu cầu** — Vỹ yêu cầu sửa ngay ca bỏ lọt `stoi` sau `&&` đứng riêng đã lưu trên #177.
- **Changed** — Codex qua Orca thêm test và sửa cách tra biến đã khởi tạo trong namespace ở `b09ff9b`. Giữ cách nhận diện tham chiếu khi chưa đủ căn cứ về vế trái.
- **Rejected** — Bản thử chỉ xét block hiện tại đã trừ oan khi bí danh namespace nằm ở block trước. Codex bổ sung đối chứng, thấy test lỗi, rồi kiểm tra cả các block cùng namespace.
- **Checks** — [Kết quả trước và sau sửa](README.md#p3-về-phép-and-đứng-riêng) gồm ca reviewer, các đối chứng và giới hạn.
