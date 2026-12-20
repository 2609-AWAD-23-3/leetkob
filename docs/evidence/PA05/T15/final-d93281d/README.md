# T15 — Walkthrough pa5 ngày 20/12/2026

**Kết quả 6/6 bước đạt** trên [QA T15 pa5 508354](https://app.flytest.io.vn/app/labs/5e042b65-4e8c-4c75-bd39-6308c8dba9f4). Lớp QA riêng có hai sinh viên mẫu. Phiên bản [đầu lượt](00-version-start.jpg) và [cuối lượt](06-version-end.jpg) đều là `pa5`, commit `d93281d1400bfeb40a0b22dfabe88bc320c56c60`.

1. **Tạo lab.** TA One tạo [hai test và hai ràng buộc](01-create.jpg). C1 cấm dùng `std::sort` (−2). C2 yêu cầu tính tổng từ đầu vào, tránh in hằng số (−3). [Góc nhìn sinh viên](01-lab.jpg).
2. **Nộp bài.** [Student One](02-student1.jpg) và [Student Two](02-student2.jpg) đều AC. [Hàng đợi TA](02-queue.jpg) có hai vi phạm của Student Two. Khiếu nại trước Publish bị chặn với [409 appeal-before-publish](02-a1.json).
3. **Review và Publish.** [Trước hạn](03-before-deadline.jpg), hệ thống chặn Publish. TA xác nhận [C1 dòng 6](03-review-line6.jpg) và [C2 dòng 7](03-review-line7.jpg). Giữ nguyên tab qua hạn, hàng đợi tự chuyển từ [2/2](03-queue-pre-close.jpg) sang [2/3](03-queue-after.jpg). Khi còn mẫu pass, [UI báo lỗi](03-pending.jpg) và [API trả 409 pending-reviews](03-h2.json). TA [duyệt đủ 3/3](03-complete.jpg) rồi [Publish thành công](03-published.jpg).
4. **Xem điểm.** [Student One được 10/10](04-student1.jpg). [Student Two được 5/10](04-student2.jpg) sau hai khoản trừ.
5. **Xử lý khiếu nại.** Student Two [gửi hai khiếu nại](05-pending.jpg). TA [bác C1](05-reject.jpg) vì có dùng `std::sort`, [chấp nhận C2](05-accepted.jpg) để thử hoàn 3 điểm trên dữ liệu QA. [Sau khi tải lại](06-student2-reload.jpg), Student Two thấy 8/10 và lịch sử quyết định. [Bảng điểm TA](06-marks-reload.jpg) giữ kết quả 10 và 8.
6. **Kiểm tra quyền sở hữu bài.** Student One khiếu nại bài của Student Two nhận [404 submission-not-found](06-a2.json). Student Two gửi trùng nhận [409 appeal-already-exists](06-repeat.json).

## UX mục 2a

- Từ 15:49 đến 15:58 GMT+7, dùng năm phiên Chromium độc lập cho Admin, hai TA và hai sinh viên. [Footer](03-queue-after.jpg) hiển thị cùng phiên bản với API. Admin tìm đúng sinh viên trên trang Quản lý người dùng.
- Lúc 15:56 GMT+7, cả tiêu đề lab và thanh bên đổi từ “còn dưới 1 phút” sang “vừa đóng”. Không cần tải lại hàng đợi.
- Giữ trang Student Two mở, quan sát [điểm 5](04-student2.jpg), [hai khiếu nại chờ xử lý](05-pending.jpg), [C1 bị bác](05-reject.jpg) rồi [C2 được chấp nhận và lịch sử 5 → 8](05-accepted.jpg) trước khi tải lại.

## Kiểm tra bổ sung và giới hạn

- [Admin tìm tài khoản mẫu](00-admin-user.jpg). [TA khác lớp](02-t1.json) đọc hàng đợi nhận 404. Publish bằng [sinh viên](03-h3-student.json) hoặc [TA khác lớp](03-h3-ta2.json) đều nhận 403.
- Trợ lý AI điều khiển Chromium qua Playwright với phiên riêng cho từng vai trò. Các ca kiểm tra từ chối dùng request trực tiếp theo phiên tương ứng. JSON chỉ giữ thời gian UTC, vai trò, phương thức, đường dẫn, mã HTTP và loại lỗi. Ảnh JSON hiển thị lại bản ghi đã lọc.
- Phiên bị gián đoạn sau bước 5. Bước 6 chạy lúc 19:28 giờ Việt Nam, sau đó tải lại để đối chiếu. Clip 02:39 ghép đoạn ghi trình duyệt với ảnh phiên bản, lỗi Publish, điểm, kết quả API và ảnh sau tải lại. Đã cắt thời gian chờ. Clip lưu ngoài Git và không dùng làm video liền mạch T11.
