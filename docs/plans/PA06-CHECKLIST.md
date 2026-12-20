# PA06 — Bảng đối chiếu 25 dòng tự chấm

[Điều phối #182](https://github.com/2609-AWAD-23-3/leetkob/issues/182) · [Kế hoạch và phân công](PA06.md) · [Rubric và mẫu báo cáo](../reference/PA06/README.md)

**Chưa chốt điểm.** Ngày 21/12/2026, bản đối chiếu là [develop tại f79f6fc](https://github.com/2609-AWAD-23-3/leetkob/commit/f79f6fc) và bằng chứng PA05 tại [pa5](https://github.com/2609-AWAD-23-3/leetkob/tree/pa5). SHA trình diễn và CI tương ứng chờ [#78](https://github.com/2609-AWAD-23-3/leetkob/issues/78). Mỗi dòng ghi người chuẩn bị bằng chứng → người kiểm độc lập. Phân công này không xác định tác giả code hay tỉ lệ đóng góp.

| Nhóm | Số dòng | Tối đa | Điểm đề xuất | Đã đối chiếu |
| --- | ---: | ---: | ---: | ---: |
| F1–F11 | 11 | 60 | — | 0/11 |
| W1 | 5 | 16 | — | 0/5 |
| W2 | 3 | 12 | — | 0/3 |
| W3 | 3 | 6 | — | 0/3 |
| W4 | 3 | 6 | — | 0/3 |
| **Tổng** | **25** | **100** | **—** | **0/25** |

## Cách chốt một dòng

1. Mở nguồn trong bảng. Ghi ngày, SHA, kết quả thực tế, giới hạn và link bằng chứng vào [#77](https://github.com/2609-AWAD-23-3/leetkob/issues/77) cho buổi diễn tập, [#78](https://github.com/2609-AWAD-23-3/leetkob/issues/78) cho môi trường hoặc [#76](https://github.com/2609-AWAD-23-3/leetkob/issues/76) cho quy trình. Kiểm tra chia sẻ màn hình theo [#175](https://github.com/2609-AWAD-23-3/leetkob/issues/175). Che thông tin tài khoản, khóa, dữ liệu chấm và thông tin riêng tư.
2. Cập nhật cột cuối bằng link kết quả và trạng thái. Người kiểm xác nhận mức điểm, sau đó điền cột Đề xuất và cập nhật tổng. Dấu **—** là chưa đánh giá. Điểm **0** là đã đánh giá ở mức None. Chỉ đếm dòng đã đối chiếu độc lập.
3. Vỹ chép 25 điểm đã thống nhất vào PDF và Form cùng một lần, Phúc kiểm từng dòng. Đóng băng số đã nộp bằng link commit trong #76. Nếu build đổi, lưu riêng dòng thay đổi và SHA mới ở #182 để thông báo đầu buổi.

## F1–F11 · Sản phẩm · 60 điểm

Full cần chạy qua API thật trong đúng cửa sổ đăng nhập, dữ liệu còn sau reload. Khi bị từ chối, mở Network, chỉ phản hồi từ server và kiểm tra dữ liệu không đổi sau **từng** lần reload. Chỉ chặn ở UI, thiếu một phần, cần thử lại hoặc chỉ có video thì tối đa Partial (nửa điểm của dòng, F3 là 3,5 và F10 là 2,5). Thiếu hẳn hoặc giả lập là None. Nêu mục FAQ áp dụng khi brief chưa quy định.

Mốc tham khảo gồm [walkthrough T15](../evidence/PA05/T15/final-d93281d/README.md), [kiểm tra bổ sung](../evidence/PA05/T15/b3-d93281d/README.md) và [giới hạn #114](https://github.com/2609-AWAD-23-3/leetkob/issues/114#issuecomment-7887555480). Q1 và M1–M9 mới có bằng chứng CI trong lần đối chiếu này. Với các ca từ chối, cần ghi riêng lần tải lại cho từng ca.

| Mã | Tối đa | Đề xuất | Chuẩn bị → kiểm | Điều kiện Full và cách trình diễn | Nguồn đối chiếu | Trạng thái và việc còn thiếu |
| --- | ---: | ---: | --- | --- | --- | --- |
| F1 | 4 | — | Vượng → Vỹ | **Quyền và lớp · T1**. Mở ba vai trò, chỉ lớp của TA và lab. TA lớp khác bị API từ chối cả lab và hàng đợi. | [Auth](../../tests/contract/auth.test.mjs) · [Lớp](../../tests/contract/classes.test.mjs) | Chờ thử lại T1 |
| F2 | 4 | — | Vượng → Vỹ | **Tạo lab · T1**. TA tạo lab mới trong lớp mình với đề, bộ test, một luật cứng và một điều kiện ngữ nghĩa, mức trừ riêng từng điều kiện. Tải lại và thử TA khác lớp. | [Lab](../../tests/contract/labs.test.mjs) | Chờ tạo trực tiếp |
| F3 | 7 | — | Vượng → Vỹ | **Nộp và chấm · Q1**. Hai bài C++ qua hàng đợi, worker riêng chấm theo test của TA. Trang tự cập nhật đến kết quả cuối. Q1 xác nhận chấm đúng một lần sau khi worker trở lại. | [Sự kiện](../../tests/contract/submission-events.test.mjs) · [Worker](../../tests/integration/worker-postgres.test.mjs) · [CI](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50597788717/job/156125665151) | Chờ Phúc xác nhận Q1 trên môi trường phù hợp |
| F4 | 8 | — | Vượng → Vỹ | **Sandbox · M1–M9**. Chỉ nơi biên dịch và chạy trong sandbox. Đối chiếu từng giới hạn với ca kiểm thử có sẵn trong repo và kết quả CI. | [Bộ ca](../../tests/sandbox/sandbox-attacks.mjs) · [CI](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50597788717/job/156125665119) | Chờ đối chiếu M1–M9 với bản chạy |
| F5 | 6 | — | Vượng → Vỹ | **Luật cứng · D1**. Thử tên hàm tự định nghĩa, tên trong chú thích hoặc chuỗi và chỉ dùng swap. Mở log chứng minh không gọi model cho điều kiện đã xử lý. | [Ban-list](../../tests/unit/hard-rules-ban-list.test.mjs) | Chờ log D1 |
| F6 | 6 | — | Vượng → Vỹ | **Model thật · G5**. Chỉ gửi đề, ràng buộc và code đã bỏ chú thích và định danh. Mở verdict từng điều kiện, dòng dẫn chứng và request ID. Mức trừ do TA đặt. | [Lọc dữ liệu](../../tests/unit/model-sanitize.test.mjs) · [Định danh](../../tests/unit/model-identity.test.mjs) · [Model](../../tests/unit/model-evaluate.test.mjs) | Chờ bài mới và log đã che |
| F7 | 6 | — | Vượng → Vỹ | **Bảo vệ đầu ra · G1–G4**. Mở test schema, dẫn chứng và timeout. Kiểm giới hạn chi phí theo lab. Cả bốn lỗi trả unsure có lý do cho TA. Ca injection phải là violation hoặc unsure. | [G1–G3](../../tests/unit/model-evaluate.test.mjs) · [G4](../../tests/unit/worker-cost-cap.test.mjs) | Chờ kiểm G4 và kết quả ca injection |
| F8 | 6 | — | Vượng → Vỹ | **Duyệt và Publish · H1–H3**. Kiểm mọi violation, unsure và mẫu 10% pass ngẫu nhiên phía server theo verdict. Xem dẫn chứng, mức trừ. API chặn khi chưa duyệt đủ, sai vai hoặc khác lớp. Chỉ công bố sau khi đủ điều kiện. | [Mẫu](../../tests/integration/review-queue-postgres.test.mjs) · [Duyệt](../../tests/contract/human-gate.test.mjs) · [Publish](../../tests/contract/publish.test.mjs) | Chờ kiểm H1–H3 và reload |
| F9 | 4 | — | Vượng → Vỹ | **Điểm và khiếu nại · A1–A3**. Chặn trước Publish và với bài của người khác. Sau Publish hai sinh viên thấy điểm và mức trừ. TA bác có lý do hiển thị hoặc chấp nhận làm đổi điểm. Kiểm người xử lý, thời điểm, lý do. | [Điểm](../../tests/contract/marks.test.mjs) · [T15](../evidence/PA05/T15/final-d93281d/README.md) | Chờ kiểm A1–A3 và reload |
| F10 | 5 | — | Vượng → Vỹ | **Checker và eval gate**. Chạy CLI từ thư mục dữ liệu ra file dự đoán, chỉ chế độ `MODEL_OFF=1`. Mở CI chạy checker rồi `eval.mjs` trên dev và bộ riêng. Kiểm `eval-gate` bắt buộc trên main. | [CLI](../../tests/integration/checker-cli.test.mjs) · [CI](../../.github/workflows/ci.yml) | Chờ kiểm trên SHA demo và đối chiếu bảo vệ nhánh |
| F11 | 4 | — | Phúc → Vượng | **Quan sát vận hành**. Dùng ID bài Student Two vừa nộp tìm toàn bộ log và trace từ request qua queue, sandbox, luật cứng, từng lần gọi model đến lưu verdict. Mở dashboard, SLO và cảnh báo. | [Runbook](../../PA5.md) · [T06](../evidence/PA05/T06/AI-LOG.md) | Chờ trace mới và kiểm chia sẻ màn hình |

## W1 · Một thay đổi xuyên suốt · 16 điểm

Dùng cùng một lần sửa chấm oan trong [T16](../evidence/PA05/T16/README.md) cho cả năm dòng. Nếu thiếu brief gốc, chọn một thay đổi khác có đủ chuỗi hoặc tự chấm theo mức có bằng chứng. Các dòng W có mức Partial bằng một nửa, trừ W1.2 và W3.2 chỉ nhận 2 hoặc 0. Trình bày trực tiếp từ repo ở SHA demo.

| Mã | Tối đa | Đề xuất | Chuẩn bị → kiểm | Điều kiện Full và cách trình diễn | Nguồn đối chiếu | Trạng thái và việc còn thiếu |
| --- | ---: | ---: | --- | --- | --- | --- |
| W1.1 | 4 | — | Vỹ → Phúc | **Brief gốc**. Chỉ yêu cầu có trước bàn giao, gồm mục tiêu sửa trừ oan, file cho phép, test cấm sửa và điều kiện hoàn thành. | [#177](https://github.com/2609-AWAD-23-3/leetkob/issues/177) · [Nhật ký T16](../evidence/PA05/T16/AI-LOG.md) | Thiếu xác nhận brief gốc đủ phạm vi. Không viết lại hồi tố |
| W1.2 | 2 | — | Vỹ → Phúc | **Mốc trước bàn giao**. Mở `git diff 627ff97 03b15b8` chỉ thay prompt và test hồi quy. Đối chiếu thời điểm giao việc. | [627ff97](https://github.com/2609-AWAD-23-3/leetkob/commit/627ff97) · [03b15b8](https://github.com/2609-AWAD-23-3/leetkob/commit/03b15b8) | Đã kiểm quan hệ cha con, chờ reviewer |
| W1.3 | 4 | — | Vỹ → Phúc | **Kiểm tra sau thay đổi**. Chỉ test hồi quy lỗi 1/1 trên prompt cũ, đạt 1/1 sau sửa và kết quả eval của đúng commit. | [Nhật ký T16](../evidence/PA05/T16/AI-LOG.md) · [CI trước](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50526881612/attempts/3) · [CI sau](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50527867616/attempts/3) | Chờ mở lại run và giải thích kết quả |
| W1.4 | 4 | — | Vỹ → Phúc | **Quyết định sửa hoặc bác**. Chỉ lần lead bác kết luận từ các lượt xanh sau khi kiểm lại thấy trừ oan. Mở thay đổi yêu cầu bằng chứng tác động dữ liệu, giải thích lý do. | [Nhật ký T16](../evidence/PA05/T16/AI-LOG.md) · [03b15b8](https://github.com/2609-AWAD-23-3/leetkob/commit/03b15b8) | Xác nhận phần người duyệt yêu cầu sửa trong code |
| W1.5 | 2 | — | Vỹ → Phúc | **Log khớp diff**. Mở Changed và Rejected cùng mục sau mốc 627ff97, đối chiếu prompt, test và commit. | [Nhật ký T16](../evidence/PA05/T16/AI-LOG.md) · [PR #178](https://github.com/2609-AWAD-23-3/leetkob/pull/178) | Chờ đối chiếu cả chuỗi W1 |

## W2 · Kiểm tra bắt lỗi assistant · 12 điểm

| Mã | Tối đa | Đề xuất | Chuẩn bị → kiểm | Điều kiện Full và cách trình diễn | Nguồn đối chiếu | Trạng thái và việc còn thiếu |
| --- | ---: | ---: | --- | --- | --- | --- |
| W2.1 | 4 | — | Phúc → Vượng | **Kiểm thử bản trình diễn**. Khớp SHA ở footer, repo và CI hoặc log lưu. Giải thích từng test đỏ nếu có. | [CI tham chiếu](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50652401809) · [#78](https://github.com/2609-AWAD-23-3/leetkob/issues/78) | Chờ CI đúng SHA demo |
| W2.2 | 4 | — | Vỹ → Phúc | **Lỗi do assistant**. Mở ca kiểm thuật toán phân giải tên bắt lỗi bản của assistant, kết quả sai trước và đúng sau sửa, cùng commit sửa. | [Review](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428655642) · [ef62505](https://github.com/2609-AWAD-23-3/leetkob/commit/ef62505) · [60ce0e4](https://github.com/2609-AWAD-23-3/leetkob/commit/60ce0e4) | Kiểm lại nguồn lỗi và dấu vết lần đỏ |
| W2.3 | 4 | — | Vỹ → Phúc | **Giữ nguyên chuẩn kiểm tra**. Chỉ quy tắc cấm nới assertion hoặc nhãn và diff thực tế được reviewer kiểm. Chỉ rõ phần test bổ sung. | [AGENTS](../../AGENTS.md) · [CODEOWNERS](../../.github/CODEOWNERS) · [Review](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428763353) | Chờ reviewer xác nhận ví dụ thực thi |

## W3 · Chỉ dẫn trong dự án · 6 điểm

| Mã | Tối đa | Đề xuất | Chuẩn bị → kiểm | Điều kiện Full và cách trình diễn | Nguồn đối chiếu | Trạng thái và việc còn thiếu |
| --- | ---: | ---: | --- | --- | --- | --- |
| W3.1 | 2 | — | Vỹ → Phúc | **Chỉ dẫn dự án**. Mở quy tắc riêng về pipeline dùng chung, dữ liệu eval bất biến, model-off và điều kiện Publish. | [AGENTS](../../AGENTS.md) | Chờ chọn dòng khi diễn tập |
| W3.2 | 2 | — | Vỹ → Phúc | **Quy tắc sau sự cố**. Đối chiếu sự cố sai checkout và công bố remote với commit thêm quy tắc kiểm nhánh, quyền và worktree. | [T05-I01](../evidence/PA02/T05/AI-LOG.md#t05-i01) · [T05-I02](../evidence/PA02/T05/AI-LOG.md#t05-i02) · [444add2](https://github.com/2609-AWAD-23-3/leetkob/commit/444add2) | Chờ mở diff của AGENTS |
| W3.3 | 2 | — | Vỹ → Phúc | **Lần áp dụng sau đó**. Chỉ dòng kiểm checkout. T10 phát hiện T09 đang dùng chung, tạo worktree riêng và bỏ upstream để tránh push nhầm. | [PA03-T10](../evidence/PA03/T10/AI-LOG.md) · [8d2c628](https://github.com/2609-AWAD-23-3/leetkob/commit/8d2c628) | Chờ xác nhận mối liên hệ với quy tắc |

## W4 · Quyết định do người giữ · 6 điểm

| Mã | Tối đa | Đề xuất | Chuẩn bị → kiểm | Điều kiện Full và cách trình diễn | Nguồn đối chiếu | Trạng thái và việc còn thiếu |
| --- | ---: | ---: | --- | --- | --- | --- |
| W4.1 | 2 | — | Vỹ → Phúc | **Quyết định có thật**. Đối chiếu Changed và Rejected với ca ban-list bị báo nhầm do biến che tên và namespace. Mở diff trước và sau. | [Nhật ký T16](../evidence/PA05/T16/AI-LOG.md) · [311c6cb](https://github.com/2609-AWAD-23-3/leetkob/commit/311c6cb) · [552b160](https://github.com/2609-AWAD-23-3/leetkob/commit/552b160) | Chờ đối chiếu log với hai commit |
| W4.2 | 2 | — | Vỹ → Phúc | **Quyền quyết định của người**. Vượng chốt phương án thêm model_off và migration. Chỉ phần cần duyệt, ai duyệt và dấu vết quyết định. | [PA03-T10](../evidence/PA03/T10/AI-LOG.md) · [PA03-T08](../evidence/PA03/T08/AI-LOG.md) | Xác minh phê duyệt trước triển khai |
| W4.3 | 2 | — | Vỹ → Phúc | **Việc do người thực hiện toàn bộ**. Đưa một việc đã chủ động giữ cho người làm, có lý do và bản ghi `Tool: none` khớp thực tế. | [#76](https://github.com/2609-AWAD-23-3/leetkob/issues/76) | Thiếu bản ghi đã xác minh. Loại mẫu trống và công việc có AI hỗ trợ |
