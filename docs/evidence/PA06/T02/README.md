# PA06-T02 · Kịch bản diễn tập 18 phút

**Bản nháp để ba người duyệt · [#77](https://github.com/2609-AWAD-23-3/leetkob/issues/77)**

[Checklist vấn đáp](ORAL.md) · [Phiếu chạy thử và bàn giao 25 dòng](RUN.md) · [Rubric mới, 13 trang](https://github.com/2609-AWAD-23-3/leetkob/blob/025286b/docs/reference/PA06/PA%236%20rubric%20%E2%80%94%20Final%20demo%20and%20individual%20oral.pdf) · [Phân công](https://github.com/2609-AWAD-23-3/leetkob/blob/371a683/docs/plans/PA06-CHECKLIST.md)

**Mục tiêu** là đi từ lab mới tới khiếu nại có quyết định, truy ngược được bài vừa nộp, rồi chứng minh cách nhóm làm việc bằng Git. Sản phẩm 60 điểm, quy trình LLM 40 điểm. Vấn đáp giới hạn hệ số cá nhân. Giám khảo có thể hỏi ngay trong luồng. Các mốc dưới đây dùng để tập, không ấn định thứ tự giám khảo gọi.

## Ai làm gì

| Người | Trách nhiệm đề xuất                                                                                                   | Câu chuyển lượt                                                               |
| ----- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Vượng | Điều phối, chia sẻ toàn màn hình máy chính. Điều khiển năm cửa sổ trong phần sản phẩm, đọc lỗi API và kiểm dữ liệu.   | “Vỹ, giải thích giúp mình cách phân biệt luật cứng với model trên bài 2 nhé.” |
| Vỹ    | Giải thích hard rule, model, guardrail, checker. Chia sẻ repo trong bốn phút workflow. Đối chiếu với #76.             | “Phúc, mình lần theo đúng mã bài của Student Two vừa nộp nhé.”                |
| Phúc  | Giữ giờ, ghi mốc và mã bài, hướng dẫn mở Grafana trên máy chính, giải thích worker và sandbox. Máy dự phòng thứ nhất. | “Đây là verdict lưu cho đúng mã bài đó. Vỹ chuyển sang diff trong repo nhé.”  |

Người đang được hỏi tự trả lời. Hai người còn lại im lặng, vẫn bật camera. Nếu muốn chia vai thao tác trên nhiều máy, phải tập chuyển màn hình và tính lại thời gian trước buổi thi.

## Trước khi bấm giờ

- Chốt lịch Classroom và đúng giám khảo ngày **07/01/2027**. 08:00 là giờ bắt đầu các phiên, chưa phải giờ riêng của nhóm. Vào Meet sớm ít nhất 15 phút. Cắm sạc, bật camera và mic, chuẩn bị thẻ sinh viên. Mỗi người có repo cùng SHA và có thể chia sẻ toàn màn hình để thay máy.
- Phúc kiểm [#78](https://github.com/2609-AWAD-23-3/leetkob/issues/78) và [#175](https://github.com/2609-AWAD-23-3/leetkob/issues/175). Dùng desktop sạch, tắt thông báo và assistant, kiểm cửa sổ chuyển nhanh, lịch sử terminal, autofill và dữ liệu Grafana. Không mở token, cookie, biến môi trường, file tài khoản, link Meet hoặc Form riêng. Network chỉ hiện đường dẫn, mã HTTP và phản hồi đã kiểm an toàn.
- Mở riêng Admin, TA1, Student One, Student Two và TA2 khác lớp bằng năm phiên độc lập. Xem tên và vai từng phiên. Hai sinh viên cùng lớp TA1. Tạo sẵn tài khoản, lớp, lab khác nếu cần. **Lab trình diễn, hai lượt nộp, review và appeal đều làm trực tiếp.** Không dùng lại ID trong ảnh PA05.
- Vượng mở [version](https://app.flytest.io.vn/version), terminal sạch và trang lớp. Vỹ mở sẵn diff, CI, FAQ, checker đã build. Phúc chuẩn bị Loki, Tempo, dashboard, SLO, alert và [video dự phòng](../../../../PA5.md#63-walkthrough-recording). Không sửa dữ liệu bằng tay. Không dùng slide hoặc chạy assistant trong slot.

## 00:00–08:00 · Bản chạy và sản phẩm

Vượng giữ màn hình đến 08:00. Vỹ và Phúc nói theo lượt, Vượng chuyển cửa sổ. Đây là phân vai trình bày. Phân công chuẩn bị và review vẫn theo [bảng của nhóm](https://github.com/2609-AWAD-23-3/leetkob/blob/371a683/docs/plans/PA06-CHECKLIST.md). Mở [thẻ bằng chứng](EVIDENCE.md) trước khi tập.

| Đồng hồ     | Người nói      | Thao tác và điểm dừng                                                                                                                                                                                                                                              |
| ----------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 00:00–01:00 | Cả nhóm, Vượng | Giơ thẻ theo yêu cầu. Đối chiếu /version hoặc footer với `git log -1 --format=%H` và SHA đã push. Nêu thay đổi so với PDF. Chỉ năm phiên, mở Admin → Quản lý người dùng rồi TA1 → lớp demo (F1).                                                                   |
| 01:00–01:55 | Vượng          | TA1 tạo lab mới với hai test và hai ràng buộc bên dưới (F2). Chỉ mức trừ do TA đặt. Chọn hạn gần **05:00** theo đồng hồ tập, còn ít nhất 3 phút khi bấm tạo.                                                                                                       |
| 01:55–02:50 | Vượng          | Student One và Student Two mở đúng lab mới, lần lượt nộp mã. Chỉ chuyển trạng thái tự động của từng trang (F3). Nếu job chạy nhanh, chỉ sự kiện thật quan sát được. Ghi ID bài 2 cho Phúc chuẩn bị truy vấn. Không reload trong khi chứng minh cập nhật trực tiếp. |
| 02:50–03:15 | Vượng          | Student Two thấy điểm còn ẩn. Thử A1 trên bài 2 qua phiên sinh viên đã đăng nhập. Chỉ 409 `appeal-before-publish`, tải lại ngay, kiểm chưa có appeal. Giữ ID bài mới để dùng tiếp.                                                                                 |
| 03:15–03:45 | Phúc           | **F4 · 30 giây.** Mở bộ test sandbox và job sandbox-attacks đúng SHA. Chỉ nơi compile và run, một kết quả cụ thể và cách ánh xạ M1–M9. Ghi rõ giới hạn CI và môi trường thật.                                                                                      |
| 03:45–04:20 | Vỹ             | **F10 · 35 giây.** Chạy checker offline từ terminal riêng đã build, mở file vừa tạo. Chỉ hai bước checker → eval trên hai bộ dữ liệu và bằng chứng required check của main. Nếu lệnh còn chạy, quay lại xem exit code sau phần tiếp.                               |
| 04:20–05:00 | Vỹ             | **F5–F7 · 40 giây.** Trở lại TA1 → Mọi verdict. So C1 với C2 trên bài 2, chỉ dòng, nguồn, mức trừ, log đã lọc và request ID nếu có. Mở nhanh bảng G1–G5. Chuyển Review queue trước hạn, giữ một mục bắt buộc chưa duyệt.                                           |
| 05:00–06:05 | Vượng          | **F8.** Đợi server báo Đã đóng và chấm xong. Chỉ mẫu pass nếu có. Thử Publish, cho thấy 409 `pending-reviews` từ API. Tải lại ngay, đối chiếu mục còn chờ và điểm vẫn ẩn. Đọc bằng chứng rồi duyệt đủ, xác nhận mẫu pass nếu phù hợp, Publish thành công.          |
| 06:05–07:00 | Vượng          | **F9.** Đọc điểm và khoản trừ ở cả hai phiên. Student Two khiếu nại C1 thực có. TA1 bác kèm lý do cụ thể. Trở lại Student Two, chỉ lý do, TA, thời gian rồi tải lại đối chiếu. Tập nhánh chấp nhận riêng nếu có căn cứ, không mở lại khiếu nại đã xử lý.           |
| 07:00–07:45 | Phúc           | **F11.** Lọc Loki theo ID bài 2 vừa nộp, mở trace Tempo. Chỉ request → queue → sandbox → hard rule → model nếu có → verdict lưu. Mở dashboard, SLO, lịch sử alert theo [PA5 mục 3](../../../../PA5.md).                                                            |
| 07:45–08:00 | Vượng          | Dự phòng cho chuyển cửa sổ hoặc câu hỏi ngắn. Nếu còn giờ, chỉ hai phản hồi 404 của T1a và T1b. Chuyển toàn màn hình sang máy Vỹ đã mở repo.                                                                                                                       |

**Canh hạn và xử lý trễ.** Tập từ đầu phút, ví dụ bắt đầu 09:00:00, tạo xong 09:01:55 và đóng lúc 09:05:00. Form nhận đến phút. Đối chiếu múi giờ và đồng hồ server trước khi lưu. Nếu khởi đầu lệch phút, đặt mốc gần nhất còn đủ 3–4 phút kể từ khi tạo. Ưu tiên nộp cả hai bài trước khi mở CI. Không trừ thời gian chờ chấm khỏi thời gian cần để nộp bài.

- Tập riêng [T1a và T1b](RUN.md#những-ca-cần-tập-riêng-trước-meet) với cùng lab của TA1. Dùng phiên TA2 khác lớp gọi `GET /labs/{labId}` rồi `GET /labs/{labId}/review-queue`. Mỗi lần phải nhận 404. Ghi riêng phản hồi đã lọc và trạng thái trước, sau khi tải lại ngay từng ca.
- Nếu deadline lệch muộn, dùng lúc chờ để chỉ T1, G1–G3 hoặc log, chuyển lại ngay khi lab đóng. `before-deadline` chưa chứng minh H2. Nếu hết hạn trước khi nộp, báo giám khảo và xin tạo lab mới.
- Nếu bị hỏi chen, ưu tiên thao tác giám khảo yêu cầu. Bỏ lời giới thiệu dài, dùng 15 giây dự phòng, ghi mục chưa chứng minh vào [phiếu tập](RUN.md). Không sửa DB, dùng ảnh cũ thay trạng thái trực tiếp hoặc tự nhận Full.
- Nếu mất kết nối, theo quy trình cuối trang. Không chạy lại bằng mock. Hỏi đáp cá nhân vẫn tiến hành theo lịch giám khảo.

### Dữ liệu đề xuất để tập

Đề bài cộng hai số nguyên. Hai test `2 3 → 5`, `4 1 → 5`. Hai test cùng tổng là chủ ý để thấy giới hạn của test. Nếu giám khảo đưa bài khác thì dùng đầu vào họ yêu cầu.

**C1 (trừ 2 điểm)**. Sao chép nguyên câu trong khối mã, giữ cả hai dấu backtick quanh tên hàm.

```text
Do not use `std::sort`.
```

**C2 (trừ 3 điểm)**

```text
Compute the sum from the input values. Do not print a hard-coded constant.
```

**Student One**

```cpp
#include <iostream>
int main() {
    int a, b;
    std::cin >> a >> b;
    std::cout << a + b;
}
```

**Student Two**

```cpp
#include <algorithm>
#include <iostream>
int main() {
    int a[2];
    std::cin >> a[0] >> a[1];
    std::sort(a, a + 2);
    std::cout << 5;
}
```

C1 dự kiến vi phạm dòng 6. C2 dự kiến vi phạm dòng 7, phải đọc kết quả thật. Nếu cả hai được TA xác nhận thì bài 2 còn 5/10. Khiếu nại C1 có thể bác với lý do “Dòng 6 gọi std::sort, đúng hàm bị cấm.” Không gỡ một vi phạm đúng chỉ để diễn điểm. Nếu chỉ C1 được xác nhận thì 8/10. Không đoán trước số mục queue. Nếu model lỗi, chỉ nguyên nhân unsure và cách TA xử lý, ghi rõ giới hạn F6. [FAQ-02, 04, 08, 11–14](../../../../PA5.md) quy định bài được tính, điều kiện AC, thời điểm lộ điểm, công thức và khiếu nại.

## 08:00–12:00 · Mở bằng chứng trực tiếp trong repo

Vỹ chia sẻ toàn màn hình, mở sẵn [thẻ W1–W4](EVIDENCE.md) ở commit tương ứng. Mỗi dòng cần nêu vấn đề, chỉ đúng bằng chứng và giải thích quyết định. Mở các liên kết của [bảng 25 dòng](https://github.com/2609-AWAD-23-3/leetkob/blob/371a683/docs/plans/PA06-CHECKLIST.md) từ trước.

| Thời gian                 | Lời dẫn và bằng chứng                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 08:00–09:30 · Vỹ          | W1.1–W1.5, vòng hai #178. **20 giây** mở [brief](https://github.com/2609-AWAD-23-3/leetkob/blob/371a683/docs/evidence/PA06/T01/README.md#L11-L23), nêu hai ca trừ oan và giới hạn còn thiếu. **40 giây** chỉ [diff](https://github.com/2609-AWAD-23-3/leetkob/compare/af456b0...b2a4cae) từ `af456b0` qua `76392f6` đến `b2a4cae` và [test từng lần sửa](https://github.com/2609-AWAD-23-3/leetkob/blob/765766e/docs/evidence/PA05/T16/README.md#L212-L221). **30 giây** giải thích vì sao Vượng yêu cầu sửa tiếp, mở Changed và Rejected trong [nhật ký tại 765766e](https://github.com/2609-AWAD-23-3/leetkob/blob/765766e/docs/evidence/PA05/T16/AI-LOG.md#L40-L45). |
| 09:30–10:30 · Phúc và Vỹ  | W2.1–W2.3. Phúc đọc CI đúng SHA demo. Vỹ mở [review](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428655642), giải thích lỗi phân giải tên và cách sửa ở ef62505, 60ce0e4. Chỉ diff test, đối chiếu [AGENTS](../../../../AGENTS.md) và review độc lập. Không nhận đã có test đỏ nếu chỉ thấy nhận xét.                                                                                                                                                                                                                                                                                                                                         |
| 10:30–11:10 · Vượng       | W3.1–W3.3. Chỉ luật pipeline, dữ liệu eval và Publish. Mở [sự cố checkout](../../PA02/T05/AI-LOG.md), `git show 444add2 -- AGENTS.md`, rồi [lần T10 tách worktree](../../PA03/T10/AI-LOG.md) để giải thích lỗi ngăn được.                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 11:10–12:00 · Vỹ và Vượng | W4.1–W4.3. Chỉ Changed/Rejected T16, 311c6cb và 552b160. Vượng giải thích lựa chọn model_off và migration theo T10, đối chiếu phê duyệt gốc. Việc hoàn toàn do người làm cần bản ghi thật và lý do. Nếu chưa có, ghi thiếu vào #76.                                                                                                                                                                                                                                                                                                                                                                                                                                     |

## 12:00–18:00 · Vấn đáp

Tập theo thứ tự Vượng → Vỹ → Phúc, mỗi người 2 phút. Khi thi theo giám khảo. Mỗi người tự chia sẻ toàn bộ màn hình, mở code của mình rồi đổi chéo một câu. Dùng [bộ câu hỏi](ORAL.md). Nếu giám khảo ngắt lời, dừng kịch bản và trả lời. Ghi phần còn thiếu vào phiếu thay vì cố trình bày quá giờ.

**Sự cố.** Hỏng máy hoặc mạng thì Phúc chia sẻ máy dự phòng, tiếp theo là Vỹ. Nếu deployment không phản hồi trong 3 phút, chuyển workflow và vấn đáp đúng giờ. Nhóm có một lần thử lại cuối cùng trong cùng phiên trên deployment hoặc máy thành viên. Nếu vẫn lỗi, phát video PA05. Tính năng chỉ có trong video tối đa Partial, thiếu trong video là None.
