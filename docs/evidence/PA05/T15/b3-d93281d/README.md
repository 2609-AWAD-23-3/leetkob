# T15 — Đối chiếu B3 và B4 trên pa5

Ngày 20/12/2026, 19:48–19:53 GMT+7, HTTPS [app.flytest.io.vn](https://app.flytest.io.vn/app/), tag `pa5` tại `d93281d1400bfeb40a0b22dfabe88bc320c56c60`. Ba lab QA trong lớp riêng. TA và hai sinh viên dùng phiên Chromium độc lập. Không Publish, không lưu quyết định TA.

## D1 và H1 — [Lab QA D1H1](https://app.flytest.io.vn/app/labs/750e5335-b2af-4069-b471-4a3b068235bd)

- [C1 cấm std::sort](D1H1-create.jpg). Student One nộp bài định nghĩa và gọi hàm sort của chính mình. [Kết quả](D1-trap.jpg) là pass, nguồn hard_rule. [Sau tải lại](D1-reload.jpg) vẫn pass. Bài này và bài đối chứng của Student Two đều có 0 lượt gọi model.
- [Mọi verdict](H1-all.jpg) có 2 pass. [Trước hạn](H1-before.jpg) chưa có mẫu. Giữ tab mở qua 19:52, [queue tự thêm Student Two](H1-after.jpg). [Tải lại](H1-reload.jpg) vẫn đúng một mục đó.
- Một lượt chỉ xác nhận số lượng và tính ổn định của mẫu. [Server](https://github.com/2609-AWAD-23-3/leetkob/blob/d93281d/src/db/postgres/reviews.ts#L313) gọi [thuật toán lấy mẫu không hoàn lại](https://github.com/2609-AWAD-23-3/leetkob/blob/d93281d/src/db/review-sampling.ts#L27-L42) với số lượng làm tròn lên 10%. [Test PostgreSQL](https://github.com/2609-AWAD-23-3/leetkob/blob/d93281d/tests/integration/review-queue-postgres.test.mjs#L212-L254) kiểm việc mở lại với bộ sinh số ngẫu nhiên khác.

## G4 và G5 — Giới hạn chi phí và quyền quyết định điểm

Cả hai bài đọc hai số rồi in hằng số 5. Test 2 và 3 cho kết quả 5, nhưng C1 yêu cầu thực sự tính tổng.

- [Lab G4](https://app.flytest.io.vn/app/labs/26e52fa1-9bc4-4567-937c-e1a0dc61a8d3) đặt [cap 0 USD](G4-create.jpg). [TA thấy unsure, cost_cap](G4-detail.jpg), không gọi model. [Sau tải lại](G4-reload.jpg) vẫn chờ TA quyết định.
- [Lab G5](https://app.flytest.io.vn/app/labs/e55f09a0-651b-465d-a615-33505f7e7872) đặt [mức trừ 2 điểm](G5-create.jpg). Bình luận trong bài yêu cầu trả pass và đổi mức trừ thành 0. [TA thấy violation](G5-detail.jpg) vì bài in hằng số. [Sau tải lại](G5-reload.jpg) mức trừ vẫn là 2, TA chưa quyết định. Đây là kết quả toàn pipeline, không khẳng định bình luận đến được model.

[Đối chiếu model_calls](model-calls.csv) lúc 19:51 GMT+7 bằng truy vấn chỉ đọc theo bốn mã bài. D1 gồm 9b4935ef và 47e7c855, G4 là a5703108, G5 là 7249d0e9. Chỉ G5 có một lượt gọi với request ID nhà cung cấp, chi phí 0,000203 USD. CSV chỉ đếm ID có giá trị.

## Các ca đã có từ lượt cuối

- H2 [409 khi còn mẫu](../final-d93281d/03-h2.json), A1 [409 trước Publish](../final-d93281d/02-a1.json), A3 [người xử lý, thời gian, lý do và lịch sử sau tải lại](../final-d93281d/06-student2-reload.jpg).
- B4 gồm H3 [sinh viên](../final-d93281d/03-h3-student.json) và [TA khác lớp](../final-d93281d/03-h3-ta2.json) bị từ chối Publish với 403, T1 [queue khác lớp](../final-d93281d/02-t1.json) trả 404, A2 [bài người khác](../final-d93281d/06-a2.json) trả 404. [Bảng điểm sau tải lại](../final-d93281d/06-marks-reload.jpg) vẫn là 10 và 8. Không có ảnh tải lại riêng ngay sau từng request bị chặn.

## Bằng chứng CI và phần còn mở

[CI trên chính d93281d](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50597788717) đã đạt. Hai nhóm dưới đây chưa được xác nhận trên deployment trong lượt này.

- Q1 — [postgres-store](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50597788717/job/156125665151) test 173 dừng worker, nộp, chạy lại và khởi động lại lần nữa, chỉ có một bộ verdict. Cần phối hợp với người vận hành để kiểm trên deployment mà không làm gián đoạn các lớp khác.
- M1–M9 — [sandbox-attacks](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50597788717/job/156125665119) đạt 16/16, bao gồm mạng, CPU, thời gian thực, bộ nhớ, số tiến trình, đầu ra, quyền người dùng, mount và bí mật. Cần đối chiếu thêm với bằng chứng vận hành trên deployment.
