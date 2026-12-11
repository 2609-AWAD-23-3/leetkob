# Bằng chứng PA05-T13

## 11/12/2026 — Đăng nhập, đăng ký, đăng xuất và vào lớp

Ảnh 1366×768 chụp từ Vite local trên nhánh `fix/pa05-t13-auth-toast`, base `a2d325f`, với tài khoản giả và API `web/tests/preview-api.mjs` trên cổng loopback riêng. Nhãn phiên bản trong ảnh là dữ liệu fixture. Phản hồi đăng nhập sai giữ slug `unauthenticated`, tên đăng nhập trùng giữ `conflict`, và mã mời sai giữ `invite-code-invalid`.

| Trạng thái | Sáng | Tối |
| --- | --- | --- |
| Đăng nhập với toast lỗi server | [Ảnh sáng](screens/web-sang-dang-nhap-thong-bao-loi.png) | [Ảnh tối](screens/web-toi-dang-nhap-thong-bao-loi.png) |
| Đăng ký chưa nhập | [Ảnh sáng](screens/web-sang-dang-ky-trong.png) | [Ảnh tối](screens/web-toi-dang-ky-trong.png) |
| Đăng ký có lỗi mật khẩu nhập lại tại ô | [Ảnh sáng](screens/web-sang-dang-ky-loi-tai-o.png) | [Ảnh tối](screens/web-toi-dang-ky-loi-tai-o.png) |
| Đăng ký với toast lỗi server | [Ảnh sáng](screens/web-sang-dang-ky-thong-bao-loi.png) | [Ảnh tối](screens/web-toi-dang-ky-thong-bao-loi.png) |
| Vào lớp sau khi nhấn Enter với mã sai, ô giữ nguyên mã | [Ảnh sáng](screens/web-sang-vao-lop-thong-bao-loi.png) | [Ảnh tối](screens/web-toi-vao-lop-thong-bao-loi.png) |
| Toast thành công sau khi đăng xuất và về đăng nhập | [Ảnh sáng](screens/web-sang-dang-xuat-thong-bao.png) | [Ảnh tối](screens/web-toi-dang-xuat-thong-bao.png) |

Toast dùng cặp token chữ và nền `success` hoặc `danger` như badge. Tỷ lệ tương phản của chữ lần lượt là 5,08:1 và 4,87:1 trong theme sáng, 5,09:1 và 4,86:1 trong theme tối.

## 11/12/2026 — Batch 1, màu nền và phân tầng

Ảnh 1366×768 từ `fix/pa05-t13-ui-1-tokens`, base `19dd534`. Cả hai lượt chụp dùng cùng fixture audit và cùng font Mono, ở đầu trang. Trình chụp ẩn thanh cuộn để PNG giữ đúng bề rộng 1366 px. [Báo cáo audit và ảnh mô phỏng](../../../design/pa05-t13/audit-2026-12-11.md)

| Màn                      | Trước sáng                                            | Sau sáng                                            | Trước tối                                            | Sau tối                                            |
| ------------------------ | ----------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| Lớp học                  | [Ảnh](screens/ui-1-truoc-sang-lop-hoc.png)            | [Ảnh](screens/ui-1-sau-sang-lop-hoc.png)            | [Ảnh](screens/ui-1-truoc-toi-lop-hoc.png)            | [Ảnh](screens/ui-1-sau-toi-lop-hoc.png)            |
| Lab đang mở              | [Ảnh](screens/ui-1-truoc-sang-lab-dang-mo.png)        | [Ảnh](screens/ui-1-sau-sang-lab-dang-mo.png)        | [Ảnh](screens/ui-1-truoc-toi-lab-dang-mo.png)        | [Ảnh](screens/ui-1-sau-toi-lab-dang-mo.png)        |
| Lab có điểm và khiếu nại | [Ảnh](screens/ui-1-truoc-sang-lab-diem-khieu-nai.png) | [Ảnh](screens/ui-1-sau-sang-lab-diem-khieu-nai.png) | [Ảnh](screens/ui-1-truoc-toi-lab-diem-khieu-nai.png) | [Ảnh](screens/ui-1-sau-toi-lab-diem-khieu-nai.png) |

Theme tối có ΔL OKLCH 0,0355 từ nền đến sidebar, 0,0334 từ sidebar đến card và 0,0404 từ card đến header bảng. Theme sáng dùng sidebar `#e5ddd7` và header `#f3eeea` để giữ ΔL tối thiểu 0,03 cho các cặp kiểm. Viền chân sidebar sáng đạt 1,61:1, vòng focus trên sidebar đạt 3,04:1 và chữ điểm trừ trên chip tối đạt 4,55:1.

## 11/12/2026 — Batch 2, font mặc định

Ảnh 1366×768 từ `fix/pa05-t13-ui-2-font`, base `6e7de70`. Cả hai lượt dùng cùng fixture audit trên loopback và xoá lựa chọn font, cỡ và khoảng cách chữ đã lưu. Ảnh trước dùng IBM Plex Mono mặc định, ảnh sau dùng Plus Jakarta Sans mặc định. Trình chụp ẩn thanh cuộn để PNG giữ bề rộng 1366 px. [Audit F04](../../../design/pa05-t13/audit-2026-12-11.md)

| Màn                      | Trước sáng                                          | Sau sáng                                          | Trước tối                                          | Sau tối                                          |
| ------------------------ | --------------------------------------------------- | ------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------ |
| Lớp học                  | [Ảnh](screens/ui-2-truoc-sang-lop-hoc.png)            | [Ảnh](screens/ui-2-sau-sang-lop-hoc.png)            | [Ảnh](screens/ui-2-truoc-toi-lop-hoc.png)            | [Ảnh](screens/ui-2-sau-toi-lop-hoc.png)            |
| Lab đang mở              | [Ảnh](screens/ui-2-truoc-sang-lab-dang-mo.png)        | [Ảnh](screens/ui-2-sau-sang-lab-dang-mo.png)        | [Ảnh](screens/ui-2-truoc-toi-lab-dang-mo.png)        | [Ảnh](screens/ui-2-sau-toi-lab-dang-mo.png)        |
| Lab có điểm và khiếu nại | [Ảnh](screens/ui-2-truoc-sang-lab-diem-khieu-nai.png) | [Ảnh](screens/ui-2-sau-sang-lab-diem-khieu-nai.png) | [Ảnh](screens/ui-2-truoc-toi-lab-diem-khieu-nai.png) | [Ảnh](screens/ui-2-sau-toi-lab-diem-khieu-nai.png) |

Trình duyệt ghi nhận thân 400, nhãn cột 500 và tiêu đề trang 600. Tiêu đề 26 px có khoảng cách chữ −0,39 px (−0,015 em). Mốc giờ vẫn dùng IBM Plex Mono. Vùng nội dung ở cả ba màn đều vừa bề rộng khung. Sidebar hiện thêm ký tự và vẫn rút gọn các tên dài.

## 11/12/2026 — Batch 3, badge và mốc giờ

Ảnh 1366×768 từ `fix/pa05-t13-ui-3-badges`, base `2e17691`. Hai lượt dùng cùng fixture audit trên loopback, font Sans mặc định và cùng vị trí đầu trang. Trình chụp ẩn thanh cuộn để giữ đủ 1366 px. [Audit F05, F06, F21–F23](../../../design/pa05-t13/audit-2026-12-11.md)

| Màn             | Trước sáng                                       | Sau sáng                                       | Trước tối                                       | Sau tối                                       |
| --------------- | ------------------------------------------------ | ---------------------------------------------- | ----------------------------------------------- | --------------------------------------------- |
| Lớp học         | [Ảnh](screens/ui-3-truoc-sang-lop-hoc.png)         | [Ảnh](screens/ui-3-sau-sang-lop-hoc.png)         | [Ảnh](screens/ui-3-truoc-toi-lop-hoc.png)         | [Ảnh](screens/ui-3-sau-toi-lop-hoc.png)         |
| Trang lớp       | [Ảnh](screens/ui-3-truoc-sang-trang-lop.png)       | [Ảnh](screens/ui-3-sau-sang-trang-lop.png)       | [Ảnh](screens/ui-3-truoc-toi-trang-lop.png)       | [Ảnh](screens/ui-3-sau-toi-trang-lop.png)       |
| Lab đang mở     | [Ảnh](screens/ui-3-truoc-sang-lab-dang-mo.png)     | [Ảnh](screens/ui-3-sau-sang-lab-dang-mo.png)     | [Ảnh](screens/ui-3-truoc-toi-lab-dang-mo.png)     | [Ảnh](screens/ui-3-sau-toi-lab-dang-mo.png)     |
| Lab đã công bố  | [Ảnh](screens/ui-3-truoc-sang-lab-da-cong-bo.png)  | [Ảnh](screens/ui-3-sau-sang-lab-da-cong-bo.png)  | [Ảnh](screens/ui-3-truoc-toi-lab-da-cong-bo.png)  | [Ảnh](screens/ui-3-sau-toi-lab-da-cong-bo.png)  |

“Chuỗi con dài nhất không lặp ký tự” còn 2 giờ, có badge “Sắp hết hạn” hổ phách. “Đếm từ” mở và có badge mòng két, còn “Ngăn xếp” đã đóng dùng badge xám. Hạn nộp có dòng tương đối. Giờ nộp bài giữ giây, còn mốc công bố và hạn khiếu nại hiện tới phút. Cả bốn màn vừa bề rộng khung. Lab nháp “Duyệt đồ thị BFS và DFS trên lưới” có trong fixture audit. API thật loại lab nháp khỏi danh sách sinh viên.

## 11/12/2026 — Batch 4, hộp thoại và CodeView

Ảnh 1366×768 từ `fix/pa05-t13-ui-4-modal`, base `0c3cd32`. Hai lượt dùng cùng bản sao fixture audit trên loopback, với 38 dòng chú thích thêm vào bài của lab Ngăn xếp để dòng bằng chứng 45 nằm ngoài màn hình lúc mở. Dòng mã dài ở hộp Chi tiết là của bài TLE, theo verdict trong fixture. [Audit F09](../../../design/pa05-t13/audit-2026-12-11.md)

| Màn                       | Trước sáng                                            | Sau sáng                                            | Trước tối                                            | Sau tối                                            |
| ------------------------- | ----------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| Chi tiết bài nộp          | [Ảnh](screens/ui-4-truoc-sang-chi-tiet.png)             | [Ảnh](screens/ui-4-sau-sang-chi-tiet.png)             | [Ảnh](screens/ui-4-truoc-toi-chi-tiet.png)             | [Ảnh](screens/ui-4-sau-toi-chi-tiet.png)             |
| Chi tiết cuộn tới cuối    | [Ảnh](screens/ui-4-truoc-sang-chi-tiet-da-cuon.png)     | [Ảnh](screens/ui-4-sau-sang-chi-tiet-da-cuon.png)     | [Ảnh](screens/ui-4-truoc-toi-chi-tiet-da-cuon.png)     | [Ảnh](screens/ui-4-sau-toi-chi-tiet-da-cuon.png)     |
| Mở từ “Xem bằng chứng”    | [Ảnh](screens/ui-4-truoc-sang-bang-chung.png)           | [Ảnh](screens/ui-4-sau-sang-bang-chung.png)           | [Ảnh](screens/ui-4-truoc-toi-bang-chung.png)           | [Ảnh](screens/ui-4-sau-toi-bang-chung.png)           |
| Form Nộp bài             | [Ảnh](screens/ui-4-truoc-sang-nop-bai.png)              | [Ảnh](screens/ui-4-sau-sang-nop-bai.png)              | [Ảnh](screens/ui-4-truoc-toi-nop-bai.png)              | [Ảnh](screens/ui-4-sau-toi-nop-bai.png)              |

Khi cuộn xuống cuối mã, tiêu đề, verdict, nút X và nút Đóng vẫn hiện. Dòng 26 của bài TLE giữ nguyên một dòng và cuộn ngang trong vùng mã. Hộp mở từ “Xem bằng chứng” đã hiện dòng 45 được tô ngay khi tải mã xong. Ảnh form Nộp bài kiểm ảnh hưởng của thay đổi thành phần dùng chung.

## 11/12/2026 — Batch 5, sidebar lớp và lab

Ảnh 1366×768 từ `fix/pa05-t13-ui-5-sidebar`, base `afa0c67`. Hai lượt dùng cùng fixture audit trên loopback và font Sans mặc định. [Audit F03, F10 và đề xuất mục 5](../../../design/pa05-t13/audit-2026-12-11.md)

| Màn                      | Trước sáng                                           | Sau sáng                                           | Trước tối                                           | Sau tối                                           |
| ------------------------ | ---------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------- |
| Trang đầu, sidebar mở     | [Ảnh](screens/ui-5-truoc-sang-sidebar-mo.png)          | [Ảnh](screens/ui-5-sau-sang-sidebar-mo.png)          | [Ảnh](screens/ui-5-truoc-toi-sidebar-mo.png)          | [Ảnh](screens/ui-5-sau-toi-sidebar-mo.png)          |
| Trang đầu, sidebar gọn    | [Ảnh](screens/ui-5-truoc-sang-sidebar-thu.png)         | [Ảnh](screens/ui-5-sau-sang-sidebar-thu.png)         | [Ảnh](screens/ui-5-truoc-toi-sidebar-thu.png)         | [Ảnh](screens/ui-5-sau-toi-sidebar-thu.png)         |
| Đang xem một lab đã đóng  | [Ảnh](screens/ui-5-truoc-sang-sidebar-lab-da-dong.png) | [Ảnh](screens/ui-5-sau-sang-sidebar-lab-da-dong.png) | [Ảnh](screens/ui-5-truoc-toi-sidebar-lab-da-dong.png) | [Ảnh](screens/ui-5-sau-toi-sidebar-lab-da-dong.png) |

Sidebar rộng 272 px khi mở và 56 px khi thu gọn, hiện chữ CT và KT cho hai lớp fixture. Ở trang đầu, cả hai lớp vừa trong vùng điều hướng. Danh sách đang mở đưa lab còn 2 giờ lên đầu. Khi xem một lab đã đóng ngoài ba lab gần nhất, nhóm mở sẵn và giữ lab đó cùng hai lab đóng gần nhất. Nhóm vẫn có tối đa ba dòng lab và liên kết “Xem tất cả (N)” tới trang lớp. Ở ca này, vùng điều hướng cuộn riêng, còn trang vừa ngang 1366 px.

Kiểm ở mức cỡ chữ và khoảng cách chữ lớn nhất với Sans, Serif và Mono. Trang và vùng điều hướng đều vừa ngang trong cả hai trạng thái mở và thu gọn.

## 11/12/2026 — Batch 6, trang Lớp học và trang lớp

Ảnh 1366×768 từ `fix/pa05-t13-ui-6-classes`, base `1ebb308`. Hai lượt dùng cùng fixture audit trên loopback và font Sans mặc định. Ảnh “Hai bảng lớp” cuộn tới vị trí có hàng của cả hai lớp để đối chiếu đường cột. [Audit F05–F07, F14 và F19](../../../design/pa05-t13/audit-2026-12-11.md)

| Màn             | Trước sáng                                         | Sau sáng                                         | Trước tối                                         | Sau tối                                         |
| --------------- | -------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------- | ----------------------------------------------- |
| Lớp học         | [Ảnh](screens/ui-6-truoc-sang-lop-hoc.png)         | [Ảnh](screens/ui-6-sau-sang-lop-hoc.png)         | [Ảnh](screens/ui-6-truoc-toi-lop-hoc.png)         | [Ảnh](screens/ui-6-sau-toi-lop-hoc.png)         |
| Hai bảng lớp    | [Ảnh](screens/ui-6-truoc-sang-lop-hoc-hai-lop.png) | [Ảnh](screens/ui-6-sau-sang-lop-hoc-hai-lop.png) | [Ảnh](screens/ui-6-truoc-toi-lop-hoc-hai-lop.png) | [Ảnh](screens/ui-6-sau-toi-lop-hoc-hai-lop.png) |
| Trang lớp       | [Ảnh](screens/ui-6-truoc-sang-trang-lop.png)       | [Ảnh](screens/ui-6-sau-sang-trang-lop.png)       | [Ảnh](screens/ui-6-truoc-toi-trang-lop.png)       | [Ảnh](screens/ui-6-sau-toi-trang-lop.png)       |

Ở lớp CTDL & GT, lab còn khoảng hai giờ đứng đầu nhóm đang mở. Trang đầu hiện bốn lab mở và ba lab đóng gần nhất. “Xem tất cả (5)” mở trang lớp, nơi hiện đủ năm lab đã đóng và chỉ có một tiêu đề lớp trong nội dung chính. Lab nháp do fixture trả về đã được lọc khỏi hai màn sinh viên.

Cột Lab, Trạng thái và Hạn nộp lần lượt rộng 581, 176 và 256 px ở cả hai bảng sau sửa. Trước sửa, hai bảng lần lượt đo 505/181/327 và 463/196/354 px.

Với cỡ chữ và khoảng cách chữ lớn nhất, hai bảng vẫn thẳng cột và trang vừa ngang 1366 px ở cả Sans, Serif và Mono.

## 11/12/2026 — Batch 7, trang lab sinh viên

Ảnh 1366×768 từ `fix/pa05-t13-ui-7-lab`, base `4fd2ca3`. Cả hai lượt dùng Chrome headless, cùng fixture audit trên loopback và font Sans mặc định. Hai ảnh khiếu nại cuộn tới kết quả để thấy nội dung phản hồi. [Audit F02, F11, F12, F15, F18 và F20](../../../design/pa05-t13/audit-2026-12-11.md)

| Trạng thái | Trước sáng | Sau sáng | Trước tối | Sau tối |
| --- | --- | --- | --- | --- |
| Lab đang mở | [Ảnh](screens/ui-7-truoc-sang-lab-dang-mo.png) | [Ảnh](screens/ui-7-sau-sang-lab-dang-mo.png) | [Ảnh](screens/ui-7-truoc-toi-lab-dang-mo.png) | [Ảnh](screens/ui-7-sau-toi-lab-dang-mo.png) |
| Lab đã đóng, chờ công bố | [Ảnh](screens/ui-7-truoc-sang-lab-da-dong.png) | [Ảnh](screens/ui-7-sau-sang-lab-da-dong.png) | [Ảnh](screens/ui-7-truoc-toi-lab-da-dong.png) | [Ảnh](screens/ui-7-sau-toi-lab-da-dong.png) |
| Lab đã công bố | [Ảnh](screens/ui-7-truoc-sang-lab-da-cong-bo.png) | [Ảnh](screens/ui-7-sau-sang-lab-da-cong-bo.png) | [Ảnh](screens/ui-7-truoc-toi-lab-da-cong-bo.png) | [Ảnh](screens/ui-7-sau-toi-lab-da-cong-bo.png) |
| Khiếu nại đã chấp nhận | [Ảnh](screens/ui-7-truoc-sang-khieu-nai-da-chap-nhan.png) | [Ảnh](screens/ui-7-sau-sang-khieu-nai-da-chap-nhan.png) | [Ảnh](screens/ui-7-truoc-toi-khieu-nai-da-chap-nhan.png) | [Ảnh](screens/ui-7-sau-toi-khieu-nai-da-chap-nhan.png) |
| Khiếu nại đã từ chối | [Ảnh](screens/ui-7-truoc-sang-khieu-nai-tu-choi.png) | [Ảnh](screens/ui-7-sau-sang-khieu-nai-tu-choi.png) | [Ảnh](screens/ui-7-truoc-toi-khieu-nai-tu-choi.png) | [Ảnh](screens/ui-7-sau-toi-khieu-nai-tu-choi.png) |
| Đã công bố, sinh viên không nộp | [Ảnh](screens/ui-7-truoc-sang-lab-khong-nop.png) | [Ảnh](screens/ui-7-sau-sang-lab-khong-nop.png) | [Ảnh](screens/ui-7-truoc-toi-lab-khong-nop.png) | [Ảnh](screens/ui-7-sau-toi-lab-khong-nop.png) |

Ở lab Ngăn xếp, đầu dòng điểm chuyển từ y≈1286 xuống y≈291, hiện trong màn đầu. Khi đã công bố, điểm và khoản trừ đứng trước bài nộp, còn ràng buộc có thể mở lại ở cột trái. Lab đã đóng vẫn nhận sự kiện công bố dù không hiện nhãn “Trực tiếp”. Ca không nộp bài giải thích điểm 0, và thẻ khoản trừ hiện đoạn mã bằng chứng cùng kết quả khiếu nại.

## 11/12/2026 — Batch 8, lỗi và đang tải

Ảnh 1366×768 từ `fix/pa05-t13-ui-8-errors`, base `4eacb0a`. Hai lượt dùng Chrome headless, cùng fixture audit trên loopback và font Sans mặc định. [Audit F16 và F17](../../../design/pa05-t13/audit-2026-12-11.md)

| Trạng thái                 | Trước sáng                                     | Sau sáng                                     | Trước tối                                     | Sau tối                                     |
| -------------------------- | ---------------------------------------------- | -------------------------------------------- | --------------------------------------------- | ------------------------------------------- |
| Sinh viên mở màn review TA | [Ảnh](screens/ui-8-sang-403-truoc.png)          | [Ảnh](screens/ui-8-sang-403-sau.png)          | [Ảnh](screens/ui-8-toi-403-truoc.png)          | [Ảnh](screens/ui-8-toi-403-sau.png)          |
| URL không tồn tại          | [Ảnh](screens/ui-8-sang-404-truoc.png)          | [Ảnh](screens/ui-8-sang-404-sau.png)          | [Ảnh](screens/ui-8-toi-404-truoc.png)          | [Ảnh](screens/ui-8-toi-404-sau.png)          |
| Lỗi tải lab, HTTP 503      | [Ảnh](screens/ui-8-sang-503-truoc.png)          | [Ảnh](screens/ui-8-sang-503-sau.png)          | [Ảnh](screens/ui-8-toi-503-truoc.png)          | [Ảnh](screens/ui-8-toi-503-sau.png)          |
| Đang tải lab chưa có tên   | [Ảnh](screens/ui-8-sang-loading-truoc.png)      | [Ảnh](screens/ui-8-sang-loading-sau.png)      | [Ảnh](screens/ui-8-toi-loading-truoc.png)      | [Ảnh](screens/ui-8-toi-loading-sau.png)      |

Breadcrumb 403 dùng cùng nhãn với tiêu đề trang. Tab trình duyệt hiển thị tiêu đề riêng cho 403 và 404. Khi chưa biết tên lab, tiêu đề hiện trạng thái đang tải hoặc lỗi, còn breadcrumb chỉ hiện liên kết về Lớp học. Ở 503, nút “Thử lại” nằm trong thông báo và gửi lại yêu cầu chi tiết lab.
