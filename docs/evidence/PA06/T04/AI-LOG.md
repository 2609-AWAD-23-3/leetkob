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
