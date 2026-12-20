# AI log — PA05-T15

## 2026-12-13 — Walkthrough trên preview `967e3c4`

- **Tool:** OpenAI Codex, Computer Use trong trình duyệt in-app.
- **Asked for:** Chạy sáu bước walkthrough và kiểm trạng thái trên deployment `967e3c4`.
- **Changed:** Tạo một lab QA, dùng tài khoản mẫu kiểm nộp và chấm, review, Publish, xem điểm, quyết định khiếu nại và hai trường hợp A1/A2. Ghi [kết quả và ảnh](README.md) từ phiên trình duyệt. Các ca API này được chạy qua Swagger UI trên cùng deployment.
- **Rejected:** Lượt A2 đầu đọc nhầm phản hồi đăng nhập cũ của Swagger. Phản hồi 201 cho thấy khiếu nại được tạo. Kiểm `/auth/me` phát hiện phiên là Student Two, tài khoản chủ bài. Dùng khiếu nại QA vừa tạo để kiểm nhánh từ chối. Xác nhận danh tính Student One bằng `/auth/me` rồi chạy A2 lại, nhận 404 `submission-not-found`.
- **By hand:** Vượng giao phạm vi kiểm preview. Lượt này dùng dữ liệu QA, các tài khoản mẫu và không thay đổi source ứng dụng. Vỹ còn lượt kiểm độc lập theo #114.

## 2026-12-20 — Nghiệm thu tag pa5 trên production

Trợ lý AI dùng Playwright với các phiên riêng trên Chromium, kiểm tra API từ chối và tổng hợp [biên bản cùng evidence](final-d93281d/README.md). Người dùng cho phép Publish và xử lý hai khiếu nại trên lab QA T15 pa5 508354. Phiên gián đoạn giữa bước 5 và 6. Đối chiếu /version trước và sau đều ghi nhận d93281d1400bfeb40a0b22dfabe88bc320c56c60. Clip biên tập lưu ngoài repo.

## 2026-12-20 — Kiểm tra B3/B4

Trợ lý AI dùng Playwright trên ba lab QA, đối chiếu PostgreSQL chỉ đọc và log CI của tag pa5. [Biên bản bổ sung](b3-d93281d/README.md) tách kết quả CI khỏi kiểm tra deployment. Một lần quan sát mẫu pass chưa chứng minh phân phối ngẫu nhiên. Không dừng worker và không chạy bộ sandbox trên production. Đồng bộ trạng thái T15 theo #114, giữ xác nhận preview của Vỹ từ #180.
