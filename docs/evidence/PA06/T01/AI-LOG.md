# PA06-T01 · Đối chiếu bằng chứng quy trình AI

## 28/12/2026 · [#76](https://github.com/2609-AWAD-23-3/leetkob/issues/76)

- **Tool** — OpenAI Codex, Git, GitHub CLI, PowerShell, Python và Node.js. Nền `develop` tại `6a59a5b640c8f7e51f2b220c18c10dd54063f70f`.
- **Asked for** — Vỹ yêu cầu tìm bằng chứng thực cho từng dòng W1–W4, kiểm lại mức điểm dự kiến, báo trên issue và mở PR để review độc lập.
- **Kept** — Dùng PR #178 làm ví dụ, giữ nguyên test dự án và các mốc trước/sau. Bảng [đối chiếu](README.md) dẫn đến log, commit, review và CI.
- **Changed** — Chuyển cả W1 sang vòng hai vì xác định được mốc trước bàn giao và hai commit liên tiếp. Tách kiểm tra năm cặp trước/sau khỏi kiểm tra một lỗi xuyên tám SHA. Chọn quyết định migration của Vượng cho W4.2 vì nhật ký ghi rõ người duyệt và phương án.
- **Rejected** — Không coi review hay tin chuyển việc nội bộ là brief hoàn chỉnh. Không nhận CI cũ đã đỏ khi chỉ có test hồi quy chạy lại bắt lỗi. Không lấy ví dụ từ mẫu hoặc việc có AI tham gia để nhận W4.3.
- **Checks** — Windows, Node 24.22.1, npm 11.19.1, `MODEL_OFF=1`. Build TypeScript trên 18 bản trích đều exit 0. Trong 18 lượt chạy test, 8 lượt tái hiện lỗi exit 1 và 10 lượt đạt exit 0. Lệnh, mã nguồn và kết quả ở [năm cặp test](replay.txt) và [tám SHA](causality.txt). Đã đối chiếu SHA-256 file test với blob Git và quan hệ cha con trong năm cặp. Trên nền PR, `npm run lint`, `npm run type-check`, `npm run build` và lệnh lọc `ADL shadow:` trong [README](README.md) đạt 20/20 test, các lệnh exit 0.
- **Local** — `npm test` exit 1 (830 đạt, 4 bỏ qua, 1 timeout `spawnSync` ở `tests/integration/auth-runtime.test.mjs:75`). `node --test tests/integration/auth-runtime.test.mjs` đạt 3/3. Node test runner với `--import tsx --test --test-concurrency=3 --test-reporter=tap` trên toàn bộ file test backend đạt 831, bỏ qua 4 suite PostgreSQL, exit 0. Giữ nguyên timeout và assertion.
- **By hand** — Vỹ yêu cầu rà và công bố để nhóm kiểm. Codex hỗ trợ điều tra, chạy kiểm tra và viết tài liệu. Phúc chưa review bộ hồ sơ này. Chưa chốt điểm, xác nhận SHA demo hoặc nộp báo cáo.
