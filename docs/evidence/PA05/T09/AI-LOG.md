# AI-LOG — PA05 T09

## 2026-12-13 — Viết post-mortem cho đợt chấm 80 bài

- **Tool:** Codex.
- **Asked for:** Viết post-mortem #73 từ lần load test làm hàng đợi chấm vượt SLO.
- **Kept:** Giữ thời gian và kết quả từ output chạy tải, log worker và ảnh lịch sử alert. Dùng log deploy để xác nhận bản đã đưa lên VPS.
- **Changed:** Bổ sung bằng chứng deploy đã lọc và link báo cáo ở `PA5.md`. Tách phần giảm thời gian chờ khỏi việc đạt SLO.
- **Rejected:** Trong bản đầu của báo cáo T08, assistant ghi CPU cao nhất 59%. Khi review, Codex tìm thấy mẫu 70% lúc 07:58:39Z và tính lại 38 mẫu. Bản T09 dùng số đã sửa từ PR #152 và giữ mốc 70 giây là giả thuyết vì lần chạy mới đo CPU tổng, chưa có CPU-time từng bài.
- **By hand:** Phúc chọn sự cố và yêu cầu triển khai T09. Vỹ thực hiện hai lần load test. Codex chạy các lệnh kiểm tra tài liệu và đối chiếu bằng chứng theo yêu cầu của Phúc.

## 2026-12-13 — Phúc rà soát lại PR #154

- **Tool:** OpenAI Codex.
- **Asked for:** Phúc nhờ đọc lại PR #154 và mô tả kết quả T09 sau khi sửa theo góp ý.
- **Kept:** Mốc 13:53 dẫn ảnh queue depth và ghi nhận Pending. Follow-up staging có người phụ trách, cách đo và trạng thái chưa chạy. Commit `d44582f` có CI xanh 4/4 và còn chờ Vượng duyệt lại.
- **Changed:** Căn bảng Markdown và ghi rõ 70 giây chỉ là ước tính dựa trên giả thuyết về CPU-time. Kiểm tra Prettier trực tiếp trên file post-mortem sau khi sửa.
- **Rejected:** Chỉ nhìn CI xanh để kết luận Markdown đã đúng format. Cấu hình mặc định bỏ qua `docs/`, còn check trực tiếp bắt được hai dòng bảng lệch ở bản trước.
- **By hand:** Phúc yêu cầu kiểm tra lại và báo cáo. Codex đối chiếu nội dung, bằng chứng, CI và trạng thái review.

## 2026-12-13 — Sửa timeline và cách ghi thời gian drain

- **Tool:** OpenAI Codex.
- **Asked for:** Phúc nhờ cập nhật hai góp ý mới của Vượng trên PR #154.
- **Kept:** Kết quả đo 255,3 và 161,4 giây, giảm 36,8%.
- **Changed:** Đối chiếu Grafana History để bổ sung lúc hai alert về Normal. Đọc lại `load/lib.mjs` rồi ghi rõ thời gian drain được đo ở client.
- **Rejected:** Cách ghi cũ gộp lúc worker xử lý xong backlog với lúc client thấy đủ kết quả. Mốc log worker và số đo của script được ghi riêng.
- **By hand:** Phúc yêu cầu cập nhật PR. Codex kiểm bằng chứng, sửa báo cáo và chạy kiểm tra.

## 2026-12-13 — Đính kèm bằng chứng alert về Normal

- **Tool:** OpenAI Codex.
- **Asked for:** Phúc nhờ rà soát PR #154 và xử lý góp ý mới của Vượng.
- **Kept:** Mốc 14:06 GMT+7 và cách đo thời gian drain trong báo cáo.
- **Changed:** Mở chi tiết sự kiện trong Grafana History, trích đúng lúc `SubmissionResultSLOBurn` chuyển từ Alerting sang Normal rồi dẫn bản trích từ timeline.
- **Rejected:** Chỉ dẫn link Grafana trong dòng 14:06 vì reviewer cần đăng nhập để mở.
- **By hand:** Phúc yêu cầu cập nhật và đăng kết quả review. Codex đối chiếu sự kiện, chuẩn hóa giờ UTC và kiểm tra đường dẫn bằng chứng.
