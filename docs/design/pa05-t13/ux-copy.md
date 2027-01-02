# Chữ trên giao diện LeeTKOB (PA05-T13.1)

Bảng này giữ mọi câu chữ cố định của giao diện. T13.2 đặt các câu này trong một file `web/src/copy/` duy nhất, không viết tay ở từng màn hình. Hình minh hoạ: [canvas](README.md#canvas).

## 1. Nguyên tắc

- Ít chữ. Mỗi thông báo lỗi là **một câu tiếng Việt** và slug `type` của server trong ngoặc, ví dụ "Chưa công bố điểm, chưa thể khiếu nại (`appeal-before-publish`)". Câu thứ hai chỉ thêm khi nó nói người dùng làm gì tiếp.
- Lỗi hiện ở ProblemAlert ngay trên nội dung, đứng yên tới khi người dùng đóng hoặc thao tác lại. Không báo lỗi chỉ bằng toast. Toast chỉ báo thành công.
- Giữ nguyên, không dịch: `AC`, `WA`, `TLE`, `MLE`, `RE`, `CE`, `pass`, `violation`, `unsure`, `Publish`, `queued`, `judging`, `judged`, `failed`, `hard_rule`, `model`, `TA`, `student`, `admin`.
- Không hiện `detail` của server nguyên văn nếu nó là tiếng Anh. Dùng câu trong bảng mục 2 theo slug; slug lạ hiện "Có lỗi không mong đợi" kèm slug và HTTP status.
- Văn bản do người dùng hoặc mô hình viết (lời giải thích, lý do, `reason`, đề bài, tên lớp) hiện dạng chữ thuần, không render HTML hay Markdown.
- Trước Publish, không câu nào trên trang sinh viên nhắc tới khoản trừ, `unsure`, mẫu 10% hay kết quả soát ràng buộc (FAQ-08).

## 2. Slug lỗi

Các slug lấy từ `docs/contract/*.md` trên `develop` và các contract PA05 trên nhánh `docs/pa05-t01-contracts` (`classes.md`, `marks-appeals.md`, `realtime-and-version.md`).

| Slug | HTTP | Câu hiện trên trang | Gợi ý thêm (nếu có) | Nơi gặp |
| --- | --- | --- | --- | --- |
| `unauthenticated` | 401 | Sai tên đăng nhập hoặc mật khẩu | — | Đăng nhập |
| `unauthenticated` | 401 | Phiên đăng nhập đã hết | Đăng nhập lại để tiếp tục. | Mọi trang sau đăng nhập; chuyển về trang đăng nhập, giữ URL để quay lại |
| `forbidden` | 403 | Không có quyền xem trang này | Trang này dành cho vai trò khác. | Trang 403; Publish của TA lớp khác |
| `not-found` | 404 | Không tìm thấy | Trang không tồn tại, hoặc thuộc lớp bạn không tham gia. | Trang 404; lab, bài nộp, mục review của lớp khác |
| `validation` | 400 | Dữ liệu chưa hợp lệ | Lỗi từng field hiện ngay dưới field đó, theo `errors[].pointer` hoặc `parameter`. | Mọi form |
| `invalid-json` | 400 | Yêu cầu bị lỗi định dạng | Tải lại trang rồi thử lại. | Lỗi của client; không xảy ra khi dùng giao diện bình thường |
| `conflict` | 409 | Lab đã đóng nhận bài | Hạn nộp: `<giờ>`. | Nộp bài sau hạn |
| `conflict` | 409 | Tên đăng nhập đã có người dùng | — | Đăng ký, admin tạo tài khoản |
| `conflict` | 409 | Lab đã công bố, quyết định review đã khoá | — | Quyết định review, xác nhận các `pass` sau Publish |
| `rate-limited` | 429 | Thử quá nhiều lần, đợi một lát | Thử lại sau `<Retry-After>` giây. | Đăng nhập, vào lớp |
| `payload-too-large` | 413 | Tệp quá lớn, tối đa 64 KB | — | Nộp bài, tạo lab |
| `unsupported-media-type` | 415 | Định dạng yêu cầu không được hỗ trợ | — | Lỗi của client |
| `internal` | 500, 503 | Máy chủ đang gặp lỗi | Thử lại sau ít phút. Dữ liệu đã nhập vẫn còn trên trang. | Mọi trang |
| `invite-code-invalid` | 404 | Mã mời không đúng hoặc đã được đổi | Hỏi TA mã mới. | Vào lớp |
| `not-a-ta` | 409 | Tài khoản này không phải TA | — | Admin gán TA |
| `appeal-before-publish` | 409 | Chưa công bố điểm, chưa thể khiếu nại | — | Khiếu nại trước Publish (A1) |
| `submission-not-found` | 404 | Không tìm thấy bài nộp này | — | Khiếu nại, xem điểm (A2) |
| `appeal-already-exists` | 409 | Khoản trừ này đã được khiếu nại | Mở khiếu nại đã gửi. | Gửi khiếu nại lần hai |
| `appeal-window-closed` | 409 | Đã hết hạn khiếu nại | Hạn khiếu nại: `<appealDeadline>`. | Gửi khiếu nại sau 7 ngày |
| `deduction-not-found` | 404 | Bài này không có khoản trừ đó | — | Khiếu nại |
| `submission-not-counted` | 409 | Bài này không phải bài được tính | Chỉ khiếu nại hoặc chỉnh điểm bài được tính. | Khiếu nại, chỉnh điểm |
| `appeal-already-decided` | 409 | Khiếu nại này đã được quyết định trước đó | Tải lại để xem quyết định hiện tại. | TA quyết định khiếu nại (hai TA cùng lúc) |
| `lab-not-published` | 409 | Lab chưa công bố, chưa thể chỉnh điểm | — | Chỉnh điểm |
| `before-deadline` | 409 | Chưa tới hạn nộp, chưa thể Publish | Hạn nộp: `<deadline>`. | Publish |
| `pending-reviews` | 409 | Còn `<pendingCount>` mục chưa review, chưa thể Publish | Mở tab Review queue. Bài chấm lỗi thì bấm "Chấm lại". Mục "Chưa quyết định" thì chọn `pass` hoặc `violation`. Xong hết rồi Publish lại. | Publish |
| slug khác | bất kỳ | Có lỗi không mong đợi | Hiện slug và HTTP status. | — |
| mất mạng | — | Không kết nối được máy chủ | Kiểm tra mạng rồi bấm Thử lại. | Mọi trang |

`conflict` có ba câu theo ngữ cảnh vì contract dùng một slug cho nhiều trường hợp (xem [README, contract còn thiếu](README.md#contract-còn-thiếu-hoặc-mâu-thuẫn)).

## 3. Lỗi theo field

| Field | Câu |
| --- | --- |
| Bắt buộc, đang trống | Nhập `<tên field>`. |
| Lời giải thích khiếu nại, lý do quyết định, lý do chỉnh điểm | Viết ít nhất một câu. |
| Dài quá | Tối đa `<n>` ký tự. |
| Mức trừ | Lớn hơn 0 và tối đa 10. |
| Điểm mới | Từ 0 đến 10, tối đa hai chữ số thập phân. |
| Tên đăng nhập | 3–32 ký tự a-z, 0-9, dấu chấm, gạch dưới, gạch ngang. |
| Mật khẩu | 15–128 ký tự. |
| CPU, bộ nhớ | Trong khoảng `<min>`–`<max>`. |
| Hạn nộp | Hạn nộp phải sau giờ mở nhận bài. |
| Quyết định `violation` chưa có dòng | Chọn ít nhất một dòng làm bằng chứng. |

## 4. Nút

Mỗi trang có đúng một nút chính, ở góc phải của page header.

| Trang | Nút chính | Nút phụ |
| --- | --- | --- |
| Đăng nhập | Đăng nhập | — |
| Lớp học (sinh viên) | Vào lớp | — |
| Trang lab (sinh viên) | Nộp bài | Khiếu nại (trong panel Điểm) |
| Nộp bài | Nộp bài | Huỷ |
| Gửi khiếu nại (dialog) | Gửi khiếu nại | Huỷ |
| Vào lớp | Vào lớp | — |
| Lớp học (TA) | Tạo lab | Sao chép, Đổi mã mời |
| Review queue (trước Publish) | Publish | Xác nhận các pass |
| Lab đã công bố (TA) | Khiếu nại | — |
| Chi tiết mục review | Lưu quyết định | Mục trước, Mục sau |
| Danh sách khiếu nại | Mở khiếu nại cũ nhất | — |
| Quyết định khiếu nại | Lưu quyết định | — |
| Tạo lab | Tạo lab | Huỷ, Thêm test, Thêm ràng buộc, Xoá |
| Lớp học (admin) | Tạo lớp | — |
| Lớp (admin) | Gán TA | Gỡ khỏi lớp, Sao chép, Đổi mã mời |
| Tài khoản TA | Tạo tài khoản TA | — |
| Trang 403, 404 | Về trang đầu | — |
| Sidebar | — | Đăng xuất, Aa, nút sáng/tối, nút “Tìm kiếm” (Ctrl K) |

Nút trong hộp xác nhận nói đúng việc sẽ làm, không dùng "OK" hay "Đồng ý":

| Hộp xác nhận | Tiêu đề | Nút xác nhận |
| --- | --- | --- |
| Publish | Publish điểm lab `<tên lab>`? | Publish |
| Quyết định khiếu nại | Chấp nhận khiếu nại `<C>` của `<tên>`? / Từ chối khiếu nại `<C>` của `<tên>`? | Chấp nhận khiếu nại / Từ chối khiếu nại |
| Chỉnh điểm | Chỉnh điểm `<tên>` | Lưu điểm `<cũ>` → `<mới>` |
| Đổi mã mời | Đổi mã mời của `<lớp>`? | Đổi mã |
| Gỡ TA | Gỡ `<tên>` khỏi `<lớp>`? | Gỡ khỏi lớp |

Nút đang chạy đổi chữ sang dạng tiếp diễn và khoá lại: "Đang nộp…", "Đang Publish…", "Đang lưu…".

## 5. Tiêu đề trang và đường dẫn

| Trang | Tiêu đề (`<h1>`) | Đường dẫn mono | `<title>` của tab |
| --- | --- | --- | --- |
| Đăng nhập | Đăng nhập | — | Đăng nhập · LeeTKOB |
| Lớp học | Lớp học | `~` | Lớp học · LeeTKOB |
| Lớp (TA, admin) | `<tên lớp>` | `~/<lớp>` | `<tên lớp>` · LeeTKOB |
| Lab | `<tên lab>` | `~/<lớp>/<lab>` | `<tên lab>` · LeeTKOB |
| Nộp bài | Nộp bài | `~/<lớp>/<lab>/nop-bai` | Nộp bài · `<tên lab>` |
| Bài nộp | Bài nộp `<8 ký tự đầu của ID>` | `~/<lớp>/<lab>/<8 ký tự>` | Bài nộp · `<tên lab>` |
| Mục review | `<tên sinh viên>` · `<C>` | `~/<lớp>/<lab>/review` | Review · `<tên lab>` |
| Khiếu nại | `<tên sinh viên>` · `<C>` | `~/<lớp>/<lab>/khieu-nai` | Khiếu nại · `<tên lab>` |
| Tạo lab | Tạo lab | `~/<lớp>/tao-lab` | Tạo lab · LeeTKOB |
| Vào lớp | Vào lớp | `~/vao-lop` | Vào lớp · LeeTKOB |
| Tài khoản TA | Tài khoản TA | `~/tai-khoan-ta` | Tài khoản TA · LeeTKOB |
| 403 / 404 | Không có quyền xem trang này / Không tìm thấy | — | Lỗi · LeeTKOB |

Đường dẫn dùng slug viết thường, không dấu, nối bằng gạch ngang, sinh từ tên lớp và tên lab (`Lớp 1` → `lop-1`, `Đếm từ` → `dem-tu`). Đây chỉ là chữ hiển thị; URL thật của SPA vẫn dùng ID.

## 6. Trạng thái và nhãn

| Ngữ cảnh | Chữ |
| --- | --- |
| Lab | Sắp mở, Đang mở (mòng két), Sắp hết hạn (hổ phách, còn tối đa 24 giờ), Đã đóng (xám) |
| Điểm | Chưa công bố, Đã công bố |
| Bài được tính | Đang được tính (trước Publish), Được tính (sau Publish) |
| Chấm bài | queued · chờ chấm, judging · đang chấm, judged · đã chấm, failed · lỗi chấm |
| Tài khoản sinh viên | Sinh viên, tooltip giữ mã `student` |
| Khiếu nại | Chờ quyết định, Đã chấp nhận, Đã từ chối |
| Mục review chưa có quyết định của TA | Chưa quyết định |
| Real-time | Trực tiếp, Đang kết nối lại (`<n>` s), Mất kết nối · Thử lại |
| Footer | Phiên bản `<shortCommit>` `<tag>`; khi lỗi: version unknown |
| Trống | Chưa có bài nộp · Chưa có mục cần review · Chưa có khiếu nại · Chưa có lớp nào |
| Đang tải | Skeleton theo hình nội dung; không có chữ "Đang tải" trừ khi quá 1 s |

## 7. Giờ

- Mọi giờ hiện theo `Asia/Ho_Chi_Minh` kèm `GMT+7` nhỏ và nhạt. Hạn nộp, giờ công bố và hạn khiếu nại dùng `dd/MM/yyyy HH:mm`. Giờ nộp bài vẫn hiện đến giây, ví dụ `14/12/2026 21:42:08 GMT+7`. Dùng `Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', ... })`.
- Giờ là chữ mono, số `tabular-nums`. Phần `<time datetime="...">` giữ chuỗi ISO UTC của server.
- Ô nhập giờ (`datetime-local`) có gợi ý "Giờ Việt Nam (GMT+7)" và đổi sang UTC trước khi gửi.
- Hạn nộp có dòng tương đối dưới mốc tuyệt đối, ví dụ “còn 2 giờ” hoặc “đóng 3 ngày trước”, cập nhật mỗi phút. Bài nộp, Publish, khiếu nại và chỉnh điểm giữ mốc tuyệt đối để đối chiếu.

## 8. Câu thông tin cố định

| Chỗ | Câu |
| --- | --- |
| Trang nộp bài (FAQ-06), ba ý | Bài nộp được soát ràng buộc trước khi công bố điểm. 1. Mã nguồn được soát bằng luật cứng và mô hình AI. 2. Dữ liệu gửi tới mô hình đã bỏ comment và thông tin định danh của bạn. 3. Mô hình không quyết điểm; TA duyệt trước khi công bố. |
| Panel bài nộp của sinh viên (FAQ-02) | Bài nộp cuối cùng trước hạn được tính. |
| Panel điểm trước Publish | Điểm hiện ở đây sau khi TA công bố. |
| Review queue | Queue gồm mọi `violation`, mọi `unsure` và mẫu ngẫu nhiên 10% `pass` do server chọn. |
| Queue chưa lấy mẫu | Mẫu 10% `pass` được chọn sau hạn nộp, khi mọi bài được tính đã chấm xong. |
| Hộp Publish | `<n>` sinh viên `<lớp>` sẽ thấy điểm và khoản trừ ngay. Sau Publish không đổi được quyết định review. Sửa sai thì chỉnh điểm từng bài kèm lý do. |
| Đổi mã mời | Mã `<mã>` hết hiệu lực ngay. Sinh viên đã vào lớp không bị ảnh hưởng. |
| Đăng nhập | Mỗi tài khoản một cửa sổ trình duyệt. |
