# PA05-T04 — Luồng sinh viên

Chrome tại 1366×768 với IBM Plex Mono và hai theme của bộ C. Bản build CSP chạy qua Vite preview. Fixture API dùng tài khoản giả, thời gian cố định và kết quả chấm mô phỏng. Nhãn version trong ảnh là dữ liệu của fixture.

| Màn hình | Sáng | Tối |
| --- | --- | --- |
| Đăng ký | [Ảnh](sang-01-dang-ky.png) | [Ảnh](toi-01-dang-ky.png) |
| Mã mời sai, giữ biểu mẫu | [Ảnh](sang-02-ma-moi-loi.png) | [Ảnh](toi-02-ma-moi-loi.png) |
| Lab chưa có bài, stream đã mở | [Ảnh](sang-03-lab-rong.png) | [Ảnh](toi-03-lab-rong.png) |
| Hộp nộp bài và thông báo soát | [Ảnh](sang-04-nop-bai.png) | [Ảnh](toi-04-nop-bai.png) |
| Mã quá 64 KB hoặc chọn tệp | [Mã quá 64 KB](sang-05-ma-qua-lon.png) | [Chọn tệp .cpp](toi-05-tai-tep-cpp.png) |
| Bài mới ở trạng thái `queued` | [Ảnh](sang-06-queued.png) | [Ảnh](toi-06-queued.png) |
| Tự chuyển sang `judging` | [Ảnh](sang-07-judging.png) | [Ảnh](toi-07-judging.png) |
| Tự chuyển sang `judged` và hiện AC | [Ảnh](sang-08-judged.png) | [Ảnh](toi-08-judged.png) |
| Verdict từng test và mã của bài | [Ảnh](sang-09-ket-qua-test.png) | [Ảnh](toi-09-ket-qua-test.png) |
| Sau Publish, hiện khoản trừ và khoá nộp bài | [Ảnh](sang-10-cong-bo.png) | [Ảnh](toi-10-cong-bo.png) |
| Dòng mã làm bằng chứng | [Ảnh](sang-11-bang-chung.png) | [Ảnh](toi-11-bang-chung.png) |
| Gửi khiếu nại theo khoản trừ | [Ảnh](sang-12-khieu-nai.png) | [Ảnh](toi-12-khieu-nai.png) |
| Quyết định hiện tự động | [Đã từ chối](sang-13-ket-qua-khieu-nai.png) | [Đã chấp nhận, gỡ khoản trừ](toi-13-ket-qua-khieu-nai.png) |

Ba ảnh trạng thái liên tiếp của mỗi theme được chụp sau một lần nộp và trong cùng một document. Màn sáng dùng ô dán mã, màn tối dùng tệp `.cpp`. Kiểm sau reload xác nhận phiên và kết quả khiếu nại vẫn hiện đúng. Với fixture, A1 và A2 được kiểm qua request riêng và test giao diện xác nhận slug hiện trong hộp khiếu nại khi server từ chối.

[Cách chạy fixture](../../../../../web/README.md#thử-luồng-sinh-viên-t04) · [AI-LOG và lệnh kiểm](../AI-LOG.md)

## Trên deployment, 11/12/2026

Chrome trên `https://app.flytest.io.vn/app/`, bản `13dd03d`, dữ liệu thật trong Postgres. Mô tả từng bước ở [deployment.md](../deployment.md).

| Màn hình | Ảnh |
| --- | --- |
| Mã mời sai | [Ảnh](deploy-01-ma-moi-sai.jpg) |
| Bài vừa nộp ở `judging` | [Ảnh](deploy-02-judging.jpg) |
| Tự chuyển sang AC | [Ảnh](deploy-03-ac.png) |
| TA Publish lab 1 | [Ảnh](deploy-04-publish-lab-1.jpg) |
| Điểm 10/10 sau Publish | [Ảnh](deploy-05-diem-lab-1.jpg) |
| TA Publish lab 2 | [Ảnh](deploy-06-publish-lab-2.jpg) |
| Khoản trừ C1 −2 | [Ảnh](deploy-07-khoan-tru.jpg) |
| Gửi khiếu nại | [Ảnh](deploy-08-gui-khieu-nai.jpg) |
| Sau reload | [Ảnh](deploy-09-sau-reload.jpg) |
