# T15 — Walkthrough lần 2 trên f36864c

- Thời gian 13/12/2026, 23:45–23:57 GMT+7. Deployment HTTPS giữ commit `f36864c8517d9739aa1219d716315d809a504147` ở đầu và cuối lượt. Commit chứa bản sửa deadline [#160](https://github.com/2609-AWAD-23-3/leetkob/pull/160). `/version` trả `tag: null`.
- [Lab QA T15](https://app.flytest.io.vn/app/labs/9fdd24e1-5624-4af3-ad30-987560d14ec4) nằm trong lớp QA riêng có đúng hai sinh viên mẫu. Lab mở lúc 23:45:50, hạn 23:53 GMT+7. [Phiên bản đầu lượt](00-version-start.jpg) · [Phiên bản cuối lượt UI](00-version-end.jpg).
- Dùng Computer Use cho các thao tác TA và sinh viên. Các tab của in-app browser dùng chung phiên, nên đăng xuất và đăng nhập tuần tự, xác minh tên tài khoản trước khi thao tác. So sánh kết quả realtime của từng sinh viên trên trang đang mở. Lượt này chưa quan sát đồng thời ba phiên độc lập. Với A1 và A2, dùng request theo contract và xác minh vai qua `/auth/me`; chỉ lưu `id`, `role` và phản hồi lỗi.

| Bước | Kết quả | Evidence |
| --- | --- | --- |
| 1 | TA tạo lab tổng hai số với hai test `2 3 → 5`, `4 1 → 5`. C1 hard rule cấm `std::sort` (−2), C2 model kiểm việc in hằng số (−3). | [Đề, tests và ràng buộc](01-lab-statement.jpg) |
| 2 | Student One nộp bài tuân thủ `0a29fef0` lúc 23:47:31. Student Two nộp bài vi phạm `de49469d` lúc 23:47:57. Cả hai nhận AC cho test trên trang có nhãn **Trực tiếp** mà không reload. A1 của Student Two trả `409 appeal-before-publish`. | [Student One](02-student-one-ac.jpg), [Student Two](02-student-two-ac.jpg), [danh sách TA](02-ta-submissions.jpg), [A1](02-a1-response.json) |
| 3 | Publish trước hạn trả `before-deadline`. TA lưu C1 `hard_rule` dòng 6 và C2 `model` dòng 7. Giữ tab queue mở ở 2/2; lúc 23:53:06 quan sát 2/3, có 1 mẫu pass và nút **Xác nhận các pass** đã bật. Publish lúc 2/3 trả `pending-reviews`. Xác nhận pass mẫu rồi Publish thành công lúc 23:53, tiến độ 3/3. | [Trước hạn](03-before-deadline.jpg), [C1](03-verdict-c1.jpg), [C2](03-verdict-c2.jpg), [queue 2/2](03-queue-before-deadline.jpg), [queue 2/3](03-queue-after-deadline.jpg), [pending-reviews](03-pending-reviews.jpg), [đã công bố](03-published.jpg) |
| 4 | Student One thấy 10/10. Student Two thấy 5/10, C1 −2 dòng 6 và C2 −3 dòng 7 kèm giải thích từ model. | [Student One](04-student-one-marks.jpg), [Student Two](04-student-two-marks.jpg) |
| 5 | Student Two gửi hai khiếu nại riêng qua UI. TA từ chối C1 lúc 23:55:13, chấp nhận C2 lúc 23:55:35 để kiểm nhánh đổi điểm trên dữ liệu QA. Student Two thấy 8/10, hai lý do và lịch sử 5 → 8 có người quyết định và thời gian. Hộp xác nhận ghi quyết định không đổi lại được. | [Đang chờ](05-appeals-pending.jpg), [C1 bị từ chối](05-c1-rejected.jpg), [C2 được chấp nhận](05-c2-accepted.jpg), [điểm và lịch sử](05-student-two-final-marks.jpg) |
| 6 | A2 từ phiên Student One cho bài QA của Student Two trả `404 submission-not-found`. | [A2](06-a2-response.json) |

Cả sáu bước đạt trên cùng một bản deployment. Sau hạn, dòng đếm thời gian trên tab TA vẫn hiện “còn dưới 1 phút” trong lúc nhãn đã chuyển sang **Đã đóng** và queue đã cập nhật. Lượt này xác nhận chức năng cập nhật queue. Các ca B3/B4 còn lại, rà UX và lượt nghiệm thu trên tag `pa5` tiếp tục theo dõi ở [#114](https://github.com/2609-AWAD-23-3/leetkob/issues/114).

## Ghi nhận sử dụng AI

- **Tool** — Computer Use và PowerShell cho A1/A2, xác minh SHA và định dạng evidence.
- **Changed** — Tạo lab QA và thực hiện walkthrough trên HTTPS. Thêm ảnh, phản hồi lỗi đã lược thông tin xác thực và biên bản này.
- **Rejected** — Kiểm duyệt chặn việc tạo lab trong lớp dùng chung. Lượt kiểm chuyển sang lớp QA riêng sau khi xác nhận danh sách chỉ có hai tài khoản mẫu. Nút Publish chỉ được tiếp tục sau xác nhận của Vượng cho đúng lab QA.
- **Lỗi đã bắt được** — Lần đầu lưu A1, PowerShell coi phản hồi `application/problem+json` là mảng byte. Bước xác thực mã lỗi phát hiện `type` rỗng dù HTTP là 409. Đọc lại phần thân dưới dạng UTF-8 cho đúng `appeal-before-publish` trước khi Publish.
