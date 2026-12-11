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
