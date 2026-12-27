# PA06-FINAL · Nhật ký hỗ trợ AI

## 21/12/2026 · Thiết lập bảng đối chiếu cho [#182](https://github.com/2609-AWAD-23-3/leetkob/issues/182)

- **Tool** — OpenAI Codex, PowerShell, Git, GitHub CLI và Python. Nền `origin/develop` tại `f79f6fc2f254a5d5537433982abf253cc9579afd`, worktree riêng.
- **Asked for** — Vỹ duyệt một issue tổng, bảng theo rubric và đồng bộ kế hoạch. Dùng đúng hai tệp đính kèm và ba thông báo Classroom. Giữ nguyên người phụ trách các task, bản PA05 và dữ liệu chấm.
- **Kept** — Một bảng có phiên bản cho F1–F11 và W1.1–W4.3. Issue tổng giữ các mốc chung, bốn issue hiện tại giữ bằng chứng triển khai và review.
- **Changed** — Sau khi kiểm nhật ký PA03-T10, thêm ví dụ assistant phát hiện checkout chung và tạo worktree riêng cho W3.3. Ghi rõ bằng chứng Q1 và M1–M9 từ CI và phần cần xác nhận khi chạy demo. Giữ bản dịch 10 trang với liên kết về đúng PDF lịch sử.
- **Rejected** — Không lấy dòng ví dụ `Tool: none` trong mẫu làm chứng cứ W4.3. Không suy điểm từ tên file test, từ kết quả PA05 hay từ tỉ lệ hoàn thành checklist.
- **Checks** — So sánh byte bằng Python với hai tệp giảng viên cung cấp, đối chiếu 25 mã và trọng số theo mẫu, tổng 60 + 16 + 12 + 6 + 6, 39 mục mở và liên kết tương đối trong plan, bảng và các mục lục (exit 0). Xem PR để kiểm kết quả tại SHA nhánh.
- **Checks local** — Trên mã nguồn `f79f6fc`, Node 24.22.1, npm 11.19.1, `MODEL_OFF=1`. `npm ci --ignore-scripts --no-audit --no-fund --prefer-offline`, `npm run lint`, `npm run type-check`, `npm run build` đều exit 0. Hai lần `npm test` đầu có 1 lỗi mỗi lần (exit 1). Lần hai ghi nhận `spawnSync ETIMEDOUT` tại `tests/integration/auth-runtime.test.mjs:75`. Chạy `node --test tests/integration/auth-runtime.test.mjs` đạt 3/3, sau đó `npm test` đạt 831, bỏ qua 4, lỗi 0 (cả hai exit 0). Không sửa timeout, test hay sản phẩm.
- **By hand** — Vỹ duyệt cách tổ chức. Việc kiểm bằng chứng, thống nhất điểm, tỉ lệ đóng góp, phê duyệt độc lập và nộp bài vẫn chờ nhóm thực hiện. Chưa chạy demo hay xác minh deployment cho PA06.
