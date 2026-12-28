# PA06-T02 · Nhật ký chuẩn bị #77

## 24/12/2026 · Bản nháp

- Tool — Codex, Git, GitHub CLI, pdftotext, Prettier.
- Yêu cầu — Đọc rubric mới, lập lịch 18 phút, đề xuất phân vai và checklist vấn đáp.
- Nguồn — Worktree từ develop tại f79f6fc. Đọc rubric 13 trang, plan và bảng đối chiếu từ PR #183 tại 025286b. Đây là tài liệu chuẩn bị. Chưa chọn SHA demo.
- Changed — Tách kịch bản, câu hỏi cá nhân và phiếu ghi kết quả. Đặt thời điểm thử H2 sau khi lab đóng để phân biệt với lỗi trước hạn.
- Rejected — Không dùng cách tính điểm B1–B5 của bản dịch cũ. Không tính kết quả CI thay cho kiểm thử deployment, không ghi nhận đã diễn tập hoặc tự chấm. Các phần gán người nói là đề xuất, chưa phải xác nhận phân công của từng thành viên.
- Giới hạn — Chưa chạy trên Meet, chưa xác minh lịch riêng trên Classroom, chưa chạy checker hay gọi model. Không dùng tài liệu có AI hỗ trợ này làm ví dụ Tool: none.

## 28/12/2026 · Điều chỉnh sau đối chiếu rubric

- Tool — Codex, Git, GitHub CLI, Node.js và Prettier. Đối chiếu develop 6a59a5b.
- Changed — Dành thời gian riêng cho sandbox, checker và guardrails trước khi lab đóng. Bổ sung năm câu hỏi nối và thẻ bằng chứng, đối chiếu CI T16 lần 3 và required checks trên main.
- Rejected — Không coi nội dung mẫu Tool: none là W4.3, không dùng test replay tuần tự thay test Publish đồng thời, không suy test reconnect đã tái hiện đúng lúc Publish.
- Chưa chạy Meet hoặc xác nhận SHA demo. Không sửa sản phẩm hay tự chấm.

## 28/12/2026 · Sau review #185

- Tool — Codex, GitHub CLI, Node.js và Prettier trên nền `595c62b`.
- Changed — Giữ backtick của C1 khi sao chép, tách T1a và T1b, sửa hạn bàn giao. Theo #184 tại `371a683`, dùng vòng hai #178 cho cả W1 thay ví dụ prompt.
- Rejected — Không gán quy tắc bảo vệ test trong AGENTS.md cho brief. Không dùng kết quả test local để đánh dấu đã diễn tập.
- Kiểm tra — Với `MODEL_OFF=1`, chạy `runHardRules` trên hai bài lấy từ README. C1 lần lượt pass và violation dòng 6, chỉ C2 chuyển sang model. `node --test tests/contract/labs.test.mjs tests/contract/review-queue.test.mjs` đạt 33/33, exit 0. Chưa chạy Meet hay gọi model thật.
