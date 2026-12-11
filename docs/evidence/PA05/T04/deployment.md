# T04 — Luồng sinh viên trên deployment

Kiểm ngày 11/12/2026 từ 15:39 đến 15:55 (GMT+7) trên `https://app.flytest.io.vn/app/`. `GET /version` trả `13dd03d`, đúng `develop` sau khi merge #130; footer mọi màn hình ghi `Phiên bản 13dd03d`. Đây là bản preview T07 deploy trước tag `pa5`.

Vỹ tự đăng nhập từng tài khoản trong Chrome. Lead (Claude Code) thao tác bằng click qua Claude in Chrome và đọc Network của tab. Sinh viên là tài khoản `tranquocvy` mới tạo, chưa ở lớp nào. TA là tài khoản grading `pa3.ta1` của PA03 Primary Class. Mật khẩu không nằm trong file này hay trong log.

## Dữ liệu test tạo trên deployment

| Dữ liệu | Giá trị |
| --- | --- |
| Lab 1 | `Smoke test T04 2026-12-11` (`a0827b70-4b02-42d0-a000-b5f015d36286`), 1 test `2 3` → `5`, không ràng buộc |
| Lab 2 | `Smoke test T04 appeal 2026-12-11` (`6cd5f3cc-5028-4800-a39f-779eb96c376f`), cùng test, ràng buộc C1 `Do not use std::sort` trừ 2 |
| Bài nộp | `a03f7cc8` ở lab 1 (in `a + b`), `3fbe3a2a` ở lab 2 (gọi `std::sort` ở dòng 6) |
| Khiếu nại | C1 của `3fbe3a2a`, nội dung ghi rõ là khiếu nại kiểm thử |

Hai lab nằm trong PA03 Primary Class. Tên lab, đề bài và khiếu nại đều ghi là kiểm thử để người chấm không nhầm với dữ liệu demo.

## Kết quả

| Thao tác | Request trong Network | Kiểm trên web | Ảnh |
| --- | --- | --- | --- |
| Nhập mã mời sai `ZZZZ9999` | `POST /classes/join` 404 | Hiện "Mã mời không đúng hoặc đã được đổi (invite-code-invalid)", giữ mã đã nhập | [Ảnh](screens/deploy-01-ma-moi-sai.jpg) |
| Nhập mã đúng | `POST /classes/join` 201, rồi `GET /classes` 200, `GET /classes/pa3-class-1/labs` 200 | Toast "Đã vào PA03 Primary Class", mở trang lớp. Reload vẫn ở lớp | — |
| Nộp bài lab 1 | `POST /labs/{lab1}/submissions` 201, `GET /labs/{lab1}/submissions/mine` 200 | Bài hiện `judging`, kênh "Trực tiếp" | [Ảnh](screens/deploy-02-judging.jpg) |
| Chờ kết quả | Không reload | Tự đổi sang `AC`, nhãn "Tạm tính" | [Ảnh](screens/deploy-03-ac.png) |
| TA Publish lab 1 | `POST /labs/{lab1}/publish` 200 | "Đã công bố 15:46:50", review khoá | [Ảnh](screens/deploy-04-publish-lab-1.jpg) |
| Sinh viên xem điểm lab 1 | Tải lại trang lab | 10/10, "Được tính", hạn khiếu nại 18/12/2026 15:46:50 (Publish + 7 ngày) | [Ảnh](screens/deploy-05-diem-lab-1.jpg) |
| TA xác nhận C1 rồi Publish lab 2 | Lưu quyết định violation với dòng 6, `POST /labs/{lab2}/publish` 200 | Queue 1/1 đã quyết định, "Đã công bố 15:53:49" | [Ảnh](screens/deploy-06-publish-lab-2.jpg) |
| Sinh viên xem khoản trừ | Tải lại trang lab | 8/10, C1 −2 kèm lý do và "dòng 6" | [Ảnh](screens/deploy-07-khoan-tru.jpg) |
| Gửi khiếu nại C1 | `POST /submissions/{3fbe3a2a}/appeals` 201 | Toast "Đã gửi khiếu nại", C1 hiện "Chờ quyết định" và nội dung đã gửi | [Ảnh](screens/deploy-08-gui-khieu-nai.jpg) |
| Reload sau khiếu nại | Tải lại trang lab | Khiếu nại, nội dung, thời điểm gửi và 8/10 vẫn còn. Nút "Khiếu nại C1" không còn | [Ảnh](screens/deploy-09-sau-reload.jpg) |

Request đi tới chính host `app.flytest.io.vn` (Caddy chuyển tới Fastify). Không có fixture trong luồng: các ID lab và bài nộp do server Postgres sinh. Ảnh trang lớp sau khi vào lớp không đưa vào vì danh sách lab có tên chứa MSSV của nhóm khác.

Gửi khiếu nại trùng không thử được qua UI vì nút đã ẩn sau lần đầu. Nhánh `409 appeal-already-exists` đã kiểm trên API thật ở [real-api.md](real-api.md).

## Can thiệp trực tiếp vào DB

API chỉ cho Publish sau hạn nộp và web chưa có chỗ sửa hạn của lab đã tạo. Theo yêu cầu của Vỹ, lead SSH vào VPS và sửa cột `deadline` của hai lab test bằng `psql` trong container `postgres`. Mỗi lệnh lọc theo cả `id` lẫn `title` và in lại dòng đã sửa. Không sửa bảng hay dòng nào khác.

| Lần | Lab | `deadline` mới (UTC) | Kết quả |
| --- | --- | --- | --- |
| 1 | Lab 1 | `now() - 1 minute` = 08:44:39 | `UPDATE 1`. Bài `a03f7cc8` nộp 08:42:24, vẫn được tính |
| 2 | Lab 2 | `now() - 1 minute` = 08:51:03 | `UPDATE 1`. Sai: bài `3fbe3a2a` nộp 08:51:46, sau hạn mới, nên không được tính và review queue trống |
| 3 | Lab 2 | `2026-12-11 08:52:30+00`, chỉ khi lab chưa có `publications` | `UPDATE 1`. Bài được tính, queue hiện 1 violation |

Lần 2 bị phát hiện vì review queue và tab "Mọi verdict" đều trống dù worker log có `job.completed` với `verdictCount: 1`. Đọc DB thấy verdict C1 có thật và `submitted_at` muộn hơn `deadline`.

## Ghi chú

- C1 do model quyết (`source = model`), không phải hard rule. Ràng buộc được nhập là `Do not use std::sort`, thiếu backticks quanh tên, nên [classify.ts](../../../../src/pipeline/hard-rules/classify.ts) xếp vào nhóm semantic. Đây là lỗi nhập liệu của lần kiểm, không phải lỗi code. Lần kiểm này có một lần gọi model thật.
- Sau lần kiểm, TA `pa3.ta1` từ chối khiếu nại test (`2fe233e9-319f-45db-931a-50220436dc8c`) lúc 11/12 khoảng 16:00, lý do ghi "Kiểm thử T04 trên deployment, đóng khiếu nại test", để không còn khiếu nại treo trên deployment.
