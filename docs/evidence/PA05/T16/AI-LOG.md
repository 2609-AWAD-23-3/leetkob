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
- **Rejected** — Bản đầu của Codex vẫn báo nhầm năm lời gọi hợp lệ dù cả hai bộ đo đều ghi 0 trừ oan. Lead thử riêng ban-list và kiểm đích gọi với `g++ -std=c++17 -O0 -S`. Ba ca dùng biến che tên trong câu lệnh điều khiển, hai ca dùng namespace mở lại hoặc lồng nhau. Codex sửa phạm vi biến ở `311c6cb` và tra cứu namespace ở `552b160`. Giữ test bắt lời gọi thư viện thật bên ngoài phạm vi được che.
- **Checks** — Ba nhóm test ADL ban đầu lỗi 3/9, 9/10 và 6/7 (exit 1). Sau sửa và thêm đối chứng đạt 15/15, 12/12 và 8/8 (exit 0). Kiểm hard rule riêng đạt 55/55 cặp dev và 40/40 cặp riêng. Eval toàn bộ khi tắt model vẫn exit 1.

## Prompt và G2

- **Changed** — Codex cập nhật hướng dẫn xét nhánh thoát, hàm phụ và destructor ở `7cd1d82`, yêu cầu trích dòng cụ thể ở `e367c80`. Sau lượt đầu chỉ đạt 35/37 trên dev, bổ sung cách xác định đại lượng, phạm vi đếm và chứng minh giới hạn ở `7ffc305`.
- **Rejected** — Giữ G2 hạ kết luận thiếu bằng chứng xuống `unsure` dù lý do mô tả đúng. Không lấy việc CI qua ngưỡng 90% hoặc phản hồi của client giả làm bằng chứng đạt mục tiêu 95%.
- **Checks** — Mỗi test prompt mới đều đỏ trước sửa và xanh sau sửa. Tắt riêng điều kiện G2 trong bộ nhớ khiến test thiếu bằng chứng đỏ (exit 1), bỏ thay đổi thì xanh (exit 0). Hai suite evaluator và schema cuối đạt 110/110. Toàn bộ `npm test` tại `7ffc305` đạt 808, bỏ qua 4, exit 0.

## Tổng hợp và giới hạn

- **Changed** — Codex tổng hợp ba lượt cũ từ artifact, đối chiếu các mốc mới với #177, #178 và số liệu của lead. Ghi cả lượt CI đỏ, lượt dưới mục tiêu và chi phí. Lead xác nhận đã kiểm digest và chấm lại các artifact mới. Ba lượt cuối đều đạt trên từng bộ, 219/219 lượt gọi có request ID của provider.
- **Checks** — Trên nền `7ffc305` cùng thay đổi tài liệu, `npm run format-check -- '!prototype/**'`, `node node_modules/prettier/bin/prettier.cjs --ignore-path .gitignore docs/evidence/PA05/T16/*.md --check` và `git diff --check` đều exit 0. Kiểm riêng hai tệp T16 vì cấu hình Prettier mặc định bỏ qua `docs/`. Đối chiếu 22 dòng kết quả, 15 liên kết nội bộ và 15 đích GitHub, gồm 11 lượt CI. Đợt tài liệu không chạy lại model.
- **By hand** — Phần việc trên mô tả kiểm tra của Codex và phiên lead. Chưa ghi nhận review độc lập của Phúc hoặc Vượng, kết quả held-out mới hay xác nhận bàn giao cho #176.
