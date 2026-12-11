# Thiết kế giao diện LeeTKOB — PA05-T13

Giao diện dùng bố cục **C**, sidebar nổi thu gọn được và dấu hiệu tròn gradient hổ phách–mòng két. Vỹ duyệt bảng màu **B · Stone v2** với nền đá xám ấm cho sáng và tối. Xanh lá dùng cho AC, pass và accepted. Quyết định TA đã chọn dùng nền đặc và icon. Chuyển động nền dành cho đăng nhập và vùng trống. Bảng và mã dùng phản hồi ngắn. Thiết lập giảm chuyển động tắt các hiệu ứng.

Mực là bản T13.2 đầu với header ngang và bị loại sau khi Vỹ chạy thử. Prototype vòng 2 dựng A · Lam (inset, lấy nhịp từ Linear/Raycast), B · Graphite (đơn sắc gợi Vercel/Resend), C · Ấm (sidebar nổi, quầng màu từ moodboard Arc/Clerk). Mẫu bảng gọn và badge có tint tham khảo Supabase. Vòng 3 chọn C, hạ độ bão hoà của nền sáng, tăng phân tầng, tách xanh AC khỏi mòng két và chuyển mặc định sang IBM Plex Mono.

Qua ba vòng, prototype sửa ô tìm kiếm xuống dòng, cột ràng buộc bị cắt, animation đứng giữa hai trạng thái khi chụp, palette thiếu wrapper Cmdk, và vi phạm CSP từ font nội tuyến và stylesheet sinh lúc chạy. Ảnh có kích thước chuẩn 1366×768. Kiểm trực tiếp trình duyệt để thấy chuyển động thực tế.

## Quyết định đã chốt

1. Tầng UI dùng React, Tailwind v4 và primitive shadcn/Radix theo ADR 0003 đang review.
2. **Nút Khiếu nại trước Publish (A1).** Giữ nút ở luồng T04 để người chấm thực hiện A1. Hộp thoại chỉ liệt kê ràng buộc của lab (FAQ-08). API trả `409 appeal-before-publish`.
3. **Bài được tính.** Client suy ra lần nộp hợp lệ gần nhất, dùng nhãn “Đang được tính” trước hạn và “Được tính” sau hạn. Sau Publish dùng `mark.submissionId`.
4. Màu nhấn mòng két thống nhất theo Stone v2. Sidebar và breadcrumb phân biệt lớp theo tên từ API, dùng mã lớp khi chưa có tên.
5. Plus Jakarta Sans mặc định sau audit F04, với thân 400, nhãn 500, tiêu đề 600 và khoảng cách chữ tiêu đề −0,015 em. Aa xoay Plus Jakarta Sans → Source Serif 4 (tiêu đề Fraunces) → IBM Plex Mono và lưu lựa chọn. Mã, định danh, mốc giờ và số dùng `tabular-nums` luôn dùng IBM Plex Mono. Font tự host qua Fontsource với OFL-1.1, gồm subset tiếng Việt.
6. Radix Toast với CSS tĩnh đáp ứng CSP `default-src 'self'`. Probe bản Mực ghi nhận Sonner chèn stylesheet lúc nạp.
7. TA cập nhật sau thao tác hoặc khi quay lại tab. Stream của contract dành cho sinh viên.

## Contract còn thiếu hoặc mâu thuẫn

Đối chiếu với `docs/contract/*.md` trên `develop` (`745610d`) và contract PA05 trên nhánh `docs/pa05-t01-contracts`. Chỗ nào màn hình cần mà contract không có thì tài liệu thiết kế ghi `[CHƯA CÓ TRONG CONTRACT]`.

| #   | Thiếu hoặc mâu thuẫn                                                                              | Màn hình bị ảnh hưởng                   | Cách thiết kế xử lý tạm                                                                   |
| --- | ------------------------------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1   | `SubmissionSummary` không có cờ bài được tính                                                     | Trang lab, bài nộp (FAQ-02)             | Suy ra ở client, xem quyết định 3                                                         |
| 2   | Tên field kết quả từng test trong `JudgeResult` chưa ghi rõ                                       | Chi tiết bài nộp                        | Thiết kế chỉ dùng mã test và verdict (không hiện input, output); T13.2 đối chiếu với code |
| 3   | `ReviewItem`, `Appeal`, danh sách bài nộp chỉ có `studentId`; `Appeal` không có chữ của ràng buộc | Review queue, khiếu nại, bài nộp của TA | Ghép `displayName` từ `GET /labs/{labId}/marks`, chữ ràng buộc từ lab                     |
| 4   | Danh sách lab không có số mục chờ review hay khiếu nại chờ                                        | Lớp học của TA                          | Chỉ hiện số đếm trong trang lab                                                           |
| 5   | Danh sách lab của sinh viên không có cờ đã công bố                                                | Lớp học của sinh viên                   | Hiện trạng thái mở/đóng; điểm xem trong trang lab                                         |
| 6   | Không có endpoint liệt kê TA của một lớp (chỉ `taCount`)                                          | Admin: gỡ TA                            | Thiết kế ghi `[CHƯA CÓ TRONG CONTRACT]`                                                   |
| 7   | Ý "thêm sinh viên" trong Ctrl K của TA mâu thuẫn với contract chỉ cho vào lớp bằng mã mời         | Ctrl K                                  | Không có lệnh này; có "Sao chép mã mời"                                                   |
| 8   | Nộp bài sau hạn và trùng `Idempotency-Key` cùng trả `409 conflict`                                | Nộp bài                                 | Chọn câu theo ngữ cảnh (đã qua hạn hay chưa)                                              |
| 9   | `ReviewItem` không có `submittedAt`                                                               | Chi tiết mục review                     | Hiện submission ID, không hiện giờ nộp                                                    |
| 10  | `GET /auth/me` không có tên lớp trong memberships                                                 | Sidebar, Ctrl K                         | Lấy tên từ `GET /classes`                                                                 |
| 11  | Publish trả `403` cho TA lớp khác, review queue trả `404` (đã biết, chấp nhận 23/11)              | Trang lỗi                               | Cả hai hiện trang lỗi, không lộ dữ liệu                                                   |

## Nguồn và kiểm lại

- shadcn/ui (MIT), Radix UI (MIT), cmdk (MIT) cho primitive, palette và overlay. Lucide dùng ISC. Particles và Shine Border từ Magic UI (MIT), Motion (MIT) cho chuyển cảnh vào trang đăng nhập.
- Fontsource cung cấp IBM Plex Mono, Plus Jakarta Sans, Source Serif 4 và Fraunces. Giấy phép OFL-1.1 nằm trong `web/public/licenses/`.
- [Token Stone v2](../../../web/src/theme/tokens.css) là nguồn màu của web. `node docs/design/pa05-t13/contrast-check.mjs` kiểm cả hai theme và chạy trong job `quality-gate`. Ngưỡng chữ là 4.5:1, viền ô nhập, vòng focus và viền badge màu kề card là 3:1. Viền bậc 7 của card và badge trung tính dùng ngưỡng trang trí 1.6:1.
- [Component](components.md) · [UX copy](ux-copy.md) · [34 ảnh tham chiếu](screens/README.md) · [Ảnh web chạy với fixture](../../evidence/PA05/T13/screens/README.md)
