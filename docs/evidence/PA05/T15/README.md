# T15 — Walkthrough trên deployment PA05

## Nghiệm thu tag pa5 ngày 20/12/2026

**Đạt 6/6 bước** trên [bản d93281d](final-d93281d/README.md). Review queue tự thêm mẫu pass khi qua hạn. Publish bị chặn khi còn mục chưa duyệt. Sau khi xử lý hai khiếu nại và tải lại, Student One giữ 10 điểm và Student Two tăng từ 5 lên 8 điểm. API từ chối khiếu nại trên bài của sinh viên khác.

## Walkthrough preview 967e3c4

- Deployment: https://app.flytest.io.vn/app/. Giao diện hiện `967e3c4`. Lượt kiểm ngày 13/12/2026, khoảng 21:00–21:12 GMT+7.
- Lab QA: [QA T15 967e3c4 · Cộng hai số · 21:09](https://app.flytest.io.vn/app/labs/875dcafb-947d-4db5-a8f1-7122ecb4bd74). Chỉ thao tác trên lab này. Hạn 21:09. Hai test `2 3 → 5` và `4 1 → 5`.
- Dùng tài khoản mẫu TA, Student One và Student Two; chuyển phiên tuần tự vì các tab in-app dùng chung phiên đăng nhập. Dùng Swagger riêng cho A1/A2, xác minh danh tính A2 qua `/auth/me`. Không chụp header xác thực.

| Bước | Kết quả quan sát | Evidence |
| --- | --- | --- |
| 1 | TA tạo lab có C1 hard rule cấm std::sort (−2) và C2 model kiểm tra việc in kết quả cố định (−3). | Trang lab QA và ảnh review bên dưới. |
| 2 | Student One `d0db1201` và Student Two `ce9f9f14` đều chuyển từ judging sang AC trên trang đang mở, nhãn Trực tiếp. A1 dùng Student Two và bài của chính mình, API trả 409 `appeal-before-publish`. | Quan sát trực tiếp trong phiên Computer Use. [Lượt kiểm độc lập của Vỹ](https://github.com/2609-AWAD-23-3/leetkob/issues/114#issuecomment-7675311461) xác nhận cập nhật trực tiếp và lưu phản hồi A1. |
| 3 | TA xác nhận C1 dòng 6 (hard_rule), C2 dòng 7 (model). Server chặn Publish trước hạn bằng `before-deadline`. Qua hạn, server chặn `pending-reviews` cho một pass mẫu. Tải lại queue, xác nhận pass, rồi Publish thành công ở 3/3. | [C1](03-review-c1.jpg), [C2](03-review-c2.jpg), [xác nhận Publish](03-publish-confirm.jpg), [trước hạn](03-publish-before-deadline.jpg), [pending-reviews](03-publish-pending-reviews.jpg), [đã công bố](03-published.jpg). |
| 4 | Student One thấy 10/10. Student Two thấy 5/10, có hai khoản trừ. | [Student One](04-student-one.jpg), [Student Two](04-student-two.jpg). |
| 5 | Student Two gửi C2 qua UI. TA từ chối C1 kèm lý do và chấp nhận C2. Sau reload, Student Two thấy 8/10, lý do của hai quyết định và lịch sử 5 → 8. | [Đang chờ](05-student-two-pending.jpg), [từ chối C1](05-c1-rejected.jpg), [chấp nhận C2](05-c2-accepted.jpg), [điểm 8/10](05-student-two-eight.jpg), [lịch sử điểm](05-student-two-history.jpg). |
| 6 | A2 với phiên Student One đã xác minh: API từ chối khiếu nại trên bài QA của Student Two bằng 404 `submission-not-found`. | Quan sát trực tiếp. [Phản hồi A2 được lưu trong lượt kiểm độc lập của Vỹ](https://github.com/2609-AWAD-23-3/leetkob/issues/114#issuecomment-7675311461). |
| Bổ sung | TA Two thuộc lớp khác mở URL lab QA, UI hiện `not-found`. | [Màn hình TA lớp khác](07-ta-other-class.jpg). |

## Phát hiện và giới hạn

- Nếu giữ Review queue mở qua hạn, lần thử này vẫn hiện 2/2 và nút xác nhận pass bị vô hiệu. Ảnh `03-publish-pending-reviews.jpg` hiện “còn dưới 1 phút” vì đồng hồ trên màn TA chưa cập nhật, trong khi server đã qua hạn và chặn Publish do thiếu lượt duyệt mẫu pass. Sau reload, UI hiện 2/3 và mở nút xác nhận pass.
- Đã kiểm lại bản sửa [#160](https://github.com/2609-AWAD-23-3/leetkob/pull/160) trên HTTPS, commit `f36864c`. Giữ [tab Review queue của lab QA](https://app.flytest.io.vn/app/labs/3e0f0462-ac15-4ff2-9d0b-651d9a8265b8) qua hạn 22:48 GMT+7. Lúc 22:48:02, queue tự tăng từ 0 lên 1 và nút **Xác nhận các pass** bật mà không tải lại trang.
- Lần chuyển tài khoản Swagger đầu tiên lấy nhầm phản hồi đăng nhập cũ. `/auth/me` xác nhận phiên vẫn là Student Two, vì vậy lượt gửi trên bài của chính tài khoản tạo một khiếu nại C1 hợp lệ (201). Dùng C1 đó để kiểm nhánh từ chối. Chạy lại A2 với phản hồi đăng nhập Student One mới và xác minh phiên thì nhận 404 như dự kiến. Ca gửi khiếu nại qua UI được thực hiện với C2.
- Đã kiểm sinh viên cập nhật kết quả không reload và màn TA hiện Trực tiếp. Bước hai vai chạy đồng thời để xem hàng TA tự thêm dựa trên [evidence smoke test của Phúc](https://github.com/2609-AWAD-23-3/leetkob/issues/74#issuecomment-7673534186).
- [Lượt kiểm độc lập của Vỹ](https://github.com/2609-AWAD-23-3/leetkob/issues/114#issuecomment-7675311461) khớp cả sáu bước, A1, A2 và ca TA lớp khác. Các ca B3/B4 còn lại, checklist UX mục 2a và lượt cuối trên tag `pa5` tiếp tục theo dõi ở [#114](https://github.com/2609-AWAD-23-3/leetkob/issues/114).
