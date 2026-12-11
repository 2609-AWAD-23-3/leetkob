# Component bộ C với Stone v2

`web/src/ui/` chứa primitive theo shadcn/Radix và nền particles, viền shine theo Magic UI. `web/src/components/` giữ ngữ nghĩa hiển thị. Các trang và tải dữ liệu ở `web/src/features/` và `web/src/api/`. `web/src/app/route-config.tsx` khai báo route và menu theo role. Xem [kiến trúc](../../../web/README.md#kiến-trúc).

| Component                            | Dữ liệu và hành vi                                                                                                                                                    |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PageHeader`, `Panel`, `PageColumns` | Một hành động chính ở phải tiêu đề. Meta nằm dưới tiêu đề. Thanh trên của shell giữ breadcrumb riêng.                                                                 |
| `StatusBadge`                        | Giữ `queued`, `judging`, `judged`, `failed` kèm nghĩa tiếng Việt. Ở hàng có verdict, `SubmissionResultBadge` vẫn ưu tiên verdict. |
| `PhaseBadge`, `DeadlineHint`         | Lab mở dùng mòng két. Còn tối đa 24 giờ dùng hổ phách. Lab đóng dùng xám. Hạn nộp giữ mốc tuyệt đối và có dòng tương đối cập nhật mỗi phút. |
| `SidebarClassTree`                   | Nhóm lab theo pha, xếp lab đang mở theo hạn, gập lab đã đóng và dùng tooltip cho tên đầy đủ. Hiện hai chữ đại diện lớp khi sidebar thu gọn. |
| `Table`                             | Hỗ trợ nhóm hàng có nhãn với `tbody` và `scope="rowgroup"`. Bảng lab dùng `colgroup` chung để cột trạng thái và hạn nộp thẳng hàng giữa các lớp. |
| `VerdictBadge`                       | AC, WA, TLE, MLE, RE, CE; nhận danh sách chip `{ id, verdict }` cho các test đã được phép thấy.                                                                       |
| `ConstraintBadge`, `AppealBadge`     | pass/violation/unsure và chờ/chấp nhận/từ chối; viền đứt cho chưa chắc và chờ.                                                                                        |
| `DecisionBadge`, `DecisionCard`      | “Chưa quyết định” có icon hỏi và viền đứt. Lựa chọn pass/violation dùng radio, icon và nền đặc khi đã chọn. Trang review kiểm điều kiện bằng chứng trước khi gọi API. |
| `SubmissionResultBadge`              | Hiện một verdict cho bài đã chấm có kết quả. Nếu chưa có verdict thì hiện trạng thái chấm.                                                                            |
| `CodeView`                           | Mã thuần, dòng dài giữ khoảng trắng và cuộn ngang trong vùng mã. Khi mở từ “Xem bằng chứng”, tự cuộn tới dòng evidence đầu tiên. Số dòng dùng button với `aria-pressed` ở chế độ chọn và giữ vạch evidence. Ligature tắt. |
| `IdChip`, `Timestamp`                | Hiện ID rút gọn, sao chép ID đầy đủ. `IdChip.label` đặt tên loại ID cho thao tác sao chép. Khi hiện hạn hoặc giờ công bố, `precision="minute"` ẩn giây. Thời điểm nộp giữ giây và GMT+7. |
| `DeductionBadge`                     | Hiện mức trừ với dấu `−`, định dạng số tiếng Việt và token `--deduction`.                                                                                              |
| `LiveStatus`                         | Trực tiếp, kết nối lại và mất kết nối. T04 truyền trạng thái thật từ stream.                                                                                          |
| `ProblemAlert`                       | Câu tiếng Việt theo slug, tiêu đề API làm fallback. Hỗ trợ cảnh báo, thông tin và lỗi tại chỗ.                                                                        |
| `ConfirmDialog`, `ToastProvider`     | Radix AlertDialog giữ focus, Esc đóng khi đang chờ xác nhận. Lỗi khi lưu hiển thị trong hộp. Toast thông báo thành công.                                              |
| `Modal`, `ModalMeta`               | Tiêu đề và nút đóng ở trên, phần thân cuộn riêng. Chi tiết bài nộp ghim verdict trên phần thân và đặt nút Đóng dưới vùng cuộn. Radix trả focus về nút mở. |
| `EmptyState`, `Loading`              | Dữ liệu đã xác nhận rỗng dùng EmptyState. Khi chưa có kết quả, Loading giữ chỗ và hiện chỉ báo sau 180 ms.                                                            |
| `Button`, `UnavailableAction`        | Đang xử lý giữ màu của biến thể và dùng spinner. Hành động chưa khả dụng dùng nền trung tính và có mô tả đọc được khi focus.                                          |
| `SubmissionRow`                      | ID, giờ nộp, kết quả chấm và chip test. Feature truyền trạng thái bài được tính và badge chọn nhãn. |
| `ScoreReceipt`                       | Điểm gốc 10, khoản trừ, lý do, dòng evidence, hành động do feature cung cấp và tổng. Dùng `--deduction` riêng.                                                        |

Gallery dev `/app/_ui` có ví dụ component. Xem [chữ trên giao diện](ux-copy.md) và [ảnh tham chiếu](screens/README.md).
