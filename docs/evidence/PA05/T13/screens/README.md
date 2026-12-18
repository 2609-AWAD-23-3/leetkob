# Ảnh kiểm PA05-T13.2 — web bộ C

44 ảnh chụp lại sau feedback bằng Chrome headless ở 1366×768, sáng và tối, IBM Plex Mono 500, bằng bản build từ worktree `feat/pa05-t13-base-ui` trên base `745610d`. SPA tải dữ liệu qua Vite preview riêng ở cổng 4184 và fixture API ở cổng 3000. Gallery dùng bản build kiểm CSP. Layout đăng nhập và cột Đề bài/Ràng buộc của lab đã so bằng mắt với ảnh C vòng 3. Vị trí hạt nền thay đổi theo lần chạy.

| Màn hình                            | Web sáng / tối                                                            | Bộ C sáng / tối                                                                                                                                   | Đối chiếu                                                                                                                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đăng nhập                           | [Sáng](web-sang-dang-nhap.png) / [Tối](web-toi-dang-nhap.png)             | [Sáng](../../../../design/pa05-t13/screens/c-sang-dang-nhap.png) / [Tối](../../../../design/pa05-t13/screens/c-toi-dang-nhap.png)                 | Footer hiện SHA/tag của API fixture. Ô đăng nhập để trống.                                                                                                                       |
| Đăng nhập sai                       | [Sáng](web-sang-dang-nhap-loi.png) / [Tối](web-toi-dang-nhap-loi.png)     | [Sáng](../../../../design/pa05-t13/screens/c-sang-dang-nhap-loi.png) / [Tối](../../../../design/pa05-t13/screens/c-toi-dang-nhap-loi.png)         | Câu lỗi theo slug. Form giữ tên đã nhập.                                                                                                                                         |
| Trang đầu sinh viên / danh sách lớp | [Sáng](web-sang-sv-lop-hoc.png) / [Tối](web-toi-sv-lop-hoc.png)           | —                                                                                                                                                 | Danh sách lớp và lab thật từ API fixture.                                                                                                                                        |
| Chi tiết lớp                        | [Sáng](web-sang-sv-lop-chi-tiet.png) / [Tối](web-toi-sv-lop-chi-tiet.png) | —                                                                                                                                                 | Lab của một lớp và phase.                                                                                                                                                        |
| Lab mẫu                             | [Sáng](web-sang-sv-lab.png) / [Tối](web-toi-sv-lab.png)                   | [Sáng](../../../../design/pa05-t13/screens/c-sang-sv-lab.png) / [Tối](../../../../design/pa05-t13/screens/c-toi-sv-lab.png)                       | Hai cột giữ kích thước của C. Bài nộp và điểm đang trống trong T13, số trừ dùng màu riêng, nút Nộp bài là chỗ đặt, footer có phiên bản. LiveStatus xuất hiện khi T04 nối stream. |
| Sidebar thu gọn                     | [Sáng](web-sang-sv-thu-sidebar.png) / [Tối](web-toi-sv-thu-sidebar.png)   | [Sáng](../../../../design/pa05-t13/screens/c-sang-sv-lab.png) / [Tối](../../../../design/pa05-t13/screens/c-toi-sv-lab.png)                       | Mục thu về icon, dùng nút ở thanh trên hoặc Ctrl B.                                                                                                                              |
| Ctrl K                              | [Sáng](web-sang-ctrl-k.png) / [Tối](web-toi-ctrl-k.png)                   | [Sáng](../../../../design/pa05-t13/screens/c-sang-ctrl-k.png) / [Tối](../../../../design/pa05-t13/screens/c-toi-ctrl-k.png)                       | Web mở trên lab sinh viên với lớp/lab đã tải. Mẫu mở trên queue TA với review item mẫu. Web giữ phím tắt và lệnh phiên của bản cũ.                                               |
| Lab rỗng                            | [Sáng](web-sang-sv-lab-trong.png) / [Tối](web-toi-sv-lab-trong.png)       | —                                                                                                                                                 | API trả mảng ràng buộc rỗng.                                                                                                                                                     |
| Lab đang tải                        | [Sáng](web-sang-sv-lab-dang-tai.png) / [Tối](web-toi-sv-lab-dang-tai.png) | —                                                                                                                                                 | API fixture giữ phản hồi trong 4,5 giây.                                                                                                                                         |
| Lab lỗi                             | [Sáng](web-sang-sv-lab-loi.png) / [Tối](web-toi-sv-lab-loi.png)           | —                                                                                                                                                 | HTTP 503, hiện tình trạng và Thử lại.                                                                                                                                            |
| Trang đầu TA                        | [Sáng](web-sang-ta-trang-dau.png) / [Tối](web-toi-ta-trang-dau.png)       | —                                                                                                                                                 | Khung TA và cây lớp. Queue, review do T05 ghép.                                                                                                                                  |
| Trang đầu admin                     | [Sáng](web-sang-admin-trang-dau.png) / [Tối](web-toi-admin-trang-dau.png) | —                                                                                                                                                 | Mục Tài khoản TA theo role.                                                                                                                                                      |
| 403                                 | [Sáng](web-sang-403.png) / [Tối](web-toi-403.png)                         | —                                                                                                                                                 | Admin mở route lab của sinh viên.                                                                                                                                                |
| 404                                 | [Sáng](web-sang-404.png) / [Tối](web-toi-404.png)                         | —                                                                                                                                                 | Route chưa đăng ký.                                                                                                                                                              |
| 401 hết phiên                       | [Sáng](web-sang-401.png) / [Tối](web-toi-401.png)                         | —                                                                                                                                                 | Quay về màn đăng nhập và còn đích quay lại trong lịch sử.                                                                                                                        |
| Lỗi chung                           | [Sáng](web-sang-loi-chung.png) / [Tối](web-toi-loi-chung.png)             | —                                                                                                                                                 | Giả lập phản hồi 503 riêng cho GET /auth/me trong Chrome.                                                                                                                        |
| Phiên bản lỗi                       | [Sáng](web-sang-version-unknown.png) / [Tối](web-toi-version-unknown.png) | —                                                                                                                                                 | Chrome mô phỏng 404 cho GET /version.                                                                                                                                            |
| Gallery: form và badge              | [Sáng](web-sang-ui-forms.png) / [Tối](web-toi-ui-forms.png)               | —                                                                                                                                                 | Component tái sử dụng cho T04/T05.                                                                                                                                               |
| Gallery: bảng, code, cảnh báo       | [Sáng](web-sang-ui-data.png) / [Tối](web-toi-ui-data.png)                 | [Sáng](../../../../design/pa05-t13/screens/c-sang-ta-review.png) / [Tối](../../../../design/pa05-t13/screens/c-toi-ta-review.png)                 | Các mẫu dùng trong review được kiểm thử trên gallery.                                                                                                                            |
| Gallery: quyết định và điểm         | [Sáng](web-sang-ui-review-diem.png) / [Tối](web-toi-ui-review-diem.png)   | [Sáng](../../../../design/pa05-t13/screens/c-sang-sv-lab-diem.png) / [Tối](../../../../design/pa05-t13/screens/c-toi-sv-lab-diem.png)             | Mẫu hoá đơn và submission cùng bộ token, dùng dữ liệu minh hoạ ở gallery.                                                                                                        |
| Gallery: xác nhận Publish           | [Sáng](web-sang-ui-confirm.png) / [Tối](web-toi-ui-confirm.png)           | [Sáng](../../../../design/pa05-t13/screens/c-sang-ta-queue-xac-nhan.png) / [Tối](../../../../design/pa05-t13/screens/c-toi-ta-queue-xac-nhan.png) | Radix AlertDialog chạy trong gallery.                                                                                                                                            |
| Gallery: toast                      | [Sáng](web-sang-ui-toast.png) / [Tối](web-toi-ui-toast.png)               | —                                                                                                                                                 | Thông báo Radix sau khi bấm xác nhận.                                                                                                                                            |

## Kiểm CSP

- `npm run preview:csp` dùng cấu hình build và preview của SPA cùng gallery ở cổng 4174. Lượt review dùng cùng cấu hình trên cổng 4184 với `Content-Security-Policy: default-src 'self'`.
- Chrome headless xác minh header, nghe `securitypolicyviolation` từ khi bắt đầu document và đếm thẻ `<style>`. Kết quả 44 trạng thái: 0 vi phạm CSP, 0 lỗi JavaScript, 0 thẻ style sinh lúc chạy.
- Thử đăng nhập sai/đúng, đăng xuất, hết phiên, Ctrl K và Esc, Ctrl B, chu kỳ ba font, đổi theme và reload, chọn radio qua bàn phím, xác nhận và toast. Dữ liệu do fixture cung cấp. Trang TA và điểm thật sẽ đi theo T04/T05.

## Đối chiếu trước và sau góp ý

Ảnh trước lấy từ preview của lead ở cổng 4173. Ảnh sau dùng build kiểm CSP riêng ở cổng 4184. Cả hai dùng fixture API cổng 3000. Khi kiểm tải, Chrome giữ lại phản hồi lab hoặc danh sách lab của Lớp 1. Khi Lớp 1 rỗng, Lớp 2 vẫn có dữ liệu thật của fixture.

| Màn hình                  | Trước sáng / tối                                                                        | Sau sáng / tối                                                                        | Thay đổi                                                               |
| ------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Tạo tài khoản TA          | [Sáng](review/before-sang-ta-accounts.png) / [Tối](review/before-toi-ta-accounts.png)   | [Sáng](review/after-sang-ta-accounts.png) / [Tối](review/after-toi-ta-accounts.png)   | Nền trung tính và mô tả đọc được khi focus.                            |
| Vào lớp                   | [Sáng](review/before-sang-join.png) / [Tối](review/before-toi-join.png)                 | [Sáng](review/after-sang-join.png) / [Tối](review/after-toi-join.png)                 | Dùng cùng kiểu nút và mô tả như trang tài khoản TA.                    |
| Lab Đếm từ đang tải       | [Sáng](review/before-sang-lab-dang-tai.png) / [Tối](review/before-toi-lab-dang-tai.png) | [Sáng](review/after-sang-lab-dang-tai.png) / [Tối](review/after-toi-lab-dang-tai.png) | Giữ vị trí tiêu đề, thanh trên và sidebar. Chỉ báo hiện sau 180 ms.    |
| Danh sách lớp đang tải    | [Sáng](review/before-sang-lop-dang-tai.png) / [Tối](review/before-toi-lop-dang-tai.png) | [Sáng](review/after-sang-lop-dang-tai.png) / [Tối](review/after-toi-lop-dang-tai.png) | Chỉ báo trung tính thay cho card và bảng skeleton.                     |
| Lớp có danh sách lab rỗng | [Sáng](review/before-sang-lop-trong.png) / [Tối](review/before-toi-lop-trong.png)       | [Sáng](review/after-sang-lop-trong.png) / [Tối](review/after-toi-lop-trong.png)       | Lớp 1 hiện EmptyState ngay khi rõ kết quả. Lớp 2 hiện bảng có dữ liệu. |

[Lab đã tải sáng](review/after-sang-lab.png) · [Lab đã tải tối](review/after-toi-lab.png)

Chrome kiểm các biến thể default, outline, destructive, ghost đang xử lý hoặc disabled ở cả ba font. Nút không tràn. Bảng nút và bảng lớp vừa khung 1366×768. Hai nút giữ chỗ nhận focus và không kích hoạt khi bấm Enter hoặc Space. Font IBM Plex Mono 500 cho tiếng Việt được tải qua WOFF2, tiêu đề lab dùng 600. Sans và Serif giữ chữ thân 400.

| Bảng trạng thái nút | Sáng và tối                                                                           |
| ------------------- | ------------------------------------------------------------------------------------- |
| IBM Plex Mono       | [Sáng](review/after-sang-button-mono.png) / [Tối](review/after-toi-button-mono.png)   |
| Plus Jakarta Sans   | [Sáng](review/after-sang-button-sans.png) / [Tối](review/after-toi-button-sans.png)   |
| Source Serif 4      | [Sáng](review/after-sang-button-serif.png) / [Tối](review/after-toi-button-serif.png) |

Bộ kiểm Chrome và build CSP exit 0. Chụp lại 44 trạng thái với 0 vi phạm CSP, 0 lỗi JavaScript. Preview riêng đã dừng sau kiểm.

## Chuẩn hoá cỡ chữ ba font

Chrome ở 1366×768, giao diện sáng, đo sau khi font đã tải xong. Đặt phần tử đo trong đúng vùng chữ với bề rộng 100ex và chiều cao 100cap, rồi chia cho 100 để lấy x-height và cap-height hiệu dụng theo CSS px. Bảng ghi trước → sau. Mono là mốc chung. Chữ thân dùng tỷ lệ x-height 0,516, tiêu đề dùng tỷ lệ cap-height 0,698.

| Font                      | x-height thân 16 px | x-height đề bài |   cap-height h1 | cap-height tiêu đề card 15 px | x-height nhãn bảng 14 px |
| ------------------------- | ------------------: | --------------: | --------------: | ----------------------------: | -----------------------: |
| IBM Plex Mono             |       8,256 → 8,256 |   7,740 → 7,740 | 18,148 → 18,148 |               10,470 → 10,470 |            7,224 → 7,224 |
| Plus Jakarta Sans         |       8,576 → 8,254 |   8,576 → 7,740 | 22,350 → 18,141 |               11,175 → 10,467 |            7,574 → 7,222 |
| Source Serif 4 / Fraunces |       7,600 → 8,255 |   8,075 → 7,738 | 21,000 → 18,144 |               10,500 → 10,465 |            6,650 → 7,220 |

H1 dùng cùng token 26 px ở cả ba font. Đề bài dùng 15 px và hàng bảng dùng 13 px. Bảng review gallery trước đây cần ngang 652 px trong vùng 637 px ở Mono. Dùng cỡ hàng chung và giảm padding ngang của bảng compact giúp bảng vừa 637 px ở cả ba font. Kiểm sidebar của lab và chiều ngang trang đều đạt tại 1366×768. Chữ mã và ID giữ số đo IBM Plex Mono khi đổi Aa.

| Font                      | Lab trước / sau                                                                  | Gallery review trước / sau                                                             |
| ------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| IBM Plex Mono             | [Trước](typography/before-lab-mono.png) / [Sau](typography/after-lab-mono.png)   | [Trước](typography/before-review-mono.png) / [Sau](typography/after-review-mono.png)   |
| Plus Jakarta Sans         | [Trước](typography/before-lab-sans.png) / [Sau](typography/after-lab-sans.png)   | [Trước](typography/before-review-sans.png) / [Sau](typography/after-review-sans.png)   |
| Source Serif 4 / Fraunces | [Trước](typography/before-lab-serif.png) / [Sau](typography/after-lab-serif.png) | [Trước](typography/before-review-serif.png) / [Sau](typography/after-review-serif.png) |

Preview CSP riêng dùng cổng 4186 khi đo và đã dừng sau khi kiểm. Build và Chrome exit 0. Lượt kiểm lại 44 trạng thái có 0 vi phạm CSP và 0 lỗi JavaScript.

## Tuỳ chọn cỡ và khoảng cách chữ

Chrome headless 1366×768 trên lab Đếm từ với Plus Jakarta Sans và dữ liệu từ fixture API. Mỗi hàng giữ tuỳ chọn kia ở mặc định.

| Tuỳ chọn        | Mặc định                               | Mức giữa                                   | Mức cao nhất                                    |
| --------------- | -------------------------------------- | ------------------------------------------ | ----------------------------------------------- |
| Cỡ chữ          | [Vừa · 16 px](display/size-normal.png) | [Lớn · 18 px](display/size-large.png)      | [Rất lớn · 20 px](display/size-largest.png)     |
| Khoảng cách chữ | [Mặc định](display/spacing-normal.png) | [Rộng · 0,035em](display/spacing-wide.png) | [Rất rộng · 0,07em](display/spacing-widest.png) |

Chrome kiểm mức Rất lớn và Rất rộng đồng thời ở Mono, Sans và Serif. Sidebar, nút, bảng gallery và khung mã mẫu vừa chiều ngang. Code view và ô dán mã giữ khoảng cách ký tự chuẩn của Mono, còn chú thích bằng văn bản trong code view đi theo tuỳ chọn giao diện. Chặn bundle React trong một lượt tải để xác minh script tĩnh đã đặt hai thuộc tính và khôi phục lựa chọn lưu. Ctrl K và menu đều áp được các tuỳ chọn.

[Menu Hiển thị ở mức cao nhất](display/settings-menu.png) · [Bảng gallery](display/max-gallery.png) · [Code view](display/max-code.png)

## Badge trung tính ở theme tối

[Lab và card Điểm trước](display/before-dark-lab.png) · [Lab và card Điểm sau](display/after-dark-lab.png). Cả hai dùng lab Ngăn xếp ở trạng thái “Đã đóng”, card Điểm “Chưa công bố”, Plus Jakarta Sans, 1366×768, cỡ và khoảng cách mặc định.

| Giá trị badge trung tính ở tối | Trước     | Sau       |
| ------------------------------ | --------- | --------- |
| Chữ                            | `#a7afc0` | `#e5d0b9` |
| Nền tính từ phép pha với card  | `#393431` | `#4c423a` |
| Viền tính từ phép pha với card | `#4d4a4b` | `#b8a694` |
| Tỷ lệ pha nền / viền           | 12% / 28% | 18% / 76% |

Màu nền và viền trong bảng là RGB làm tròn từ Chrome. Sau chỉnh, chữ trung tính so với nền badge đạt 6,54:1. Viền đạt 4,17:1 so với nền badge và 6,60:1 so với card. Badge xanh “Đang mở” đạt 5,92:1 cho chữ và 3,83:1 cho viền so với nền badge. Chip đếm trung tính dùng cùng nền và viền. Các cặp chữ phụ đã rà trong theme tối đạt từ 5,77:1 đến 7,91:1. Script contrast cho `fail=0`.

Build CSP và các lượt kiểm Chrome exit 0. Bộ kiểm 44 trạng thái ghi 0 vi phạm CSP và 0 lỗi JavaScript. Preview riêng trên cổng 4187 đã dừng.

## B Stone v2

Chrome ở 1366×768 với IBM Plex Mono trên bản web chạy fixture. Cột tham chiếu dùng ảnh p2v2 nguyên vẹn. Sidebar, menu Hiển thị và Ctrl K chụp trên lab thật của T13. Lab có điểm và hộp nộp bài chụp ở tab “Lab có điểm” của gallery `/app/_ui`, bằng component chạy thật với dữ liệu mẫu. T04 nối điểm và thao tác nộp bài trong trang sinh viên.

| Màn           | Web sáng / tối                                                                            | Prototype sáng / tối                                                                                                                                              | Đối chiếu                                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Sidebar hover | [Sáng](web-stone-v2-sang-sidebar-hover.png) / [Tối](web-stone-v2-toi-sidebar-hover.png)   | [Sáng](../../../../design/pa05-t13/screens/palette-p2v2-sang-sidebar-hover.png) / [Tối](../../../../design/pa05-t13/screens/palette-p2v2-toi-sidebar-hover.png)   | Web rê chuột vào lab Ngăn xếp. Khung chân giữ nhãn “Hiển thị” của review UX T13.                             |
| Lab có điểm   | [Sáng](web-stone-v2-sang-sv-lab-diem.png) / [Tối](web-stone-v2-toi-sv-lab-diem.png)       | [Sáng](../../../../design/pa05-t13/screens/palette-p2v2-sang-sv-lab-diem.png) / [Tối](../../../../design/pa05-t13/screens/palette-p2v2-toi-sv-lab-diem.png)       | Gallery dùng một bài mẫu và một khoản trừ. Badge AC thay cặp judged và AC trên cùng bài.                     |
| Menu Hiển thị | [Sáng](web-stone-v2-sang-menu-hien-thi.png) / [Tối](web-stone-v2-toi-menu-hien-thi.png)   | [Sáng](../../../../design/pa05-t13/screens/palette-p2v2-sang-menu-hien-thi.png) / [Tối](../../../../design/pa05-t13/screens/palette-p2v2-toi-menu-hien-thi.png)   | Khung nổi dùng nền raised, viền bậc 7 và bóng theo theme. Có nền riêng cho mục đang rê chuột và mục đã chọn. |
| Ctrl K        | [Sáng](web-stone-v2-sang-ctrl-k.png) / [Tối](web-stone-v2-toi-ctrl-k.png)                 | [Sáng](../../../../design/pa05-t13/screens/palette-p2v2-sang-ctrl-k.png) / [Tối](../../../../design/pa05-t13/screens/palette-p2v2-toi-ctrl-k.png)                 | Web lọc theo dữ liệu đã tải của sinh viên. Mục đang highlight có nền và viền.                                |
| Hộp nộp bài   | [Sáng](web-stone-v2-sang-sv-lab-nop-bai.png) / [Tối](web-stone-v2-toi-sv-lab-nop-bai.png) | [Sáng](../../../../design/pa05-t13/screens/palette-p2v2-sang-sv-lab-nop-bai.png) / [Tối](../../../../design/pa05-t13/screens/palette-p2v2-toi-sv-lab-nop-bai.png) | Mẫu gallery có textarea với viền focus, nền mờ và nút nộp disabled.                                          |

Script contrast đo viền badge trạng thái so với card đạt 3,34–3,36:1 ở sáng và 3,05–3,09:1 ở tối. Viền ô nhập đạt 3,84:1 và 3,41:1. Chữ trên nút quyết định đặc đạt tối thiểu 4,61:1.

## Redesign 12/2026

Chrome headless chụp `feat/pa05-t13-visual-redesign` trên fixture giàu dữ liệu ở loopback, ở 1366×768 và 2560×1440, sáng (S) và tối (T). Ảnh trước chụp từ `origin/develop` `7693d86`. Ảnh sau là bản vòng 8, sau tám vòng reviewer chỉ xem ảnh. [Hướng thiết kế và nguồn](../../../../design/pa05-t13/README.md#redesign-122026-chỉn-chu-dễ-đọc-lâu-không-màu-mè)

| Màn | Trước | Sau |
| --- | --- | --- |
| Lớp học, tối 1366 | [ảnh](redesign-before-toi-1366-lop-hoc.png) | [ảnh](redesign-after-toi-1366-lop-hoc.png) |
| Lớp học, sáng 2560 (màn rộng) | [ảnh](redesign-before-sang-2560-lop-hoc.png) | [ảnh](redesign-after-sang-2560-lop-hoc.png) |
| Lab đang mở, sáng 1366 | [ảnh](redesign-before-sang-1366-lab-dang-mo.png) | [ảnh](redesign-after-sang-1366-lab-dang-mo.png) |
| Lab chưa nộp, sáng 1366 | [ảnh](redesign-before-sang-1366-lab-chua-nop.png) | [ảnh](redesign-after-sang-1366-lab-chua-nop.png) |
| Điểm và khiếu nại, tối 1366 | [ảnh](redesign-before-toi-1366-lab-diem-khieu-nai.png) | [ảnh](redesign-after-toi-1366-lab-diem-khieu-nai.png) |
| Chi tiết bài nộp, sáng 1366 | [ảnh](redesign-before-sang-1366-xem-bai.png) | [ảnh](redesign-after-sang-1366-xem-bai.png) |
| Lỗi mạng, tối 1366 | [ảnh](redesign-before-toi-1366-loi-mang.png) | [ảnh](redesign-after-toi-1366-loi-mang.png) |

Repo chỉ giữ 7 cặp ảnh tiêu biểu. Mỗi vòng review chụp đủ 92 ảnh (20 màn × 2 theme × 2 độ rộng, cộng ảnh cả trang); bộ đầy đủ không commit để repo không phình, điểm từng màn vẫn ghi trong `redesign-review-round-1.md` đến `round-8.md`.
## Vòng 9: thẻ điểm, trang lỗi, bảng Giao diện và theme mới

Chrome headless chụp bản cuối vòng 9 (sau reviewer vòng 12) trên fixture loopback ở 1366×768. Đây là phần việc mục 3–5 theo góp ý của Vỹ. Hai ảnh `r9-han-gan-nhat-sau-sang.png` và `r9-hop-code-sau-toi.png` là của Codex (mục 1–2). Bộ ảnh review đầy đủ của các vòng 9–12 để ngoài repo. Điểm từng màn ghi trong `../redesign-review-round-9.md` đến `round-12.md`.

| Màn | Ảnh | Ghi chú |
| --- | --- | --- |
| Điểm và khiếu nại, Tối | [ảnh](r9-diem-khieu-nai-toi.png) | Mã `C1` dạng chip, số điểm 18 px, khoản đã gỡ kèm chip “đã gỡ”, luồng khiếu nại thụt lề. |
| 404, Sáng | [ảnh](r9-loi-404-sang.png) | `ErrorScreen` canh giữa, logo buồn thay chữ số 0, nút Về Lớp học và Quay lại. |
| Lỗi máy chủ, Tối | [ảnh](r9-loi-mang-toi.png) | Cùng khung, nút Thử lại có icon. |
| Bảng Giao diện, Sáng | [ảnh](r9-bang-giao-dien-sang.png) | Chủ đề, phông chữ có mẫu tiếng Việt, cỡ chữ, khoảng cách chữ, nền động. |
| Bảng Giao diện, Đêm xanh | [ảnh](r9-bang-giao-dien-dem-xanh.png) | Mục đang chọn có viền màu nhấn và dấu tích. |
| Lớp học, Giấy | [ảnh](r9-lop-hoc-giay.png) | Theme kem ấm. |
| Lab đang mở, Đêm xanh | [ảnh](r9-lab-dem-xanh.png) | Theme navy. |
| Lab đang mở, Tương phản cao | [ảnh](r9-lab-tuong-phan-cao.png) | Chữ phụ gần đen, chip viền đặc, mục sidebar đang chọn viền 2 px. |
| Lab đang mở, Tối | [ảnh](r9-lab-toi.png) | Theme tối làm lại: nền bớt đen, card sáng hơn một bậc, chip trạng thái dịu hơn. |

## Vòng 10 — Tooltip verdict và thanh cuộn

| Màn | Ảnh | Ghi chú |
| --- | --- | --- |
| Verdict AC, Sáng | [Ảnh](r10-verdict-ac-light.png) | Rê chuột vào AC để đọc nghĩa của verdict tổng. |
| Kết quả t1, Tối | [Ảnh](r10-test-t1-dark.png) | Tab tới t1, xem nghĩa của test và thanh cuộn trong khung mã. |
| Chi tiết bài nộp, Giấy | [Ảnh](r10-thanh-cuon-paper.png) | Hai thanh cuộn cùng tông với theme khi đã cuộn giữa đoạn mã. |

Ảnh Chrome trên fixture local ở 1366×768. Kiểm cả năm theme khi chuyển trang ngắn–dài, đóng mở nhóm “Đã đóng” và mở hộp bài nộp. Mép phải phần nội dung giữ ở 1358 px, vùng trong sidebar rộng 246 px. Trong theme Tương phản cao, con trượt đạt tối thiểu 9,90:1 so với nền trang, sidebar, hộp thoại và khung mã đã đo.

## Vòng 12 — Trạng thái lab và TA phụ trách

| Màn | Ảnh | Ghi chú |
| --- | --- | --- |
| Lớp học, Giấy | [Ảnh](r12-home-paper.png) | Thẻ hạn gần nhất hiện “Đã nộp” và WA. Các dòng khác có AC, Chờ chấm, Đang chấm hoặc Chưa nộp. |
| Đầu trang lớp, Tối | [Ảnh](r12-class-dark.png) | Hai tên TA hiện dưới tiêu đề. Sidebar rút gọn tên và giữ tên đầy đủ trong tooltip. |
| Lab đã đóng, Tối | [Ảnh](r12-class-closed-dark.png) | Có Chưa công bố, 6/10, 0/10 và số khiếu nại đang chờ cạnh điểm. Sidebar dùng chấm nhỏ. |

Ảnh Chrome ở 1366×768 từ bản production nối fixture local. Đã xem trang đầu, sidebar mở nhóm “Đã đóng” và trang lớp ở cả Giấy lẫn Tối. Khi chuyển từ trang đầu sang lớp, mỗi lớp chỉ có một request danh sách lab và không có request theo từng lab.

Điểm tự review sau khi sửa theo bài kiểm liếc ba giây, thang 5. Trang đầu 4,5 vì chip đứng cạnh tên lab. Trang lớp 4,5 vì thấy đủ hai tên TA và đọc trực tiếp số khiếu nại ở nhóm đã đóng. Sidebar 4 vì trạng thái rõ nhưng tên dài và ý nghĩa chấm khiếu nại cần tooltip.

## Vòng 10: Giấy mặc định và nền động toàn app

Chrome headless chụp bản sau reviewer vòng 14 trên fixture loopback ở 1366×768. Nền động là ảnh tĩnh của lớp hạt đang chạy. Biên bản ở `../redesign-review-round-13.md` và `round-14.md`.

| Màn | Ảnh | Ghi chú |
| --- | --- | --- |
| Lớp học, Giấy | [ảnh](r10-lop-hoc-giay.png) | Theme mặc định: nền kem, mực nâu đen, sidebar giấy kraft, tiêu đề trang Fraunces, hạt mềm thưa. |
| Lab đang mở, Giấy | [ảnh](r10-lab-giay.png) | Trang đọc dài: hạt mờ còn 60% độ mờ của các trang khác. |
| 404, Giấy | [ảnh](r10-404-giay.png) | `ErrorScreen` trên nền Giấy. |

## Vòng 11: nền động mảng màu trôi

Vỹ thấy nền hạt toàn app của vòng 10 gần như không nhìn thấy, nên đổi sang ba mảng màu mềm trôi chậm sau app shell. Ảnh chụp bản sau reviewer vòng 16 ở 1366×768. Ảnh `r10-lop-hoc-dem-xanh-nen-dong.png` của nền hạt đã bỏ vì không còn đúng. Biên bản ở `../redesign-review-round-15.md` và `round-16.md`.

| Màn | Ảnh | Ghi chú |
| --- | --- | --- |
| Lớp học, Giấy | [ảnh](r11-lop-hoc-giay-nen-dong.png) | Hổ phách, vàng nhạt và đỏ gạch trên kem; card và sidebar nền đặc. |
| Lớp học, Đêm xanh | [ảnh](r11-lop-hoc-dem-xanh-nen-dong.png) | Xanh dương, mòng két và tím kiểu cực quang. |
