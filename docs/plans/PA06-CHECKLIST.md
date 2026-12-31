# PA06 — Bảng đối chiếu 25 dòng tự chấm

[Điều phối #182](https://github.com/2609-AWAD-23-3/leetkob/issues/182) · [Kế hoạch và phân công](PA06.md) · [Rubric và mẫu báo cáo](../reference/PA06/README.md)

**Chưa chốt điểm.** Ngày 30/12/2026, [Phúc đã đối chiếu 14 dòng W](https://github.com/2609-AWAD-23-3/leetkob/pull/184#pullrequestreview-6559648879) và đề xuất 36/40 cho bản đang chạy `pa5` tại `d93281d`. Cột cuối bảng tổng hợp đếm các dòng đã được rà độc lập về bằng chứng. Điểm từng dòng chờ xác nhận bản thi ở [#78](https://github.com/2609-AWAD-23-3/leetkob/issues/78) và kết quả diễn tập. Mỗi dòng ghi người chuẩn bị bằng chứng → người kiểm độc lập.

| Nhóm | Số dòng | Tối đa | Điểm đề xuất | Đã đối chiếu |
| --- | ---: | ---: | ---: | ---: |
| F1–F11 | 11 | 60 | — | 0/11 |
| W1 | 5 | 16 | — | 5/5 |
| W2 | 3 | 12 | — | 3/3 |
| W3 | 3 | 6 | — | 3/3 |
| W4 | 3 | 6 | — | 3/3 |
| **Tổng** | **25** | **100** | **—** | **14/25** |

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

Dùng vòng hai của [PR #178](https://github.com/2609-AWAD-23-3/leetkob/pull/178) cho cả năm dòng W1. [Báo cáo W1–W4 và 18 lượt kiểm thử](../evidence/PA06/T01/README.md) ghi mức tạm tính và nguồn kiểm tra. Nếu đổi SHA, đối chiếu lại W2.1 và W4.3 trên cùng bản trước khi chốt PDF và Form. Các dòng W có mức Partial bằng một nửa, trừ W1.2 và W3.2 chỉ nhận 2 hoặc 0. Trình bày trực tiếp từ repo ở SHA demo.

| Mã | Tối đa | Đề xuất | Chuẩn bị → kiểm | Điều kiện Full và cách trình diễn | Nguồn đối chiếu | Trạng thái và việc còn thiếu |
| --- | ---: | ---: | --- | --- | --- | --- |
| W1.1 | 4 | — | Vỹ → Phúc | **Brief gốc**. Phân biệt yêu cầu sửa hai lỗi trừ oan với quy tắc bảo vệ test có sẵn trong repo. | [Review](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428383099) · [Quy tắc](https://github.com/2609-AWAD-23-3/leetkob/blob/af456b0/AGENTS.md#L25-L31) | 2/4. Chỉ có bản tóm tắt, mốc 12:30:33 là nội bộ. Brief chưa nêu rõ giới hạn sửa file, test và dữ liệu |
| W1.2 | 2 | — | Vỹ → Phúc | **Mốc trước bàn giao**. Mở `git diff af456b0 b2a4cae` để tách thay đổi ở scopes.ts và test. | [Diff hai file](https://github.com/2609-AWAD-23-3/leetkob/compare/af456b0...b2a4cae) | Đã kiểm chuỗi cha con và diff hai file |
| W1.3 | 4 | — | Vỹ → Phúc | **Kiểm tra sau thay đổi**. Giữ cùng file test cho hai vế. Tham chiếu 6/8 → 8/8, lambda 8/12 → 12/12. | [Chạy lại](../evidence/PA06/T01/replay.txt) · [CI](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50586753065) | Phúc đối chiếu số liệu từ log lịch sử |
| W1.4 | 4 | — | Vỹ → Phúc | **Quyết định sửa hoặc bác**. Vượng yêu cầu sửa dù ví dụ cũ đạt. Mở 76392f6 và b2a4cae, giải thích vì sao cần đối chứng. | [Yêu cầu](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428383099) · [Xác nhận](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428722446) | [Vượng kiểm lại hai ca](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428655642) |
| W1.5 | 2 | — | Vỹ → Phúc | **Log khớp diff**. Đối chiếu Changed và Rejected vòng hai với hai commit và test. | [Log vòng hai](https://github.com/2609-AWAD-23-3/leetkob/blob/765766e/docs/evidence/PA05/T16/AI-LOG.md#L40-L45) | Khi diễn tập, mở Changed và Rejected cùng diff |

## W2 · Kiểm tra bắt lỗi assistant · 12 điểm

| Mã | Tối đa | Đề xuất | Chuẩn bị → kiểm | Điều kiện Full và cách trình diễn | Nguồn đối chiếu | Trạng thái và việc còn thiếu |
| --- | ---: | ---: | --- | --- | --- | --- |
| W2.1 | 4 | — | Phúc → Vượng | **Kiểm thử bản trình diễn**. Khớp SHA ở footer, repo và CI. Giải thích test lỗi nếu có. | [pa5](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50597788717) · [6a59a5b](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/52066756062) | CI đạt 4/4, khớp `/version` tại `d93281d` ngày 30/12. Kiểm lại ở #78 |
| W2.2 | 4 | — | Vỹ → Phúc | **Lỗi do assistant**. Test AND theo bit đạt trước 76392f6, lỗi từ 76392f6 và đạt lại tại ef62505. | [Một test trên tám SHA](../evidence/PA06/T01/causality.txt) · [Bản sửa](https://github.com/2609-AWAD-23-3/leetkob/commit/ef62505) | Phân biệt test hồi quy chạy lại với CI cũ |
| W2.3 | 4 | — | Vỹ → Phúc | **Giữ nguyên chuẩn kiểm tra**. Chỉ quy tắc, CODEOWNERS và PR thử bị chặn khi CI xanh. | [AGENTS](../../AGENTS.md) · [CODEOWNERS](../../.github/CODEOWNERS) · [Kết quả #89](https://github.com/2609-AWAD-23-3/leetkob/issues/54#issuecomment-7197733407) | Mở #89 để giải thích vì sao CI đạt vẫn bị chặn |

## W3 · Chỉ dẫn trong dự án · 6 điểm

| Mã | Tối đa | Đề xuất | Chuẩn bị → kiểm | Điều kiện Full và cách trình diễn | Nguồn đối chiếu | Trạng thái và việc còn thiếu |
| --- | ---: | ---: | --- | --- | --- | --- |
| W3.1 | 2 | — | Vỹ → Phúc | **Chỉ dẫn dự án**. Mở quy tắc riêng về pipeline dùng chung, dữ liệu eval bất biến, model-off và điều kiện Publish. | [AGENTS](../../AGENTS.md) | Chờ chọn dòng khi diễn tập |
| W3.2 | 2 | — | Vỹ → Phúc | **Quy tắc sau sự cố**. Đối chiếu sự cố sai checkout và công bố remote với commit thêm quy tắc kiểm nhánh, quyền và worktree. | [T05-I01](../evidence/PA02/T05/AI-LOG.md#t05-i01) · [T05-I02](../evidence/PA02/T05/AI-LOG.md#t05-i02) · [444add2](https://github.com/2609-AWAD-23-3/leetkob/commit/444add2) | Chờ mở diff của AGENTS |
| W3.3 | 2 | — | Vỹ → Phúc | **Lần áp dụng sau đó**. Chỉ dòng kiểm checkout. T10 phát hiện T09 đang dùng chung, tạo worktree riêng và bỏ upstream để tránh push nhầm. | [PA03-T10](../evidence/PA03/T10/AI-LOG.md) · [8d2c628](https://github.com/2609-AWAD-23-3/leetkob/commit/8d2c628) | Khi diễn tập, mở dòng 8 trong log T10 |

## W4 · Quyết định do người giữ · 6 điểm

| Mã | Tối đa | Đề xuất | Chuẩn bị → kiểm | Điều kiện Full và cách trình diễn | Nguồn đối chiếu | Trạng thái và việc còn thiếu |
| --- | ---: | ---: | --- | --- | --- | --- |
| W4.1 | 2 | — | Vỹ → Phúc | **Quyết định có thật**. Chỉ lý do bác bản thử giới hạn trong một block và kết quả 18/20 → 20/20. | [Log P3](https://github.com/2609-AWAD-23-3/leetkob/blob/aa256ca/docs/evidence/PA05/T16/AI-LOG.md#L54-L59) · [Bản sửa](https://github.com/2609-AWAD-23-3/leetkob/commit/b09ff9b) | Mở log cùng diff khi diễn tập |
| W4.2 | 2 | — | Vỹ → Phúc | **Quyền quyết định của người**. Vượng duyệt phương án migration 0006 và định danh có kiểu trước triển khai. | [Quyết định](../evidence/PA03/T10/README.md) · [AI-LOG](../evidence/PA03/T10/AI-LOG.md) · [A2](https://github.com/2609-AWAD-23-3/leetkob/commit/f860a73) · [B3](https://github.com/2609-AWAD-23-3/leetkob/commit/706388a) | Vượng xác nhận A2/B3 |
| W4.3 | 2 | — | Vỹ → Phúc | **Việc chủ động không giao AI**. Vượng tự vô hiệu hóa key chấm PA04 để tránh ảnh hưởng CI và production. Tách thao tác quản trị khỏi phần AI hỗ trợ đối chiếu và làm tài liệu. | [Nhật ký Vượng](https://github.com/2609-AWAD-23-3/leetkob/blob/69cad3992d6ac0ee6e2fe1cdce58d1b8080334a3/docs/evidence/PA04/T08/AI-LOG.md#L111-L133) · [Kết quả #174](https://github.com/2609-AWAD-23-3/leetkob/issues/174#issuecomment-7880212286) · [Phạm vi #186](https://github.com/2609-AWAD-23-3/leetkob/pull/186) | 0/2 trên [d93281d](https://github.com/2609-AWAD-23-3/leetkob/blob/d93281d1400bfeb40a0b22dfabe88bc320c56c60/docs/evidence/PA04/T08/AI-LOG.md), thiếu mục 28/12 |
