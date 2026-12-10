# Security, model và chi phí

> Chuyển nguyên văn từ README gốc (bản PA04) khi làm mới README. Số liệu chi phí PA05 xem [PA5.md](../../PA5.md).

[AGENTS.md](../../AGENTS.md) là rules file; [permissions](../security/permissions.md) chia allowed / ask first / never. Không secrets trong sandbox/prompt/log, không model thật trong unit tests, không sửa tests/eval/labels chỉ để xanh. Sandbox: 9 minimums của brief, mỗi minimum một bài tấn công ([evidence T05](../evidence/PA03/T05/README.md)).

## Model và chi phí

Model: `claude-haiku-5-5` (Anthropic Claude API, gọi trực tiếp; [ADR 0001](../architecture/decisions/0001-host-model-and-spending-cap.md)). Giá $0.10 / 1M token input, $0.50 / 1M token output. Mỗi bài nộp Accepted có ít nhất một constraint semantic mà hard rules chưa quyết thì gọi model **một lần** cho mọi constraint semantic đó; bài không Accepted hoặc chỉ có constraint ban-list thì không gọi. Output qua schema check và timeout; sai schema hoặc timeout thành `unsure`. Spending cap: workspace $5/tháng, Auto-reload tắt ([evidence T02](../evidence/PA03/T02/README.md)).

Chi phí một lab 80 bài nộp, tính từ dev run thật ([evidence T10](../evidence/PA03/T10/README.md#6-dev-run-model-thật-23112026)):

- Dev run: 39 call, 64 725 token input và 5 369 token output, tổng $0.009157 (cộng `costUsd` từng call trong `call-log.jsonl`).
- Trung bình một call: $0.009157 / 39 ≈ $0.000235 (≈ 1 660 token input, 138 token output).
- Lab 80 bài, giả định cả 80 bài đều Accepted và đều gọi model một lần: 80 × $0.000235 ≈ **$0.019**.
- Độ nhạy: bài dài gấp đôi (≈ 3 300 input, 280 output mỗi call) thì 80 × (3 300 × 0.10 + 280 × 0.50) / 1e6 ≈ $0.038; mỗi job retry thêm một lần thì nhân tối đa 2. Lượt đo riêng của T08 (2 call, $0.0154/lab) cùng bậc độ lớn ([evidence T08](../evidence/PA03/T08/README.md#9-phép-tính-chi-phí-một-lab-80-bài)).

Call bị timeout được ghi chi phí 0 trong call log dù provider có thể vẫn tính tiền. Từ PA04 mỗi lab có cost cap (`modelCostCapUsd`, worker áp dụng; checker CLI không áp): chạm cap thì constraint còn lại thành `unsure`/`cost_cap` kèm lý do cho TA. Một CI run `eval-gate` tốn khoảng $0.019 ([PA4.md](../../PA4.md) mục 2).

