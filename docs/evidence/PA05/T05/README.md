# Evidence — PA05-T05: Màn hình TA và admin

Issue [#69](https://github.com/2609-AWAD-23-3/leetkob/issues/69). Thực hiện: Vượng. Reviewer: Vỹ; Phúc review UX. Contract: [classes.md](../../../contract/classes.md), [labs.md](../../../contract/labs.md), [review-queue.md](../../../contract/review-queue.md), [publish.md](../../../contract/publish.md), [marks-appeals.md](../../../contract/marks-appeals.md), [submissions.md](../../../contract/submissions.md).

## Phạm vi

PR #129 bổ sung các màn hình TA và admin với layout và component của T13. PR #147 thêm luồng gia hạn và lịch sử gia hạn. PR #150 thêm chọn khoảng dòng bằng chứng. PR #155 bổ sung API, lịch sử và form sửa nội dung lab.

- **Admin** ([`features/staff/`](../../../../web/src/features/staff/)):
  - Trang đầu là danh sách lớp, có nút tạo lớp.
  - Trang lớp: đổi tên lớp, gán TA (chọn trong danh sách TA, không gõ ID), gỡ TA, xem mã mời, đổi mã mời, gỡ sinh viên.
  - Trang tài khoản TA: tạo tài khoản, đặt lại mật khẩu.
- **TA** ([`features/staff/class-page.tsx`](../../../../web/src/features/staff/class-page.tsx), [`features/ta-lab/`](../../../../web/src/features/ta-lab/)):
  - Trang lớp: mã mời (đổi được), danh sách lab, nút "Tạo lab", danh sách sinh viên.
  - Tạo lab:
    - statement;
    - tests nhập trực tiếp hoặc upload tệp;
    - constraints và mức trừ, nhập trực tiếp hoặc upload tệp;
    - mở nhận bài, hạn nộp (giờ Việt Nam, gửi UTC);
    - CPU, bộ nhớ, cost cap.
    Request gửi `Idempotency-Key` và dùng lại key khi thử lại với cùng nội dung.
  - Trang lab có 6 tab:
    - review queue, có bộ lọc từng verdict và nút xác nhận các pass, tự khoá khi hết pass chưa quyết định;
    - mọi verdict, gồm cả pass ngoài mẫu (FAQ-10);
    - mọi bài nộp;
    - bảng điểm;
    - khiếu nại;
    - đề bài, lịch sử gia hạn và lịch sử sửa nội dung.
    Nút chính là Publish kèm số mục còn chờ. Sau Publish, nút chính là "Mở khiếu nại cũ nhất".
    Hai tab review hiển thị một dòng cho mỗi sinh viên, tách tổng hợp verdict hệ thống khỏi thanh tiến độ các mục bắt buộc của TA.
  - Chi tiết review theo bài được tính:
    - bấm **Mở bài** để xem mã nguồn và chọn từng ràng buộc trên cùng trang, lưu quyết định riêng cho từng mục;
    - verdict, nguồn (`hard_rule`/`model`), evidence, mức trừ, nguyên nhân và lý do `unsure`;
    - code có số dòng, bấm để chọn từng dòng hoặc kéo và dùng Shift để chọn một khoảng. Quyết định `violation` cần ít nhất một dòng (FAQ-09) và mỗi lựa chọn có tối đa 50 dòng theo contract;
    - nút **Quay lại** đưa về đúng tab đã mở bài;
    - sau Publish thì khoá.
  - Khiếu nại: chấp nhận hoặc từ chối kèm lý do, qua hộp xác nhận.
  - Điểm một bài: phiếu điểm, chỉnh điểm có lý do qua hộp xác nhận (chỉ sau Publish), lịch sử điểm.
- **Dùng chung:**
  - [`FormDialog`](../../../../web/src/components/form-dialog.tsx): form sửa lab đặt thông báo lỗi và nút Lưu ngoài phần cuộn của nội dung.
  - `useRefreshOnFocus`: tải lại khi quay lại tab.
  - `vnLocalToIso` và `isoToVnLocal`.
  - Thêm câu báo cho `pending-reviews` và `student-has-submissions`.
  - Breadcrumb cho `/labs/:labId/*`.
  - `Table`: bảng nằm trong Panel (`flush`) có lề 20px ở ô đầu và ô cuối, thẳng hàng với tiêu đề Panel.
- **Route** ([route-config.tsx](../../../../web/src/app/route-config.tsx)):
  - Trang TA chỉ mở cho role `TA`; trang `/ta-accounts` chỉ mở cho `admin`.
  - `/classes/:classId` mở trang sinh viên hoặc trang staff tuỳ role.
  - Bỏ `PlaceholderPage` của T13.

## Kiểm tra

Chạy lại trên commit T05 `7f9a5d8`. Node v24.22.3, npm 11.19.1, Windows 11.

| Lệnh | Exit | Kết quả |
| --- | ---: | --- |
| `web`: `npm run lint` | 0 | |
| `web`: `npm run typecheck` | 0 | |
| `web`: `npm test` | 0 | 6 file, 81/81 pass |
| `web`: `npm run build` | 0 | |
| `npm run build` | 0 | |
| `npm run lint` | 0 | |
| `npm run type-check` | 0 | |
| `npm run format-check` | 0 | |
| `npm test` (không đặt `TEST_DATABASE_URL`) | 0 | 740 test: 736 pass, 0 fail, 4 skip (các suite Postgres) |
| `git diff --check` | 0 | |

**Test viết sau code.** Test T05 viết sau khi đã có màn hình, nên không có lần chạy đỏ trước. Bù lại, mục dưới gỡ từng kiểm tra để xem test có bắt được không.

**Test bắt được khi gỡ từng kiểm tra.** Sửa một kiểm tra trong `web/src`, chạy test tương ứng, rồi trả file về bản gốc ([mutation-guards.txt](mutation-guards.txt)). Cả 9 lần đều có test fail:

| # | Gỡ | Test fail |
| --- | --- | --- |
| M1 | Review: gửi `violation` không có dòng | "mục review: violation không có dòng thì không gửi…" |
| M2 | Khiếu nại: thiếu lý do vẫn mở hộp xác nhận | "khiếu nại: thiếu lý do thì không mở hộp…" |
| M3 | Chỉnh điểm: thiếu lý do vẫn mở hộp xác nhận | "chỉnh điểm: xác nhận ghi điểm cũ → mới…" |
| M4 | Tạo lab: không gửi `Idempotency-Key` | "TA tạo lab: … gửi Idempotency-Key…" |
| M5 | Tạo lab: tạo key mới mỗi lần thử lại | "TA tạo lab: … giữ key khi thử lại" |
| M6 | Route: tab TA mở cho mọi role | 2 test chặn role ở trang lab |
| M7 | Route: trang tài khoản TA mở cho mọi role | 2 test chặn role ở `/ta-accounts` |
| M8 | Admin: không kiểm độ dài mật khẩu TA ở client | "admin tạo tài khoản TA: kiểm mật khẩu trước…" |
| M9 | Badge của Review queue đếm `pendingCount` (gồm bài chưa chấm) | "review queue rỗng khi bài còn đang chấm…" |

**Sửa test của T13.** `tests/app.test.tsx` có 3 test viết cho màn placeholder của T13. T05 thay các placeholder này bằng màn thật, nên phải đổi theo:

- Bỏ test "nút Tài khoản TA bị `aria-disabled`": nút giờ mở trang thật.
- "admin chờ danh sách lớp…": giờ đọc `GET /admin/classes` thay vì `GET /classes`.
- Test lỗi và thử lại ở trang lớp của admin: giờ dùng `GET /classes/lop-1` và nút "Thử lại" của trang lớp staff.

Kỳ vọng đổi vì yêu cầu đổi (placeholder → màn T05), không phải để test xanh.

## Nút ẩn theo role: server cũng từ chối

Đã gửi request trực tiếp tới API local (PostgreSQL 17, seed demo) bằng token của từng role ([direct-requests.txt](direct-requests.txt)):

- Admin nhận `403 forbidden` ở review queue, bảng điểm, Publish, tạo lab, chỉnh điểm. Admin không có quyền của TA.
- Sinh viên nhận `403` ở mọi endpoint của TA và admin.
- `ta01` nhận `403` ở các endpoint chỉ admin dùng (`/admin/classes`, gán TA, danh sách TA).
- `ta06` (TA lớp khác) nhận `404` ở review queue, bảng điểm, danh sách sinh viên, mã mời. Riêng Publish trả `403` theo `publish.md`.
- `ta01` Publish trước hạn nhận `409 before-deadline`.
- **Sau Publish:**
  - Quyết định review nhận `409`.
  - Chỉnh điểm thiếu lý do nhận `400 validation`.
  - Quyết định lại khiếu nại nhận `409 appeal-already-decided`.
  - Publish lần hai trả `200` với bản đã lưu (`publish.md` bước 7).

Test phía web: 7 tổ hợp role và đường dẫn đều hiện trang `403`, không gọi API của TA.

## Walkthrough trên máy local

API (`npm start`) và web (`npm run preview`) chạy local, đăng nhập bằng tài khoản demo của seed. Bước 1, 3, 5 làm hoàn toàn bằng click; bước của sinh viên (nộp bài, khiếu nại) gửi qua API.

| Bước | Ai | Làm gì | Ảnh |
| --- | --- | --- | --- |
| — | admin | Danh sách lớp, trang lớp (gán TA, mã mời), tài khoản TA | [01](screens/01-admin-lop-hoc.jpg), [02](screens/02-admin-lop.jpg), [03](screens/03-admin-tai-khoan-ta.jpg) |
| 1 | ta01 | Mở lớp, tạo lab "Đếm từ" (constraint C1 cấm `std::map`, trừ 3), vào lab vừa tạo | [04](screens/04-ta-lop.jpg), [05](screens/05-ta-tao-lab.jpg), [06](screens/06-ta-lab-vua-tao.jpg) |
| 2 | student001, student002 | Nộp bài qua API; worker chấm xong cả hai AC | — |
| 3 | ta01 | Publish trước hạn: hiện `before-deadline` trong walkthrough ban đầu | [07](screens/07-ta-publish-truoc-han.jpg) |
| 3 | ta1 (demo) | Mở bài của Student One, chọn C1 và thử lưu `violation` khi chưa chọn dòng. Sau khi thấy lỗi, chọn dòng 5, lưu và quay về hàng chờ. Huy hiệu giảm từ 5 xuống 4 | [08](screens/08-ta-review-thieu-dong.jpg), [09](screens/09-ta-review-da-luu.jpg) |
| 3 | ta01 | Sau hạn: xác nhận mẫu pass, Publish qua hộp xác nhận | [11](screens/11-ta-publish-confirm.jpg), [12](screens/12-ta-da-publish.jpg) |
| 4 | student001 | Khiếu nại khoản trừ C1 qua API | — |
| 5 | ta01 | "Mở khiếu nại cũ nhất"; lưu khi chưa chọn: báo thiếu; từ chối có lý do qua hộp xác nhận | [13](screens/13-ta-khieu-nai-thieu-input.jpg), [14](screens/14-ta-khieu-nai-xac-nhan.jpg), [15](screens/15-ta-khieu-nai-da-quyet.jpg) |
| — | ta01 | Bảng điểm → bài của Student 1 → chỉnh 7 → 8 có lý do; lịch sử ghi điểm cũ | [16](screens/16-ta-chinh-diem-xac-nhan.jpg), [17](screens/17-ta-chinh-diem-lich-su.jpg) |

[10](screens/10-ta-trang-dau.jpg) là trang đầu của TA.

### PR #150 — Cảnh báo giới hạn dòng bằng chứng

Kiểm thử trên Chromium ở 1440 × 720 với bài demo 80 dòng và Fastify local dùng store in-memory. Chọn dòng 1–50, cuộn đến dòng 51 rồi bấm chọn. Cảnh báo hiện ở góc dưới bên phải khi phần đầu panel Quyết định đã nằm ngoài khung nhìn. Dòng 51 vẫn chưa chọn, 50 dòng trước đó được giữ nguyên. Bấm **Lưu quyết định** gửi đúng dòng 1–50 và API trả HTTP 200. [Ảnh 18](screens/18-ta-gioi-han-dong-bang-chung.png)

Codex chụp ảnh và kiểm thử trên thay đổi local từ `8b4ff11`. `npm --prefix web test` với `TZ=Asia/Ho_Chi_Minh` có 112/113 test đạt, gồm cả ba thao tác vượt giới hạn. Test gia hạn không tìm thấy nút “Gia hạn” và tái hiện cùng lỗi trên bản gốc `8b4ff11`. Web lint, typecheck, build và root format-check đều thoát mã 0.

**Ghi chú khi chạy:**

- Ảnh 08–09 chụp lại trên giao diện tại `7f9a5d8`, dùng tài khoản và verdict demo đã seed trong bộ nhớ. Quyết định được lưu qua API local. Các ảnh khác thuộc walkthrough ban đầu.
- Walkthrough ban đầu bật cấu hình model cho worker. Log ghi hai lượt xử lý nhưng thiếu request ID từ provider, nên không dùng lần chạy đó làm bằng chứng gọi model thật.
- **Lời giải thích khiếu nại bị lỗi dấu** (ảnh 13–15). Nguyên nhân: request gửi bằng `curl` trong Git Bash trên Windows, chữ tiếng Việt đi theo codepage của console. Đây là lỗi của cách gửi thử, không phải của API hay web; lý do do TA nhập trên màn hình vẫn đúng dấu.
- **Lỗi 500 toàn trang:** gặp một lần khi build lại web lúc preview đang chạy (tên chunk đổi). Tải lại trang thì hết.

### PR #155 — Sửa nội dung lab và các trạng thái khóa

Codex kiểm tra trên thay đổi local từ `4b1a9a9` bằng Chromium và API Fastify local dùng store in-memory.

**Lỗi khi đang sửa.** Ở viewport 1440 × 720, TA mở lab có 12 test case, sửa đề và output của test 12 rồi cuộn xuống test cuối. Sinh viên gửi bài đầu tiên qua API (HTTP 201). TA bấm **Lưu nội dung** và API trả HTTP 409 `lab-content-has-submissions`.

- [Ảnh 19 — Lỗi hiện cạnh nút Lưu khi đang xem test 12](screens/19-ta-sua-lab-409-canh-nut-luu.png). Trong viewport 720 px, thông báo nằm ở y=592–643 và nút Lưu ở y=655–691.
- [Ảnh 20 — Quay lên đầu form vẫn thấy bản nhập](screens/20-ta-sua-lab-giu-ban-nhap.png). Đề chưa lưu vẫn hiện trong form. Ảnh 19 cho thấy output mới ở test 12. API giữ đề gốc, revision 0 và lịch sử trống sau khi từ chối lưu.

**Lưu thành công và mở lại.** Các ảnh sau chụp ở viewport 1440 × 900.

| Trạng thái | Kết quả kiểm tra | Ảnh |
| --- | --- | --- |
| TA lưu nội dung trước bài nộp đầu tiên | API trả HTTP 200, revision tăng lên 1. Tab Đề bài hiện đề mới, ràng buộc đã sửa và lịch sử ghi người sửa, thời điểm cùng ba nhóm trường thay đổi. | [21 — Đã lưu và có lịch sử](screens/21-ta-sua-lab-da-luu-va-lich-su.png) |
| TA mở lab đã có bài nộp | Nút **Sửa nội dung** bị vô hiệu hóa và có lý do. Nút **Gia hạn** vẫn dùng được trước Publish. | [22 — Khóa khi có bài nộp](screens/22-ta-sua-lab-khoa-khi-co-bai-nop.png) |
| TA mở lab đã Publish | API Publish trả HTTP 200. Tab Đề bài báo khóa cả nội dung và hạn nộp. | [23 — Khóa sau Publish](screens/23-ta-sua-lab-khoa-sau-publish.png) |
| Sinh viên mở đề đã sửa | Sinh viên thấy đề mới và dòng **Cập nhật lần cuối**. | [24 — Sinh viên xem thời điểm cập nhật](screens/24-sinh-vien-xem-thoi-diem-cap-nhat-de.png) |

`npm --prefix web test -- --maxWorkers=1 --testTimeout=15000` với `TZ=Asia/Ho_Chi_Minh` thoát 0, 130 test pass. Web lint, typecheck, build và root format-check thoát 0.

### 2026-12-14 — Rà lại giao diện TA trên QA local

Ảnh 25–26 ghi nhận bảng điểm chỉ hiện menu xuất Excel/CSV sau Publish trong [PR #169](https://github.com/2609-AWAD-23-3/leetkob/pull/169). Ảnh 27–36 chụp trên bản QA có các thay đổi của [PR #170](https://github.com/2609-AWAD-23-3/leetkob/pull/170), gồm Mọi verdict, Quay lại giữ bộ lọc, hồ sơ TA, các mục chặn Publish, lịch sử review và hộp thư khiếu nại.

Codex thao tác bằng Computer Use trên bản local dựa trên `3665996` có thay đổi chưa commit. Web chạy tại `127.0.0.1:5185` với Fastify dùng store in-memory và dữ liệu QA riêng. Lượt này kiểm tra giao diện và điều hướng, chưa tải lại tệp xuất hay gửi thay đổi hồ sơ, mật khẩu hoặc quyết định review.

| Màn hình | Kết quả quan sát | Ảnh |
| --- | --- | --- |
| Bảng điểm | Lab đã Publish có nút **Xuất bảng điểm**, mở menu **Excel (.xlsx)** và **CSV (.csv)**. Lab chưa Publish chưa có nút xuất. | [25 — Menu xuất](screens/25-ta-menu-xuat-excel-csv.jpg), [26 — Bảng điểm chưa Publish](screens/26-ta-bang-diem-chua-publish.jpg) |
| Mọi verdict | Lab QA có 4 verdict, gồm 2 `pass` và 2 `violation`. Tab hiển thị cả `pass` ngoài mẫu review. | [27 — Mọi verdict](screens/27-ta-moi-verdict.jpg) |
| Quay lại từ chi tiết review | Chọn lọc `pass` trong **Mọi verdict**, mở Student One rồi bấm **Quay lại**. URL trở về `/app/labs/qa-t15-ready/all?filter=pass`, bộ lọc vẫn được chọn và hàng sinh viên chỉ có `violation` được lọc khỏi bảng. | [28 — Chi tiết review](screens/28-ta-chi-tiet-review-quay-lai.jpg), [29 — Quay lại với bộ lọc pass](screens/29-ta-quay-lai-giu-bo-loc.jpg) |
| Hồ sơ TA | Mục **Tài khoản của tôi** hiển thị username `qa.ta1`, vai trò TA và các thao tác **Sửa thông tin**, **Đổi mật khẩu**. Đã mở và hủy form sửa thông tin. | [30 — Tài khoản TA](screens/30-ta-tai-khoan-cua-toi.jpg), [31 — Form sửa hồ sơ](screens/31-ta-form-sua-ho-so.jpg) |
| Review queue và chi tiết review | Hàng chờ liệt kê 3 mục chặn Publish, gồm 1 bài chấm lỗi và 2 mục chờ TA. Lưu `violation` khi thiếu dòng bằng chứng hiện nhắc chọn ít nhất một dòng. Review đã Publish hiện trạng thái khóa và mở được lịch sử. | [32 — Mục chặn Publish](screens/32-ta-review-queue-blocker.jpg), [35 — Thiếu dòng bằng chứng](screens/35-ta-review-thieu-dong-bang-chung.jpg), [36 — Lịch sử sau Publish](screens/36-ta-lich-su-review-sau-publish.jpg) |
| Khiếu nại | Inbox hiển thị khiếu nại chờ xử lý của hai lớp QA. Chi tiết khiếu nại đã chấp nhận hiển thị lý do bằng tiếng Việt đúng dấu. | [33 — Inbox của TA](screens/33-ta-khieu-nai-cac-lop.jpg), [34 — Chi tiết đã quyết định](screens/34-ta-chi-tiet-khieu-nai-da-quyet.jpg) |

Trạng thái hiển thị đếm ngược sau hạn tiếp tục theo dõi tại [PR #168](https://github.com/2609-AWAD-23-3/leetkob/pull/168).

**Kiểm tra tệp xuất.** Từ menu ở ảnh 25, TA tải `bang-diem-qa-inbox-b.xlsx` và `bang-diem-qa-inbox-b.csv`. Mở lại workbook tải về bằng ExcelJS và đọc trực tiếp thuộc tính sheet **Bảng điểm**. Độ rộng cột MSSV, Họ tên, Username và Điểm lần lượt là 18, 42, 36 và 12 đơn vị Excel. Dòng tiêu đề cao 28 pt, dòng dữ liệu QA cao 22 pt. Cột Họ tên bật xuống dòng, tiêu đề được cố định và vùng lọc là `A1:D2`. CSV có UTF-8 BOM, dấu tiếng Việt và cùng dữ liệu với workbook. Điểm 8 của sinh viên QA khớp với bảng điểm trên ảnh 25.

## Lệch với Issue và contract

- Danh sách bài nộp và verdict lấy tên sinh viên từ `GET /labs/{labId}/marks`, vì review queue chỉ có `studentId` (T13, khoảng trống thiết kế 3).
- Đổi mã mời luôn gọi `POST /admin/classes/{classId}/invite-code`, kể cả với TA; contract cho TA của lớp dùng endpoint này.

## Giới hạn ghi nhận trong walkthrough ban đầu

- **Giao diện TA tải lại khi quay về tab.** Backend SSE cho TA đã merge ở [PR T10 #156](https://github.com/2609-AWAD-23-3/leetkob/pull/156). Phần nối UI theo dõi ở [issue T10 #74](https://github.com/2609-AWAD-23-3/leetkob/issues/74).
- Breadcrumb ở trang chi tiết review và khiếu nại chỉ hiện nhãn, chưa có tên lớp và lab.
- **Test `401 … mở lại đúng lab` (T04) từng chập chờn:** xem ghi chú kiểm tra ở [AI-LOG](AI-LOG.md) và kết quả lần chạy hiện tại ở trên.
- Chưa chạy trên deployment `pa5`; thuộc T07 và T15.
