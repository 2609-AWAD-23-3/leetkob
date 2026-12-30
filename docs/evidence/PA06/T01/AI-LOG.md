# PA06-T01 · Đối chiếu bằng chứng quy trình AI

## 28/12/2026 · [#76](https://github.com/2609-AWAD-23-3/leetkob/issues/76)

- **Tool** — OpenAI Codex, Git, GitHub CLI, PowerShell, Python và Node.js. Nền `develop` tại `6a59a5b640c8f7e51f2b220c18c10dd54063f70f`.
- **Asked for** — Vỹ yêu cầu tìm bằng chứng thực cho từng dòng W1–W4, kiểm lại mức điểm dự kiến, báo trên issue và mở PR để review độc lập.
- **Kept** — Dùng PR #178 làm ví dụ, giữ nguyên test dự án và các mốc trước/sau. Bảng [đối chiếu](README.md) dẫn đến log, commit, review và CI.
- **Changed** — Chuyển cả W1 sang vòng hai vì xác định được mốc trước bàn giao và hai commit liên tiếp. Tách kiểm tra năm cặp trước/sau khỏi kiểm tra một lỗi xuyên tám SHA. Chọn quyết định migration của Vượng cho W4.2 vì nhật ký ghi rõ người duyệt và phương án.
- **Rejected** — Không coi review hay tin chuyển việc nội bộ là brief hoàn chỉnh. Không nhận CI cũ đã đỏ khi chỉ có test hồi quy chạy lại bắt lỗi. Không lấy ví dụ từ mẫu hoặc việc có AI tham gia để nhận W4.3.
- **Checks** — Codex chạy trên Windows cho Vỹ, nền `6a59a5b` ([nhật ký ban đầu tại `0acdb3a`](https://github.com/2609-AWAD-23-3/leetkob/blob/0acdb3a7b12a5c73fd2a7b2989d46ddef8e8d6f3/docs/evidence/PA06/T01/AI-LOG.md#L5-L12)). Node 24.22.1, npm 11.19.1, `MODEL_OFF=1`. Build TypeScript trên 18 bản trích đều exit 0. Trong 18 lượt chạy test, 8 lượt tái hiện lỗi exit 1 và 10 lượt đạt exit 0. Lệnh, mã nguồn và kết quả ở [năm cặp test](replay.txt) và [tám SHA](causality.txt). Đã đối chiếu SHA-256 file test với blob Git và quan hệ cha con trong năm cặp. Trên nền PR, `npm run lint`, `npm run type-check`, `npm run build` và lệnh lọc `ADL shadow:` trong [README](README.md) đạt 20/20 test, các lệnh exit 0.
- **Local** — Cùng lượt trên nền `6a59a5b`, `npm test` exit 1 (830 đạt, 4 bỏ qua, 1 timeout `spawnSync` ở `tests/integration/auth-runtime.test.mjs:75`). `node --test tests/integration/auth-runtime.test.mjs` đạt 3/3. Node test runner với `--import tsx --test --test-concurrency=3 --test-reporter=tap` trên toàn bộ file test backend đạt 831, bỏ qua 4 suite PostgreSQL, exit 0. Giữ nguyên timeout và assertion.
- **By hand** — Vỹ yêu cầu rà và công bố để nhóm kiểm. Codex hỗ trợ điều tra, chạy kiểm tra và viết tài liệu. Phúc chưa review bộ hồ sơ này. Chưa chốt điểm, xác nhận SHA demo hoặc nộp báo cáo.

## 28/12/2026 · [Phản hồi của Vượng trên #184](https://github.com/2609-AWAD-23-3/leetkob/pull/184#issuecomment-8127685611)

- **Tool** — Codex, Orca, GitHub CLI, Git, Python và Node.js trên nền `0acdb3a`.
- **Asked for** — Kiểm lại nguồn W1.1 và phạm vi công việc của #174 ở W4.3. Bổ sung bằng chứng cho W1.4, W3.3 và W4.2.
- **Kept** — Vòng hai #178 cho cả W1, mức dự kiến 36/40 và yêu cầu kiểm CI tại SHA demo cuối.
- **Changed** — Đối chiếu bản giao việc của phiên đã hoàn tất sửa lỗi với giờ commit và phản hồi trên #178. Sửa mốc giao việc thành 12:30:33 (UTC+7). Tách yêu cầu kỹ thuật do công cụ điều phối tổng hợp khỏi quy tắc trong AGENTS. Thêm lượt kiểm lại hai biến thể, nguồn quy tắc kiểm worktree và log G1.
- **Rejected** — Loại mốc tạo thông báo khỏi bằng chứng nhận việc. Giữ W1.1 ở 2/4 vì brief chưa chỉ rõ test cấm sửa. Giữ W4.3 ở 0/2 vì kết quả thu hồi chưa chứng minh quyết định và cách thực hiện thủ công.
- **Checks** — Codex kiểm liên kết file và phạm vi dòng Git, đủ 14 dòng W và 11 dòng F. Node 24.22.1, npm 11.19.1, `MODEL_OFF=1`. `npm run lint`, `npm run type-check`, `npm run build` và lệnh test lọc `ADL shadow:` trong README đều exit 0, 20/20 test đạt. [Vỹ báo kết quả Windows ở `371a683`](https://github.com/2609-AWAD-23-3/leetkob/pull/184#issuecomment-8139664440) với `npm test` mặc định đạt 831, bỏ qua 4, exit 0. Lượt này không chạy lại 18 lượt lịch sử.
- **By hand** — Vượng báo đã đối chiếu đủ 14 dòng và chạy lại 18 lượt ở `0acdb3a`. Codex kiểm nguồn và cập nhật tài liệu sau góp ý. Chưa ghi nhận phê duyệt bản sửa.

## 28/12/2026 · Đối chiếu [bằng chứng W4.3 của Vượng](https://github.com/2609-AWAD-23-3/leetkob/pull/184#issuecomment-8141358321)

- **Tool** — Codex, Git, GitHub CLI, PowerShell và Python trên nền `371a683`.
- **Asked for** — Kiểm tra nhật ký bổ sung sau lượt review, phân định việc tự làm và phần có AI hỗ trợ cho báo cáo và diễn tập.
- **Kept** — Giữ nguyên nhật ký gốc của Vượng, mức W1.1 và yêu cầu W2.1 tại SHA demo.
- **Changed** — Đề xuất W4.3 từ 0 lên 2 điểm dựa trên [lý do và thao tác do Vượng ghi](https://github.com/2609-AWAD-23-3/leetkob/blob/69cad3992d6ac0ee6e2fe1cdce58d1b8080334a3/docs/evidence/PA04/T08/AI-LOG.md#L111-L133). Phân biệt ngày thực hiện 20/12 với ngày ghi bổ sung 28/12. Ghi điều kiện đối chiếu tại bản demo.
- **Rejected** — Không mở rộng `Tool: none` sang toàn bộ #174, việc chuẩn bị nhật ký hoặc PR. Trạng thái Disabled riêng lẻ chỉ cho biết kết quả.
- **Checks** — [Vỹ báo kết quả Windows ở `d1ea60b`](https://github.com/2609-AWAD-23-3/leetkob/pull/184#issuecomment-8144168623), Codex hỗ trợ chạy với `MODEL_OFF=1`. `npm test` exit 1 tại `tests/integration/auth-runtime.test.mjs:75` (830 đạt, 4 bỏ qua). Chạy riêng file đạt 3/3. Chạy đủ với `--test-concurrency=3` đạt 831, bỏ qua 4, exit 0.
- **By hand** — Vượng xác nhận quyết định và thao tác quản trị. Codex đối chiếu tài liệu và cập nhật T01. Không truy cập Console hoặc thực hiện lại thao tác.

## 30/12/2026 · [Phúc kiểm 14 dòng trên #184](https://github.com/2609-AWAD-23-3/leetkob/pull/184#pullrequestreview-6559648879)

- **Tool** — Codex, Orca, Git, GitHub CLI, PowerShell, Python và Node.js trên nền `d1ea60b3a6acf7342366490cc48a3f75b6c13ff2`.
- **Asked for** — Kiểm nguồn brief vòng hai #178, CI và nhật ký tại bản đang chạy.
- **Kept** — W1.1 ở 2/4. Mốc 12:30:33 chỉ kiểm được nội bộ. Review và commit công khai xác nhận yêu cầu sửa và thời điểm sửa.
- **Changed** — Ghi nhận 14 dòng đã được rà về bằng chứng. Tạm tính 36/40 trên `d93281d`. Đối chiếu `curl -fsS https://app.flytest.io.vn/version`, `git rev-parse 'pa5^{commit}'` và `gh run view 50597788717 --json headSha,jobs` (exit 0, SHA trùng, bốn job đạt). `git diff d93281d 69cad39 -- docs/evidence/PA04/T08/AI-LOG.md` (exit 0) cho thấy mục ngày 28/12 được thêm ở bản #186.
- **Rejected** — Không công bố trao đổi riêng, suy ngược brief từ diff hoặc cộng hai điểm W4.3 từ SHA khác.
- **Checks** — Codex chạy trên Windows cho Vỹ khi chuẩn bị `504ac9f` từ nền `d1ea60b` ngày 30/12. Nguồn gồm [bản ghi tại `504ac9f`](https://github.com/2609-AWAD-23-3/leetkob/blob/504ac9f29afde8c634eeeed638b12ba1cfa2439d/docs/evidence/PA06/T01/AI-LOG.md#L33-L41) và mục Kiểm chứng trong [mô tả PR #184](https://github.com/2609-AWAD-23-3/leetkob/pull/184). Node 24.22.1, npm 11.19.1, `MODEL_OFF=1`. `npm run lint`, `npm run type-check`, `npm run build` và test lọc `ADL shadow:` (20/20) exit 0. `npm test` exit 1, lần ghi chi tiết đạt 830, bỏ qua 4, timeout `spawnSync` tại `auth-runtime.test.mjs:75`. `node --test tests/integration/auth-runtime.test.mjs` đạt 3/3 và `node --import tsx --test --test-concurrency=3 --test-reporter=tap 'tests/**/*.test.{mjs,js,ts}'` đạt 831, bỏ qua 4, cả hai exit 0. Không chạy lại 18 lượt lịch sử.
- **By hand** — [Phúc đối chiếu CI và các log đã ghi](https://github.com/2609-AWAD-23-3/leetkob/pull/184#pullrequestreview-6559648879) để đề xuất điểm theo SHA. [Phúc xác nhận phạm vi review](https://github.com/2609-AWAD-23-3/leetkob/pull/184#issuecomment-8221709896), không chạy các lượt Windows nêu trên. Codex kiểm nguồn và sửa tài liệu. Chờ nhóm xác nhận SHA thi, diễn tập và chốt điểm cho PDF cùng Form.
