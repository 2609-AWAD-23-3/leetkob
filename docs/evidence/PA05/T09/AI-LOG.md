# AI-LOG — PA05 T09

## 2026-12-13 — Viết post-mortem cho đợt chấm 80 bài

- **Tool:** Codex.
- **Asked for:** Viết post-mortem #73 từ lần load test làm hàng đợi chấm vượt SLO.
- **Kept:** Giữ thời gian và kết quả từ output chạy tải, log worker và ảnh lịch sử alert. Dùng log deploy để xác nhận bản đã đưa lên VPS.
- **Changed:** Bổ sung bằng chứng deploy đã lọc và link báo cáo ở `PA5.md`. Tách phần giảm thời gian chờ khỏi việc đạt SLO.
- **Rejected:** Trong bản đầu của báo cáo T08, assistant ghi CPU cao nhất 59%. Khi review, Codex tìm thấy mẫu 70% lúc 07:58:39Z và tính lại 38 mẫu. Bản T09 dùng số đã sửa từ PR #152 và giữ mốc 70 giây là giả thuyết vì lần chạy mới đo CPU tổng, chưa có CPU-time từng bài.
- **By hand:** Phúc chọn sự cố và yêu cầu triển khai T09. Vỹ thực hiện hai lần load test. Codex chạy các lệnh kiểm tra tài liệu và đối chiếu bằng chứng theo yêu cầu của Phúc.
