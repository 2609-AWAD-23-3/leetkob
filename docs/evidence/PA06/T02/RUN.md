# Phiếu diễn tập #77 · Chưa chạy

Tạo một bản cho mỗi lượt. Hoàn thành lượt chính và bàn giao kết quả cho [#76](https://github.com/2609-AWAD-23-3/leetkob/issues/76) trước **22:00 ngày 02/01/2027 giờ Việt Nam** để Vỹ kịp chốt PDF và Form. Không ghi tài khoản, mã mời hay link riêng.

**Đề xuất lịch để nhóm duyệt**

28–30/12 chốt vai và dữ liệu an toàn với Phúc. 31/12–02/01 tập Meet từ đầu và thử đổi máy. 03–04/01 tập lại các mục thiếu nếu cần, gửi Vỹ kết quả cập nhật và đối chiếu 25 dòng với PDF, Form và tỉ lệ. Trước 07/01 kiểm lại lịch Classroom và các thay đổi kể từ lúc nộp. Theo [#182](https://github.com/2609-AWAD-23-3/leetkob/issues/182), giữ pa5 qua 22:00 ngày 30/12. Phối hợp [#71](https://github.com/2609-AWAD-23-3/leetkob/issues/71) trước khi thay đổi hạ tầng.

- Ngày, giờ, người ghi, máy chính và dự phòng ____
- Commit đã push, SHA deployment, SHA trên ba máy và URL CI ____
- Lab mới, ID hai bài, ID trace bài 2 và múi giờ ____
- Chi tiết khác với báo cáo PDF nếu có ____
- [ ] Phúc và Vượng xác nhận an toàn khi chia sẻ toàn màn hình, thử chuyển máy và cửa sổ, quyền Viewer, video dự phòng.
- [ ] Vỹ tập lại độc lập, chọn ca lỗi và kiểm sau reload. Ghi người xác nhận, thời gian và link ____

| Phần              | Mục tiêu        | Thực tế | Điều cần sửa và người nhận |
| ----------------- | --------------- | ------- | -------------------------- |
| Kiểm phiên bản    | 01:00           |         |                            |
| Demo              | 07:00           |         |                            |
| Workflow          | 04:00           |         |                            |
| Vượng / Vỹ / Phúc | 02:00 mỗi người |         |                            |
| Tổng              | 18:00           |         |                            |

### Mốc bấm giờ phần sản phẩm

- [ ] Tạo xong lúc ____ · hạn thực ____ · còn ____ giây. Bài 1 ____ · bài 2 ____ · A1 ____.
- [ ] F4 30 giây ____ · F10 35 giây ____ · F5–F7 40 giây ____. Ghi link theo [thẻ bằng chứng](EVIDENCE.md).
- [ ] H2 đúng pending-reviews lúc ____ · Publish ____ · quyết định khiếu nại ____ · trace bài 2 ____ · chuyển máy trước 08:00 ____.
- [ ] Mỗi người thử một trong năm câu hỏi nối. Ghi câu, đường dẫn đã mở, chỗ cần sửa và thời gian trả lời ____.

## 25 dòng bàn giao

Ghi mức, điểm có thể chứng minh, đường dẫn ở SHA thật và người xử lý phần thiếu. Dấu — nghĩa là chưa kiểm. Sản phẩm Full khi chạy qua backend thật và còn dữ liệu sau tải lại, Partial nhận nửa điểm, None nhận 0. Workflow dùng mức riêng từng dòng ở trang 7–8. Không dùng điểm tối đa làm điểm tự chấm.

| Mã   | Tối đa | Người mở | Điều cần cho thấy                                                          | Mức / điểm | Evidence / việc còn lại |
| ---- | -----: | -------- | -------------------------------------------------------------------------- | ---------- | ----------------------- |
| F1   |      4 | Vượng    | Admin, TA, hai sinh viên, lớp và T1a/T1b                                   | —          | —                       |
| F2   |      4 | Vượng    | Lab mới, test, hard rule và model, mức trừ TA                              | —          | —                       |
| F3   |      7 | Vượng    | Hai bài qua worker, trạng thái tự đổi, Q1                                  | —          | —                       |
| F4   |      8 | Phúc     | Sandbox compile và run, CI M1–M9                                           | —          | —                       |
| F5   |      6 | Vỹ       | D1, bẫy cú pháp và log không gọi model cho C1                              | —          | —                       |
| F6   |      6 | Vỹ       | Model thật cho C2, input sạch, request ID, evidence, G5                    | —          | —                       |
| F7   |      6 | Vỹ       | G1–G4, lý do unsure và ca injection                                        | —          | —                       |
| F8   |      6 | Vượng    | H1–H3, bằng chứng và Publish                                               | —          | —                       |
| F9   |      4 | Vượng    | Điểm, khoản trừ, A1–A3, quyết định và lịch sử                              | —          | —                       |
| F10  |      5 | Vỹ       | CLI ghi predictions, model-off, CI chạy checker → eval, required trên main | —          | —                       |
| F11  |      4 | Phúc     | ID mới, Loki, Tempo, dashboard, SLO và alert                               | —          | —                       |
| W1.1 |      4 | Vỹ       | #178, brief 12:30:33 và giới hạn chưa nêu                                  | —          | —                       |
| W1.2 |      2 | Vỹ       | af456b0 → 76392f6 → b2a4cae                                                | —          | —                       |
| W1.3 |      4 | Vỹ       | Tham chiếu 6/8 → 8/8, lambda 8/12 → 12/12                                  | —          | —                       |
| W1.4 |      4 | Vỹ       | Vượng yêu cầu sửa và kiểm lại ở 765766e                                    | —          | —                       |
| W1.5 |      2 | Vỹ       | AI-LOG 765766e, Changed và Rejected vòng hai                               | —          | —                       |
| W2.1 |      4 | Phúc     | CI hoặc log kiểm thử đúng SHA demo                                         | —          | —                       |
| W2.2 |      4 | Vỹ       | Lỗi AI bị check bắt và commit sửa                                          | —          | —                       |
| W2.3 |      4 | Vỹ       | Diff bảo vệ test và nhãn, reviewer                                         | —          | —                       |
| W3.1 |      2 | Vượng    | Chỉ dẫn riêng cho repo                                                     | —          | —                       |
| W3.2 |      2 | Vượng    | Sự cố và commit sửa chỉ dẫn                                                | —          | —                       |
| W3.3 |      2 | Vượng    | Lần áp dụng sau ngăn lỗi                                                   | —          | —                       |
| W4.1 |      2 | Vỹ       | Changed / Rejected và diff thật                                            | —          | —                       |
| W4.2 |      2 | Vượng    | Ai giữ quyền duyệt, bằng chứng trước thay đổi                              | —          | —                       |
| W4.3 | 2 | Vượng | [PA04-T08](../../PA04/T08/AI-LOG.md#2026-12-28--thu-hồi-api-key-chấm-pa04-174), #174, #186. Giải thích quyết định và thao tác thủ công, không mở Console | — | — |

## Những ca cần tập riêng trước Meet

**Mỗi ca từ chối lưu riêng một cặp trước và sau.** Chụp trạng thái ban đầu, gửi đúng yêu cầu bằng đúng vai, ghi giờ và phản hồi đã lọc, tải lại ngay rồi chụp cùng bản ghi. Đối chiếu trước khi chuyển ca. Nếu trạng thái thay đổi ngoài dự kiến thì dừng và ghi nhận. Không dùng ảnh cuối buổi để kết luận cho tất cả.

| Ca    | Lúc thử                                               | Kỳ vọng                                     | Bằng chứng trước / HTTP / sau |
| ----- | ----------------------------------------------------- | ------------------------------------------- | ----------------------------- |
| T1a   | TA2 gọi `GET /labs/{labId}` với lab của TA1           | 404, không lộ chi tiết lab                  | —                             |
| T1b   | TA2 gọi `GET /labs/{labId}/review-queue` với cùng lab | 404, không lộ hàng đợi                      | —                             |
| A1    | Student Two khiếu nại trước Publish                   | 409 appeal-before-publish, không có appeal  | —                             |
| H3a   | Student One thử Publish                               | 403, chưa công bố                           | —                             |
| H3b   | TA2 thử Publish                                       | 403, chưa công bố                           | —                             |
| H2    | Đã đóng, còn mục bắt buộc                             | 409 pending-reviews, giữ mục và điểm ẩn     | —                             |
| A2    | Sau Publish, Student One khiếu nại bài 2              | 404 submission-not-found, không tạo bản ghi | —                             |
| Trùng | Student Two gửi lại cùng khoản                        | 409 appeal-already-exists, chỉ một bản ghi  | —                             |

- [ ] H1 so số pass đủ điều kiện với mẫu trong queue, tải lại để kiểm mẫu ổn định. Đối chiếu code lấy mẫu và test DB, một ảnh không chứng minh ngẫu nhiên.
- [ ] A3 đối chiếu TA, giờ, lý do và lịch sử sau quyết định. Không reopen. D1 dùng hàm tự viết và kiểm call log. G1–G3 mở test schema, evidence và timeout. G4 lab cap thấp, G5 xem injection, mức trừ và nguồn. [Kết quả PA05 để tham khảo](../../PA05/T15/b3-d93281d/README.md).
- [ ] Phúc và Vượng đối chiếu Q1 trên môi trường được phép, ghi số bài và bộ verdict trước/sau khi worker hoạt động lại. Không can thiệp dịch vụ chấm. M1–M9 đối chiếu bộ kiểm thử CI, môi trường sandbox và kết quả từng quy tắc trong phạm vi được phép. Ghi riêng bằng chứng triển khai, không suy từ CI. [Phần còn mở #114](https://github.com/2609-AWAD-23-3/leetkob/issues/114#issuecomment-7887555480).
- [ ] Đối chiếu các giới hạn của bằng chứng, nhất là W1.1, W2.2, W4.2 và W4.3. Không viết hồi tố. Ghi giới hạn vào mục 4 của báo cáo.
- [ ] Chuyển kết quả sang #76, cập nhật #77, xin Vỹ xác nhận. Không tự tick review. Nếu đổi SHA, ghi dòng nào cần kiểm lại.

**Mẫu ghi từng ca**

Mã ca ____ · SHA ____ · môi trường ____ · giờ ____ · vai ____ · thao tác ____ · kết quả mong đợi ____ · thực tế ____ · ảnh trước ____ · phản hồi đã lọc ____ · ảnh sau ____ · người kiểm ____ · bước tiếp ____
