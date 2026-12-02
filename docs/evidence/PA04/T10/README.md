# Evidence PA04-T10 — Ba lần chạy lặp trên commit nộp

**Thực hiện:** Vỹ · **Reviewer:** Phúc · **Issue:** #63.

## Lần chạy

- Commit: `develop` `38e3fe986bbe4d37e0c7584d12774b86456870d3`, working tree sạch (`git status --porcelain` rỗng), build bằng `npm run build`. Các commit sau đó tới tag `pa4` chỉ đổi tài liệu (`*.md`, `docs/`), không đổi `src/`, `leetkob-eval/` hay `eval-cases/`.
- Node `v24.14.0` (thấp hơn `engines` `>=24.22.1` của `package.json`; kết quả khớp job `eval-gate` chạy Node `24.x` trên cùng commit, CI #46836686566, nên không chạy lại), Windows 11, model thật `anthropic claude-haiku-5-5`, key đọc từ `.env` bằng `node --env-file=.env` (không in, không ghi giá trị key).
- Lệnh mỗi lần, giống job `eval-gate`:

```sh
node --env-file=.env dist/cli/checker.js <dataset> --out <out>/run<i>/<dataset>/predictions.jsonl --call-log <out>/run<i>/<dataset>/call-log.jsonl
node leetkob-eval/eval.mjs --data <dataset> --predictions <out>/run<i>/<dataset>/predictions.jsonl --json <out>/run<i>/<dataset>/eval-summary.json
```

- Mỗi thư mục `run{1,2,3}/{leetkob-eval,eval-cases}/` có `predictions.jsonl`, `call-log.jsonl`, `eval-summary.json`, `eval-report.txt` (kèm exit code của `eval.mjs`), `checker-stderr.txt`. Đường dẫn máy local thay bằng `<repo>` và `<out>`.

## Kết quả

| Lần | Dataset | Trừ oan | Recall | Unsure | `eval.mjs` | Calls (ok, có `req_…`) | Tokens (in / out) | Chi phí |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| 1 | `leetkob-eval` | 0 | 97.3% (36/37) | 1.0% (1/102) | PASS (exit 0) | 39 (39) | 68 703 / 6 452 | $0.010096 |
| 2 | `leetkob-eval` | 0 | 97.3% (36/37) | 1.0% (1/102) | PASS (exit 0) | 39 (39) | 68 703 / 6 045 | $0.009893 |
| 3 | `leetkob-eval` | 0 | 100.0% (37/37) | 0.0% (0/102) | PASS (exit 0) | 39 (39) | 68 703 / 6 658 | $0.010199 |
| 1 | `eval-cases` | 0 | 95.5% (21/22) | 0.0% (0/72) | PASS (exit 0) | 32 (32) | 56 466 / 7 801 | $0.009547 |
| 2 | `eval-cases` | 0 | 95.5% (21/22) | 0.0% (0/72) | PASS (exit 0) | 32 (32) | 56 466 / 8 049 | $0.009671 |
| 3 | `eval-cases` | 0 | 95.5% (21/22) | 0.0% (0/72) | PASS (exit 0) | 32 (32) | 56 466 / 6 929 | $0.009111 |

- Dev set (102 cặp): 1/102 cặp đổi verdict, `dynamic-array/s05` C2 `unsure → unsure → violation` (label `violation`). Không cặp nào đổi giữa `pass` và `violation`. Recall 97.3%–100%, unsure 0%–1.0%.
- Case riêng (72 cặp): 0/72 cặp đổi verdict. Recall 95.5% cả ba lần, unsure 0%. Cặp bỏ sót duy nhất là `digit-sum/s07` C1 (gọi `accumulate` qua ADL, hard rule trả `pass`; giới hạn đã ghi ở [T06](../T06/README.md)).
- Chi phí một lần chạy cả hai bộ: $0.019643, $0.019564, $0.019310 (71 call). Tổng ba lần: $0.058517.

So sánh: CI run [#46836686566](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/46836686566) của `eval-gate` trên cùng commit `38e3fe9`: dev set 0 trừ oan, recall 100%; case riêng 0 trừ oan, recall 95.5%; 71 call, $0.019367.
