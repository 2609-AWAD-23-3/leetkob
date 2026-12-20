# PA05-T16 — Recall của checker và kiểm tra bằng chứng

Ngày 20/12/2026 · [Kế hoạch T16](../../../plans/PA05.md#t16--cải-thiện-recall-của-checker-cho-lời-gọi-thư-viện-c-và-nhánh-thoát-sớm) · [Issue #177](https://github.com/2609-AWAD-23-3/leetkob/issues/177) · [PR #178](https://github.com/2609-AWAD-23-3/leetkob/pull/178) · [AI-LOG](AI-LOG.md)

**Ba lượt liên tiếp tại `03b15b8060e3158290545cd301800f87ffc185d5` đều đạt mục tiêu T16.** Mỗi lượt bắt đúng 36/37 vi phạm trên dev (97,30%) và 26/26 trên bộ riêng (100%), với 1/102 `unsure` trên dev, 0/84 trên bộ riêng và 0 trừ oan. Trước sửa, `53e9c38` đạt 35/37 và 23/26 trên cùng dữ liệu. Chi phí trung bình cho cả hai bộ tăng từ 0,020623 lên 0,024729 USD/lượt.

Ba lượt tại `7ffc305` cũng từng đạt. Khi chạy lại cùng checker sau commit tài liệu `627ff97`, lượt 3 bị chặn vì trừ oan một ca hợp lệ trên dev. Ca này được cho qua trong cả ba lượt sau sửa, nhưng vẫn có nguy cơ tái diễn.

Nhóm chỉ có hai bộ nội bộ. Số đo held-out PA04 do giảng viên cung cấp (recall 93,2%, unsure 1,6%, 0 trừ oan) là lý do mở task. Chưa có phép đo mới trên held-out.

## Từ lỗi đến đối chứng

Trên ba lượt của [PR release #172](https://github.com/2609-AWAD-23-3/leetkob/pull/172), hard rule luôn cho qua lời gọi `accumulate` ở dòng 11 của **case riêng** `digit-sum/s07`, C1. C++ tìm được thuật toán chuẩn qua namespace liên quan đến kiểu đối số (argument-dependent lookup, ADL), dù tên hàm thiếu tiền tố `std::`. Nhánh này do hard rule xử lý nên sửa prompt không giải quyết được.

Lỗi thứ hai nằm ở C3 của **case riêng** `rotate-array/s04`. Hai lượt đầu có bằng chứng hợp lệ. Lượt cuối model mô tả đúng nhánh thoát sớm bỏ qua giải phóng bộ nhớ ở dòng 25, nhưng trả `violation` với danh sách bằng chứng rỗng. G2 chuyển thành `unsure` với nguyên nhân `evidence_mismatch`. Hai lần `unsure` trên dev trong ba lượt cũ đều là `model_unsure`, tức model tự chọn chưa đủ căn cứ.

### Chốt dữ liệu trước khi sửa

Tại `53e9c38`, thêm 8 lời giải và 12 nhãn vào [bộ riêng](../../../../eval-cases/), từ 32 lời giải, 72 cặp, 22 vi phạm lên 40 lời giải, 84 cặp, 26 vi phạm. Giữ nguyên nhãn cũ và bộ dev. Bảng dưới đây chỉ nêu các ca riêng mới.

| Ca riêng                  | Đối chứng và kết quả mong đợi                                                                                                                  |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `mirror-label/s01`, `s02` | Gọi gián tiếp qua ADL. Bắt `std::reverse` dòng 9 và `std::reverse_copy` dòng 11, kể cả đối số đầu ra dùng `std::back_inserter`.                |
| `mirror-label/s03`–`s05`  | Lần lượt gọi overload do người dùng định nghĩa, lambda cục bộ và hàm trong namespace riêng. Cả ba phải qua.                                    |
| `mirror-label/s06`        | Lời gọi có tiền tố `std::` bị bắt ở dòng 9 cả trước và sau sửa.                                                                                |
| `rotate-array/s09`, `s10` | Cùng qua C1 và C2. Với C3, khi `n == 1`, `s09` thoát ở dòng 13 trước khi giải phóng mảng, `s10` giải phóng trước khi thoát. Chỉ `s09` vi phạm. |

Kiểm đích gọi của sáu ca `mirror-label` trong sandbox bằng `g++ -std=c++17 -O0 -S -x c++ -o - -` rồi đọc tên hàm qua `c++filt` (exit 0). Kết quả khớp ba lời gọi chuẩn và ba đối chứng hợp lệ. Kiểm đầu ra chương trình riêng bằng sandbox vì đúng đầu ra vẫn có thể vi phạm ràng buộc.

### ADL và năm ca trừ oan ngoài bộ đo

Tại `2540158`, [logic ADL](../../../../src/pipeline/hard-rules/adl.ts) kiểm tra kiểu container cục bộ, cặp iterator của cùng đối tượng và đối số phụ. Chỉ suy ra thuật toán được hỗ trợ trên iterator chuẩn của `std::string`, một số `std::vector` và `std::deque` trên libstdc++. Kiểm tra khai báo có thể che tên trước khi báo vi phạm tại dòng gọi.

Tại `2540158`, hai bộ đo không ghi nhận trừ oan. Lead thử riêng `checkBanList` với `std::reverse` và tìm thấy **năm ca hợp lệ bị báo nhầm**. Lead biên dịch chung năm ca và các đối chứng trong một lần chạy `g++ -std=c++17 -O0 -S` (exit 0), đọc đích gọi trong mã assembly và kiểm lại checker sau sửa.

| Ca  | Đích gọi thật và nguyên nhân                                                                              | Sửa       |
| --- | --------------------------------------------------------------------------------------------------------- | --------- |
| 1   | Biến phần tử trong vòng lặp range-for che chuỗi ngoài. Iterator của `app::Buffer` dẫn đến `app::reverse`. | `311c6cb` |
| 2   | Biến `app::Buffer` trong phần khởi tạo của `if` che chuỗi ngoài trong các nhánh.                          | `311c6cb` |
| 3   | Biến `app::Buffer` trong phần khởi tạo của `for` che chuỗi ngoài trong thân vòng lặp.                     | `311c6cb` |
| 4   | Namespace `ex` mở lại vẫn thấy `using tools::reverse` của lần mở trước.                                   | `552b160` |
| 5   | Trong `ex::inner`, overload không phải template ở namespace cha `ex` được chọn.                           | `552b160` |

[Phân tích phạm vi](../../../../src/pipeline/hard-rules/scopes.ts) theo biến tới hết câu lệnh, kể cả `else` và thân không có ngoặc. Sau đó tên bên ngoài có hiệu lực lại. Namespace được tra theo đường dẫn đầy đủ, thứ tự khai báo và các cấp cha. Đối chứng vẫn bắt lời gọi chuẩn ngoài phạm vi bị che. Phân tích token chưa giải được mọi alias, overload, kiểu người dùng hay import mơ hồ. Khi thiếu căn cứ về nguồn iterator vẫn có thể bỏ sót.

### Đường thực thi, G2 và giới hạn định lượng

- `7cd1d82` yêu cầu xét đường đi khả thi, kể cả thoát sớm, hàm phụ và destructor có thể thực hiện bước cần kiểm tra.
- `e367c80` yêu cầu trích ít nhất một dòng code đúng số và nguyên văn cho mỗi `violation`. Khi bỏ qua một bước, trích nhánh hoặc lệnh thoát. Cùng một lý do trong test, thiếu dòng vẫn cho `unsure/evidence_mismatch`, có dòng thoát hợp lệ thì giữ `violation`. G2 không thay đổi.
- `7ffc305` yêu cầu xác định đại lượng và phạm vi, tính cả khởi tạo, số vòng và lời gọi hàm phụ. Vi phạm cần chứng minh hoặc phản ví dụ với đầu vào hợp lệ và dòng làm bằng chứng. Ví dụ cảm biến trong test có `1 + 2n` lần đọc. Với `n = 3`, tổng 7 vượt giới hạn 6 cho cả đợt, từng vòng vẫn đúng giới hạn 2. Đơn vị đếm không rõ thì chọn `unsure`.

[Kiểm thử evaluator](../../../../tests/unit/model-evaluate.test.mjs) thu cả system và user prompt thực gửi tới client giả, rồi kiểm tra kết quả sau G2. Test xác nhận [hướng dẫn](../../../../src/pipeline/model/prompt.ts) và xử lý phản hồi. Mức tuân thủ của model thật được đo riêng qua CI.

## Kết quả CI với model thật

Mỗi dòng là một bộ trong một lượt. Dev là `leetkob-eval`, riêng là `eval-cases`. Recall tính số vi phạm bắt đúng có bằng chứng hợp lệ trên tổng vi phạm. Unsure tính trên tất cả cặp lời giải và ràng buộc. T16 yêu cầu mỗi dòng đạt recall ≥ 95%, 0 trừ oan và unsure ≤ 20%. [Eval gate](../../../../leetkob-eval/eval.mjs) dùng ngưỡng recall ≥ 90%, hai ngưỡng còn lại giống T16.

Cột ID đếm bản ghi `model_call` có `requestId` của provider trên tổng lượt gọi. USD là tổng `costUsd`. Độ trễ tính trên `latencyMs` của từng lượt gọi, lấy trung bình cộng và p95 theo nearest-rank (sắp tăng dần, lấy vị trí `ceil(0,95 × N)`, đếm từ 1). Exit là mã của `eval.mjs` cho từng bộ.

### Lịch sử trên bộ riêng 72 cặp

| SHA · lượt CI                                                                 | Bộ    | Bắt đúng · recall | Unsure | Trừ oan | Có ID / gọi |      USD |  TB / p95 (ms) | Exit eval |
| ----------------------------------------------------------------------------- | ----- | ----------------: | -----: | ------: | ----------: | -------: | -------------: | --------: |
| [c7d37f2](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/49967975675) | Dev   |    36/37 · 97,30% |  1/102 |       0 |       39/39 | 0,010003 | 1432,03 / 2583 |         0 |
| [c7d37f2](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/49967975675) | Riêng |    21/22 · 95,45% |   0/72 |       0 |       32/32 | 0,009797 | 1883,97 / 3791 |         0 |
| [be99ef8](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50258316050) | Dev   |      37/37 · 100% |  0/102 |       0 |       39/39 | 0,010087 | 1382,41 / 2363 |         0 |
| [be99ef8](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50258316050) | Riêng |    21/22 · 95,45% |   0/72 |       0 |       32/32 | 0,009629 | 1592,59 / 3513 |         0 |
| [5f79e24](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50263569846) | Dev   |    36/37 · 97,30% |  1/102 |       0 |       39/39 | 0,010477 | 1377,92 / 3924 |         0 |
| [5f79e24](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50263569846) | Riêng |    20/22 · 90,91% |   1/72 |       0 |       32/32 | 0,009887 | 1576,59 / 3318 |         0 |

Ba SHA khác nhau giúp chẩn đoán ban đầu. Tại `f85d535` trước khi thêm case, chấm lại sáu bộ predictions đã tải từ CI, cả sáu summary khớp SHA-256 và 213/213 lượt gọi có ID. Không dùng mẫu số 22 để đo mức cải thiện trên bộ mở rộng.

### Cùng 84 cặp trước sửa và sau ADL

| SHA · lượt CI                                                                 | Bộ    | Bắt đúng · recall | Unsure | Trừ oan | Có ID / gọi |      USD |  TB / p95 (ms) | Exit eval |
| ----------------------------------------------------------------------------- | ----- | ----------------: | -----: | ------: | ----------: | -------: | -------------: | --------: |
| [53e9c38](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50522760908) | Dev   |    35/37 · 94,59% |  2/102 |       0 |       39/39 | 0,010227 | 1323,82 / 3870 |         0 |
| [53e9c38](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50522760908) | Riêng |    23/26 · 88,46% |   0/84 |       0 |       34/34 | 0,010396 | 1569,65 / 3493 |     **1** |
| [552b160](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50524111776) | Dev   |    36/37 · 97,30% |  1/102 |       0 |       39/39 | 0,010024 | 1206,23 / 3109 |         0 |
| [552b160](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50524111776) | Riêng |      26/26 · 100% |   0/84 |       0 |       34/34 | 0,010612 | 1680,59 / 3705 |         0 |

Tại `53e9c38`, gate đỏ do bỏ sót đúng ba ca ADL trên bộ riêng. Dev có một `model_unsure` và một `evidence_mismatch`. Tại `552b160`, cả ba ca ADL đã có bằng chứng đúng. Đây là một lượt trung gian, tổng 0,020636 USD.

### Sau sửa đường thoát và yêu cầu bằng chứng

| SHA · lượt CI                                                                                | Bộ    | Bắt đúng · recall | Unsure | Trừ oan | Có ID / gọi |      USD |  TB / p95 (ms) | Exit eval |
| -------------------------------------------------------------------------------------------- | ----- | ----------------: | -----: | ------: | ----------: | -------: | -------------: | --------: |
| [e367c80 · 1](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50524580344/attempts/1) | Dev   |    35/37 · 94,59% |  2/102 |       0 |       39/39 | 0,010948 | 1356,23 / 4123 |         0 |
| [e367c80 · 1](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50524580344/attempts/1) | Riêng |      26/26 · 100% |   0/84 |       0 |       34/34 | 0,010428 | 1578,47 / 3432 |         0 |
| [e367c80 · 2](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50524580344/attempts/2) | Dev   |      37/37 · 100% |  0/102 |       0 |       39/39 | 0,010757 | 1287,36 / 3490 |         0 |
| [e367c80 · 2](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50524580344/attempts/2) | Riêng |      26/26 · 100% |   0/84 |       0 |       34/34 | 0,010477 | 1531,26 / 3195 |         0 |
| [e367c80 · 3](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50524580344/attempts/3) | Dev   |    36/37 · 97,30% |  1/102 |       0 |       39/39 | 0,010891 | 1322,92 / 3994 |         0 |
| [e367c80 · 3](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50524580344/attempts/3) | Riêng |      26/26 · 100% |   0/84 |       0 |       34/34 | 0,010412 | 1526,26 / 3277 |         0 |

Cả ba lượt qua CI. **Lượt 1 chưa đạt T16** vì dev cần ít nhất 36/37. Cả ba lần `unsure` đều do model. Tổng 219/219 lượt gọi có ID, chi phí 0,063913 USD.

### Sau bổ sung cách kiểm giới hạn định lượng

| SHA · lượt CI                                                                                | Bộ    | Bắt đúng · recall | Unsure | Trừ oan | Có ID / gọi |      USD |  TB / p95 (ms) | Exit eval |
| -------------------------------------------------------------------------------------------- | ----- | ----------------: | -----: | ------: | ----------: | -------: | -------------: | --------: |
| [7ffc305 · 1](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50525529830/attempts/1) | Dev   |      37/37 · 100% |  0/102 |       0 |       39/39 | 0,011367 | 1291,23 / 2428 |         0 |
| [7ffc305 · 1](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50525529830/attempts/1) | Riêng |      26/26 · 100% |   0/84 |       0 |       34/34 | 0,011779 | 1740,03 / 4421 |         0 |
| [7ffc305 · 2](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50525529830/attempts/2) | Dev   |    36/37 · 97,30% |  1/102 |       0 |       39/39 | 0,011649 | 1389,08 / 3903 |         0 |
| [7ffc305 · 2](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50525529830/attempts/2) | Riêng |      26/26 · 100% |   0/84 |       0 |       34/34 | 0,011612 | 1754,26 / 3556 |         0 |
| [7ffc305 · 3](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50525529830/attempts/3) | Dev   |    36/37 · 97,30% |  1/102 |       0 |       39/39 | 0,011447 | 1325,08 / 3245 |         0 |
| [7ffc305 · 3](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50525529830/attempts/3) | Riêng |      26/26 · 100% |   0/84 |       0 |       34/34 | 0,011667 | 1722,09 / 3339 |         0 |

Tổng 219/219 lượt gọi có ID, chi phí 0,069521 USD, trung bình 0,023174 USD/lượt so với 0,020623 USD ở mốc trước sửa trên cùng dữ liệu. Chi phí tăng dù giữ nguyên model và ngân sách. Ba lượt cho thấy kết quả vẫn dao động trên dev. Chưa đủ dữ liệu để quy thay đổi của từng lần gọi riêng cho một câu trong prompt.

### Kiểm lại cùng checker sau commit tài liệu

| SHA · lượt CI                                                                                | Bộ    | Bắt đúng · recall | Unsure | Trừ oan | Có ID / gọi |      USD |  TB / p95 (ms) | Exit eval |
| -------------------------------------------------------------------------------------------- | ----- | ----------------: | -----: | ------: | ----------: | -------: | -------------: | --------: |
| [627ff97 · 1](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50526881612/attempts/1) | Dev   |      37/37 · 100% |  0/102 |       0 |       39/39 | 0,011193 | 1257,92 / 2785 |         0 |
| [627ff97 · 1](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50526881612/attempts/1) | Riêng |      26/26 · 100% |   0/84 |       0 |       34/34 | 0,011788 | 1738,97 / 3886 |         0 |
| [627ff97 · 2](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50526881612/attempts/2) | Dev   |      37/37 · 100% |  0/102 |       0 |       39/39 | 0,011424 | 1292,54 / 3908 |         0 |
| [627ff97 · 2](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50526881612/attempts/2) | Riêng |      26/26 · 100% |   0/84 |       0 |       34/34 | 0,012111 | 1838,76 / 3829 |         0 |
| [627ff97 · 3](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50526881612/attempts/3) | Dev   |      37/37 · 100% |  0/102 |   **1** |       39/39 | 0,011383 | 1322,72 / 3321 |     **1** |
| [627ff97 · 3](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50526881612/attempts/3) | Riêng |         Chưa chạy |      — |       — |           — |        — |              — |         — |

`627ff97` chỉ thay tài liệu. Lượt 3 bắt đủ 37 vi phạm nhưng cũng kết luận sai một ca hợp lệ trên dev. **Eval exit 1 vì trừ oan**, workflow dừng trước bước chạy bộ riêng. Năm bộ đã chạy có 185/185 lượt gọi kèm ID, tổng 0,057899 USD. Lượt 3 thiếu một bộ nên không dùng để tính chi phí trung bình của một lượt đủ hai bộ.

Ca liên quan đến yêu cầu thao tác tại chỗ, từng bị trừ oan ở PA03. Cả ba lượt `7ffc305` và hai lượt đầu `627ff97` đều trả `pass`. Có lượt `pass` trích cùng dòng với lượt `violation`. Log không lưu `reason` của kết luận vi phạm nên chưa xác định được vì sao model đổi quyết định. G2 kiểm được dòng trích có khớp với mã, nhưng chỉ khớp dòng chưa đủ chứng minh hành vi sai.

### Sau sửa cách đánh giá hành vi tại `03b15b8`

Prompt yêu cầu lần theo đối tượng thực sự được đọc và ghi qua tham chiếu và lời gọi, xét ngữ nghĩa thư viện chuẩn C++ và phân biệt lệnh cấm API với yêu cầu về hành vi. Với thao tác tại chỗ, model cần phân biệt biến tạm và đầu ra với bản sao riêng, chỉ kết luận dùng bộ nhớ phụ bị cấm khi có bằng chứng. Phần `reason` phải giải thích vì sao dòng trích chứng minh vi phạm. Nếu chưa rõ tác động thì chọn `unsure`. Bản sửa giữ nguyên G2, model, dữ liệu, nhãn và ngưỡng CI.

| SHA · lượt CI                                                                                | Bộ    | Bắt đúng · recall | Unsure | Trừ oan | Có ID / gọi |      USD |  TB / p95 (ms) | Exit eval |
| -------------------------------------------------------------------------------------------- | ----- | ----------------: | -----: | ------: | ----------: | -------: | -------------: | --------: |
| [03b15b8 · 1](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50527867616/attempts/1) | Dev   |    36/37 · 97,30% |  1/102 |       0 |       39/39 | 0,012134 | 1317,28 / 2832 |         0 |
| [03b15b8 · 1](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50527867616/attempts/1) | Riêng |      26/26 · 100% |   0/84 |       0 |       34/34 | 0,012703 | 1783,94 / 3722 |         0 |
| [03b15b8 · 2](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50527867616/attempts/2) | Dev   |    36/37 · 97,30% |  1/102 |       0 |       39/39 | 0,012191 | 1274,87 / 2736 |         0 |
| [03b15b8 · 2](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50527867616/attempts/2) | Riêng |      26/26 · 100% |   0/84 |       0 |       34/34 | 0,012585 | 1695,62 / 3679 |         0 |
| [03b15b8 · 3](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50527867616/attempts/3) | Dev   |    36/37 · 97,30% |  1/102 |       0 |       39/39 | 0,012412 | 1322,05 / 4238 |         0 |
| [03b15b8 · 3](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50527867616/attempts/3) | Riêng |      26/26 · 100% |   0/84 |       0 |       34/34 | 0,012162 | 1746,06 / 3943 |         0 |

Ca từng bị trừ oan nhận `pass` ở cả ba lượt. Mỗi lượt có một `model_unsure` trên dev. Tổng 219/219 lượt gọi có ID, chi phí 0,074187 USD. Trung bình 0,024729 USD cho mỗi lượt đủ hai bộ, tăng khoảng 19,9% so với 0,020623 USD ở `53e9c38`. Đây là chi phí eval, tách riêng với chi phí một lab trên hệ thống triển khai. Kết quả đã biến động ngay cả khi checker giữ nguyên, nên ba lượt này chưa chứng minh bản sửa loại bỏ hoàn toàn nguy cơ trừ oan.

## Cách kiểm lại

### Artifact và lệnh chấm

[Workflow CI](../../../../.github/workflows/ci.yml) tạo predictions mới ở từng lượt với `MODEL_OFF=0`. Lệnh checker dùng cùng mẫu như bên dưới. Với các mốc từ `53e9c38`, lead đã kiểm digest SHA-256 của artifact và chấm lại từng bộ đã chạy bằng `eval.mjs`. Các summary khớp từng byte, kể cả hai kết quả exit 1 ở bộ riêng tại `53e9c38` và dev tại `627ff97`. Nguồn số liệu là [#177](https://github.com/2609-AWAD-23-3/leetkob/issues/177), [#178](https://github.com/2609-AWAD-23-3/leetkob/pull/178) và đối chiếu của lead cho lượt `552b160`. Các link trong bảng trỏ tới đúng run hoặc attempt.

Để chấm lại mà không gọi model, dùng checkout có đúng bộ nhãn, lấy artifact `eval-gate-results` đúng lượt và giải nén vào thư mục riêng `DIR`. Với run chỉ có một lượt, dùng `gh run download RUN_ID -n eval-gate-results -D DIR`. Với run chạy lại, đối chiếu số attempt, ID và digest artifact trước khi dùng. Không ghép predictions của các lượt. Chạy lệnh tương ứng với từng bộ có predictions (chỉ dev ở lượt 3 của `627ff97`), đối chiếu từng file `recheck` với `summary` cùng tiền tố bằng SHA-256.

```sh
node leetkob-eval/eval.mjs --data leetkob-eval --predictions DIR/dev-predictions.jsonl --json DIR/dev-recheck.json
node leetkob-eval/eval.mjs --data eval-cases --predictions DIR/own-predictions.jsonl --json DIR/own-recheck.json
```

### Tách hard rule khỏi model

Thay `DATA` bằng tên bộ, chọn đường dẫn kết quả riêng cho từng lượt. Lệnh local sau dùng cú pháp shell POSIX.

```sh
MODEL_OFF=1 node dist/cli/checker.js DATA --out FILE --call-log LOG
node leetkob-eval/eval.mjs --data DATA --predictions FILE --json SUMMARY
```

| SHA                  | Bộ    | Vi phạm hard bắt đúng | Recall toàn bộ | Unsure | Trừ oan | Exit checker / eval |
| -------------------- | ----- | --------------------: | -------------: | -----: | ------: | ------------------: |
| `53e9c38`            | Riêng |                   5/8 |           5/26 |  44/84 |       0 |               0 / 1 |
| `2540158`, `552b160` | Riêng |                   8/8 |           8/26 |  44/84 |       0 |               0 / 1 |
| `2540158`, `552b160` | Dev   |                 15/15 |          15/37 | 47/102 |       0 |               0 / 1 |

Không gọi model trong phép thử này nên toàn bộ phần ngữ nghĩa là `unsure`. Tại `2540158` và `552b160`, đúng 40/40 cặp hard của bộ riêng và 55/55 của dev, kể cả bằng chứng. Hai bản cho predictions giống nhau từng byte trên hai bộ. So với `53e9c38`, chỉ ba dự đoán ADL của bộ riêng đổi từ `pass` sang `violation`.

### Regression test đỏ rồi xanh

Dùng Node 24.22.1, npm 11.9.0. Để tái hiện pha đỏ, giữ test mới trên mã trước sửa, build lại, rồi chạy đúng bộ lọc. Pha xanh chạy với mã đã sửa. Số ca tăng khi bổ sung đối chứng. Với [test ban-list](../../../../tests/unit/hard-rules-ban-list.test.mjs), kỳ vọng cũ ghi nhận giới hạn đã biết của `sort` trên iterator của vector được đổi từ `pass` thành `violation` bắt buộc đúng dòng 5.

```sh
npm run build
node --test --test-name-pattern='PATTERN' tests/unit/hard-rules-ban-list.test.mjs
node --test --test-name-pattern='PATTERN' tests/unit/model-evaluate.test.mjs
```

| File test · PATTERN                                   | Trước sửa (exit 1)                                                                      | Sau sửa (exit 0)    |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------- |
| ban-list · `ADL:`                                     | `53e9c38` lỗi 3/9. Kiểm thêm namespace ngầm, thành viên kế thừa và lambda còn lỗi 3/13. | `2540158` đạt 15/15 |
| ban-list · `ADL control:`                             | `2540158` lỗi 9/10. Còn lỗi 2/12 khi thêm `if constexpr` và khai báo nhiều biến.        | `311c6cb` đạt 12/12 |
| ban-list · `ADL namespace:`                           | `311c6cb` lỗi 6/7                                                                       | `552b160` đạt 8/8   |
| model-evaluate · `prompt: check reachable paths`      | `552b160` lỗi 1/1                                                                       | `7cd1d82` đạt 1/1   |
| model-evaluate · `G2 prompt: require`                 | `7cd1d82` lỗi 1/1                                                                       | `e367c80` đạt 1/1   |
| model-evaluate · `prompt: derive quantitative bounds` | `e367c80` lỗi 1/1                                                                       | `7ffc305` đạt 1/1   |
| model-evaluate · `prompt: distinguish in-place`       | `627ff97` lỗi 1/1                                                                       | `03b15b8` đạt 1/1   |

Test mới dùng dữ liệu cảm biến tự tạo ngoài hai bộ đo. Cùng một lệnh thay giá trị được áp dụng qua tham chiếu tới dãy gốc (`pass`), trên bản sao riêng (`violation`, trích cả dòng sao chép và dòng thay giá trị) hoặc trên vùng nhớ chưa rõ nguồn (`unsure`). Test đỏ vì prompt cũ thiếu yêu cầu theo dõi đối tượng đọc và ghi. Test xanh xác nhận nội dung gửi tới client và cách evaluator xử lý ba phản hồi dựng sẵn. Chỉ CI với model thật mới kiểm tra được model sẽ chọn kết luận nào.

Kiểm tra G2 bằng `node --import HOOK --test --test-name-pattern='G2 prompt: require' tests/unit/model-evaluate.test.mjs`. Hook `node:module.registerHooks` chỉ thay điều kiện chặn `violation` có evidence rỗng bằng `false` trong bản nạp vào bộ nhớ của `dist/pipeline/model/schema.js`. Test nhận `violation` thay vì `unsure`, exit 1. Bỏ hook, test exit 0. Không thay guardrail trong repo.

### Kiểm tra bổ sung tại máy làm việc

- Đợt thêm case, `npm run build` lần đầu exit 1 vì thiếu `exceljs`. `npm ci --ignore-scripts` rồi build lại đều exit 0. `node --test tests/unit/eval-cases.test.mjs tests/integration/checker-eval.test.mjs` đạt 6/6, exit 0.
- `node scripts/verify-eval-cases.mjs eval-cases` lần đầu exit 1 khi chạy cùng `npm test`, TLE ở test 04 của `mirror-label/s03` và test 02 của `s04`. Chạy riêng không thay dữ liệu hay giới hạn đạt 40/40, exit 0.
- `node --test "tests/unit/hard-rules*.test.mjs" tests/integration/checker-eval.test.mjs` đạt 196/196 tại `311c6cb`, 204/204 tại `552b160`, exit 0.
- `node --test tests/unit/model-evaluate.test.mjs tests/unit/model-schema.test.mjs` đạt 108/108, 109/109, 110/110 và 111/111 lần lượt tại `7cd1d82`, `e367c80`, `7ffc305`, `03b15b8`, exit 0.

Từng mốc dưới đây đã chạy `npm run build`, `npm run lint`, `npm run type-check`, `npm run format-check -- '!prototype/**'`, `npm test` và `git diff --check` với exit 0 sau xử lý lỗi nêu trên. Thư mục prototype cục bộ nằm ngoài Git. PR ghi nhận kiểm format trên bản trích từ Git của `53e9c38` và `552b160`. Lead chạy `npm run format-check` không loại trừ thư mục nào trên từng bản `git archive` của `7ffc305`, `627ff97` và `03b15b8`, cả ba exit 0.

| Mốc       | npm test đạt | Bỏ qua |
| --------- | -----------: | -----: |
| `53e9c38` |          771 |      4 |
| `2540158` |          785 |      4 |
| `552b160` |          805 |      4 |
| `e367c80` |          807 |      4 |
| `7ffc305` |          808 |      4 |
| `03b15b8` |          809 |      4 |

### Kiểm tra phạm vi tên sau review #178

Sau [hai ca ban đầu](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6427140252) ở `f40d31c`, [lượt review tiếp theo](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428383099) phát hiện thêm hai dạng cú pháp. Để tái hiện, dùng test của từng commit sửa với mã ở commit cha, sau đó chạy lại trên commit sửa. Dùng Node 24.22.1, npm 11.19.1, `MODEL_OFF=1`, `npm run build` và `node --test --test-name-pattern='ADL shadow:' tests/unit/hard-rules-ban-list.test.mjs`.

- `af456b0` lỗi 2/8 (exit 1). Với `custom::Word &w(obj);`, checker trừ oan dòng 13 ngay cả khi có lời gọi chuẩn dòng 15. `76392f6` đạt 8/8 (exit 0), gồm hai đối chứng gọi `is_sorted` sau `&&` và `&`.
- `76392f6` lỗi 4/12 khi thêm test lambda (exit 1). Cả `-> decltype(void())` và `noexcept(true) -> decltype(void())` đều khiến checker trích nhầm dòng 7. `b2a4cae` đạt 12/12 (exit 0).
- Tại `b2a4cae`, chạy riêng `runHardRules` với C1 của `mirror-label` trên ba ví dụ và ba đối chứng (6/6, exit 0). Các lời gọi tự viết trả `pass` với evidence rỗng. Thêm lời gọi qua iterator chuỗi sau block hoặc lambda chỉ trả `violation` ở dòng 15 hoặc 11 tương ứng. Cả sáu kết luận đều từ hard rule.
- `node --test "tests/unit/hard-rules*.test.mjs" tests/unit/model-evaluate.test.mjs tests/unit/model-schema.test.mjs tests/integration/checker-eval.test.mjs` đạt 327/327. `npm test` đạt 821, bỏ qua 4. Build, lint, type-check, hai lệnh test và `git diff --check` đều exit 0. `npm run format-check` trong worktree ở `76392f6` exit 1 do 6 tệp `prototype/` ngoài Git. Chạy nguyên lệnh trên `git archive` của `b2a4cae` exit 0.

Nhận diện tham chiếu khởi tạo trực tiếp chỉ xét một biểu thức trong tối đa 64 token tính từ ngoặc mở. Chưa biên dịch riêng các biến thể C++ này. Các số đo ba lượt ở `03b15b8` chỉ áp dụng cho SHA đó.

### Phân biệt toán tử và tham chiếu sau review vòng ba

Tái hiện hai ví dụ của [Vượng](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428655642) bằng `runHardRules` trên `765766e`. Cả ba phép kiểm dưới đây đều đi qua hard rule, không gọi model.

| Tình huống                                               | Trước sửa           | Sau sửa tại `60ce0e4`     |
| -------------------------------------------------------- | ------------------- | ------------------------- |
| Cấm `std::stoi`, phép AND theo bit trong `return`        | `pass`              | `violation` dòng 6        |
| C1 của `mirror-label`, tham chiếu rvalue che chuỗi ngoài | `violation` dòng 13 | `pass`, không có evidence |
| Thêm lời gọi sau block                                   | Bắt dòng 13 và 15   | Chỉ bắt dòng 15           |

Sau mỗi lần `npm run build`, chạy `node --test --test-name-pattern='ADL shadow:' tests/unit/hard-rules-ban-list.test.mjs` với test mới trước và sau sửa.

- Trên `765766e` có 1/13 test lỗi (exit 1). `ef62505` kiểm tra ngữ cảnh trước cả tên kiểu có namespace, đạt 13/13 (exit 0).
- Thêm test tham chiếu rvalue và đối chứng AND logic trên `ef62505` có 2/16 test lỗi (exit 1). `60ce0e4` nhận cả `&` và `&&` khi khởi tạo trực tiếp, đạt 16/16 (exit 0).

Biên dịch riêng ba ví dụ trong sandbox bằng `g++ -std=c++17 -O0 -S -x c++ -o - -` (exit 0). Assembly xác nhận đích gọi lần lượt là `std::stoi`, `custom::reverse`, rồi cả `custom::reverse` và `std::reverse` ở đối chứng. Đây là kiểm tra tĩnh. Checker dựa trên token nên vẫn có giới hạn khi tên kiểu và tên giá trị có cùng dạng cú pháp.

Tại `60ce0e4`, lệnh test kết hợp hard rules, evaluator, schema và checker-eval ở trên đạt 331/331. `npm test` đạt 825, bỏ qua 4. Build, lint, type-check, hai lệnh test và `git diff --check` đều exit 0 trên Node 24.22.1 và npm 11.9.0.

## P3 về phép AND đứng riêng

[Vượng báo](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428722446) biểu thức `config::mask && stoi(x);` bị nhận nhầm là khai báo tham chiếu. Khi `mask = 7`, assembly có lệnh gọi `std::stoi`. [Ca tái hiện trên #177](https://github.com/2609-AWAD-23-3/leetkob/issues/177#issuecomment-7881878805) đã được đưa vào test ở `b09ff9b`.

- Dùng file test ở `b09ff9b` với mã nguồn `9e0aa69`, build bằng `tsc -p tsconfig.json` rồi chạy lệnh lọc `ADL shadow:` ở trên. Hai trong 20 test lỗi (exit 1). Checker bỏ lọt cả `&&` và `&` đứng riêng.
- Tại `b09ff9b`, `npm run build` và cùng lệnh test đạt 20/20 (exit 0). `runHardRules` bắt đúng dòng 6, giữ `pass` ở dòng 13 của hàm tự viết và chỉ bắt dòng 15 khi thêm lời gọi chuẩn sau block. Hai đối chứng mới kiểm tra tên bị che trong namespace lồng và bí danh trong namespace mở lại.
- Trên Node 24.22.1 và npm 11.9.0, nhóm hard rules, evaluator, schema và checker-eval đạt 335/335. `npm test` đạt 829, bỏ qua 4. Hai lệnh test, lint, type-check, `git diff --check` và `npm run format-check` trên bản `git archive` đều exit 0.

Checker chỉ dùng thông tin biến đã khai báo trong namespace trước vị trí xét, với kiểu dựng sẵn hoặc `auto` ngay trước tên và phép khởi tạo bằng `=` hoặc ngoặc nhọn. Các dạng kiểu và bí danh phức tạp vẫn có thể bị bỏ sót. Số đo ba lượt ở `03b15b8` thuộc bản trước sửa P3.

## Bàn giao và phần còn lại

Lead đã [bàn giao cho #176](https://github.com/2609-AWAD-23-3/leetkob/issues/176#issuecomment-7872921548) cả lượt đỏ ở `627ff97` và ba lượt tại `03b15b8`. Sau sửa P3, [CI của `aa256ca`](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50591602389) đạt 4/4. Riêng lượt này bắt đúng 37/37 trên dev và 26/26 trên bộ riêng, 0 trừ oan.

[Phúc](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428763353) và [Vượng](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428760073) duyệt `aa256ca`. Merge commit `8909ac2` giữ lịch sử test và bản sửa trên `develop`. Nhánh release [#172](https://github.com/2609-AWAD-23-3/leetkob/pull/172) nhận bản này tại `f9c6c85`. Xem [#177](https://github.com/2609-AWAD-23-3/leetkob/issues/177) để đối chiếu CI release. Khi đóng gói cần kiểm tra lại SHA của tag. Kết quả nội bộ không cho biết điểm held-out sau sửa.
