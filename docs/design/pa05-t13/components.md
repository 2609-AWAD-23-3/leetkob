# Component bộ C với Stone v2

`web/src/ui/` chứa primitive theo shadcn/Radix và nền particles, viền shine theo Magic UI. `web/src/components/` giữ ngữ nghĩa hiển thị. Các trang và tải dữ liệu ở `web/src/features/` và `web/src/api/`. `web/src/app/route-config.tsx` khai báo route và menu theo role. Xem [kiến trúc](../../../web/README.md#kiến-trúc).

| Component                            | Dữ liệu và hành vi                                                                                                                                                    |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PageHeader`, `Panel`, `PageColumns` | Một hành động chính ở phải tiêu đề. Meta nằm dưới tiêu đề. Thanh trên của shell giữ breadcrumb riêng.                                                                 |
| `StatusBadge`                        | `queued`, `judging`, `judged`, `failed`. Trạng thái luôn có chữ.                                                                                                      |
| `VerdictBadge`                       | AC, WA, TLE, MLE, RE, CE; nhận danh sách chip `{ id, verdict }` cho các test đã được phép thấy.                                                                       |
| `ConstraintBadge`, `AppealBadge`     | pass/violation/unsure và chờ/chấp nhận/từ chối; viền đứt cho chưa chắc và chờ.                                                                                        |
| `DecisionBadge`, `DecisionCard`      | “Chưa quyết định” có icon hỏi và viền đứt. Lựa chọn pass/violation dùng radio, icon và nền đặc khi đã chọn. Trang review kiểm điều kiện bằng chứng trước khi gọi API. |
| `SubmissionResultBadge`              | Hiện một verdict cho bài đã chấm có kết quả. Nếu chưa có verdict thì hiện trạng thái chấm.                                                                            |
| `CodeView`                           | Mã thuần, số dòng bằng button với `aria-pressed` ở chế độ chọn. Khi TA chọn dòng evidence, dòng dùng nền đã chọn và giữ vạch evidence. Ligature tắt.                 |
| `IdChip`, `Timestamp`                | Hiện ID rút gọn, sao chép ID đầy đủ. `IdChip.label` đặt tên loại ID cho thao tác sao chép. Mốc giờ dùng dạng 14/12/2026 21:42:08 GMT+7.                                 |
| `DeductionBadge`                     | Hiện mức trừ với dấu `−`, định dạng số tiếng Việt và token `--deduction`.                                                                                              |
| `LiveStatus`                         | Trực tiếp, kết nối lại và mất kết nối. T04 truyền trạng thái thật từ stream.                                                                                          |
| `ProblemAlert`                       | Câu tiếng Việt theo slug, tiêu đề API làm fallback. Hỗ trợ cảnh báo, thông tin và lỗi tại chỗ.                                                                        |
| `ConfirmDialog`, `ToastProvider`     | Radix AlertDialog giữ focus, Esc đóng khi đang chờ xác nhận. Lỗi khi lưu hiển thị trong hộp. Toast thông báo thành công.                                              |
| `EmptyState`, `Loading`              | Dữ liệu đã xác nhận rỗng dùng EmptyState. Khi chưa có kết quả, Loading giữ chỗ và hiện chỉ báo sau 180 ms.                                                            |
| `Button`, `UnavailableAction`        | Đang xử lý giữ màu của biến thể và dùng spinner. Hành động chưa khả dụng dùng nền trung tính và có mô tả đọc được khi focus.                                          |
| `SubmissionRow`                      | ID, giờ nộp, kết quả chấm và chip test. Feature truyền nhãn bài đang được tính hoặc được tính.                                                                        |
| `ScoreReceipt`                       | Điểm gốc 10, khoản trừ, lý do, dòng evidence, hành động do feature cung cấp và tổng. Dùng `--deduction` riêng.                                                        |

Gallery dev `/app/_ui` có ví dụ component. Xem [chữ trên giao diện](ux-copy.md) và [ảnh tham chiếu](screens/README.md).
