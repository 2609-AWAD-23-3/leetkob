# PA04-T06 — Số liệu trước và sau khi sửa checker

Case mới, label và phân tích lỗi: [README](README.md). Mọi lần chạy dùng model thật `anthropic claude-haiku-5-5`; mọi `model_call` có `outcome: ok` và request id `req_...`. File chạy ở [`runs/`](runs/) (đường dẫn máy local thay bằng `<repo>`, `<tmp>`).

Lệnh, chạy local giống job `eval-gate`:

```
npm run build
node dist/cli/checker.js <dataset> --out <tmp>/predictions.jsonl --call-log <tmp>/call-log.jsonl
node leetkob-eval/eval.mjs --data <dataset> --predictions <tmp>/predictions.jsonl --json <tmp>/eval-summary.json
```

## 1. Checker cũ trên case mới (gate đỏ)

Checker tại `develop` `1ce5eb5`, case riêng đã thêm 10 lời giải ([`runs/before/eval-cases/`](runs/before/eval-cases/)). `eval.mjs` exit 1:

| Dataset | Pairs | Trừ oan | Recall | Unsure | `eval.mjs` | Calls | Chi phí |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| `eval-cases` | 72 | **2** | 95.5% (21/22) | 0.0% | `FAIL (2 wrongful deduction(s))` | 32 | $0.009684 |

- Trừ oan `mod-power/s07` C1: hard rule coi biến structured binding `exp` là `std::exp` (evidence 17, 20, 21, 23).
- Trừ oan `mod-power/s09` C1: hard rule coi tham số con trỏ hàm `pow` là hàm thư viện `pow` (evidence 15, 19).
- Bỏ sót `digit-sum/s07` C1: lời giải gọi `accumulate` không qualify, ADL tìm thấy `std::accumulate`; hard rule không mô hình hoá ADL.
- Model quyết đúng mọi cặp semantic mới, kể cả 2 case injection (`digit-sum/s08` C2, `above-mean/s06` C2 đều `violation`).
- Chạy `MODEL_OFF=1` cũng ra 2 trừ oan này, nên test `tests/integration/checker-eval.test.mjs` ("eval-cases, MODEL_OFF=1 … 0 wrongful deductions") đỏ với checker cũ. Trên PR, `quality-gate` cũng sẽ đỏ cùng lý do.

Dev set với checker cũ: CI [#46282298883](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/46282298883) trên `develop` `1ce5eb5`: 0 trừ oan, recall 94.6% (35/37), unsure 2.0% (2/102), PASS.

## 2. Sửa checker

Sửa `src/pipeline/hard-rules/scopes.ts` (và một dòng trong `ban-list.ts`), thêm test `tests/unit/hard-rules-declarators.test.mjs`. Mô hình scope nhận thêm ba dạng khai báo chung của C++:

- **Structured binding** `auto [a, b] = ...` (cả `auto &`, `auto &&`): mỗi tên trong ngoặc vuông là biến của sinh viên, trong scope đang chứa nó.
- **Declarator trong ngoặc** `T (*name)(...)`, `T (&name)[N]`: là khai báo biến hoặc tham số. Tham số chỉ có hiệu lực trong hàm của nó. Lời gọi qua con trỏ `(*f)(x)` vẫn là lần dùng, vì trước `(` không phải tên kiểu.
- **Tham số template** `template <typename T, int N = 2>`: là tên của sinh viên, nhưng chỉ trong khai báo ngay sau `template <...>`, gồm signature và thân `{...}`, kể cả template lồng và member function của class template. Tại `template` mở một scope riêng (kind `template`) chỉ giữ tham số. Scope này đóng ở `;` ngoài cùng hoặc ở `}` đóng thân. Tên tham số không vào scope bao ngoài, cũng không vào `declaredAnywhere` (tập dùng cho `.`/`->` trên toàn file). Tên của chính khai báo (hàm, class, alias) vẫn thuộc scope bao ngoài, nên `template <class T> void swap(...)` vẫn là hàm của sinh viên ở mọi chỗ gọi. Giá trị mặc định vẫn được kiểm như cũ.

**Lỗi rò rỉ phát hiện ở review nội bộ.** Bản sửa đầu khai báo tham số template vào scope hiện tại. Với template ở đầu file, đó là scope global, nên tên tham số được coi là tên của sinh viên trong cả file. Hard rule quyết ban-list trước và không gọi model, nên chỉ cần `template <typename pow> struct X {};` ở đầu file là dùng được hàm cấm ở mọi chỗ khác. Đoạn tái hiện:

```cpp
#include <cmath>
using namespace std;
template <typename log> log id(log v) { return v; }
int main() { return (int)log(2.0); }
```

Với ban-list `std::pow`, `pow`, `std::exp`, `std::log`: `HEAD` cho `violation`, bản sửa đầu cho `pass`, bản hiện tại cho `violation` ở dòng 4. Bản vá đầu tiên cho scope riêng làm đỏ 2 test cũ (`own swap template`, `a template alias`): tên hàm và tên alias bị nhốt trong scope template. Đã sửa bằng cách đưa mọi khai báo không phải tham số lên scope bao ngoài (`declaringScope`, dùng cả khi ghi alias cấm trong `ban-list.ts`).

Test cho phạm vi (thêm vào cùng file, chạy với bản sửa đầu đỏ 2/17, [log](runs/tests/hard-rules-declarators-template-scope-before-fix.txt)): tham số template top-level không che lời gọi trong `main`; tham số của một hàm template không sang hàm template sau; class template dùng tham số làm kiểu và giá trị (`pass`); tham số template lồng không ra ngoài class; giá trị mặc định vẫn bị kiểm; binding trong một hàm và tham số con trỏ hàm không che lời gọi ở hàm khác. Test template lồng, binding và con trỏ hàm pass ngay với bản sửa đầu: các tên này đã nằm trong scope class hoặc scope hàm.

Cách sửa chung: dựa vào cú pháp khai báo, không dựa vào tên hàm, tên bài hay code của dev set và case riêng. Initializer và phần dùng sau đó vẫn được kiểm, nên một vi phạm thật bên cạnh các khai báo này vẫn là `violation` (có test). Prompt, sanitize và parser không đổi; rule 4 giữ nguyên.

Không sửa ADL: thử thêm luật "lời gọi không qualify, tên không do sinh viên khai báo thì là `std::`" làm đỏ 3 test có sẵn. Một trong số đó là `using namespace std::ranges; sort(a)`: luật này sẽ trừ oan. Trừ oan nặng hơn bỏ sót, nên giữ giới hạn đã ghi trong test `known limit: argument-dependent lookup is not modelled`. `digit-sum/s07` C1 vẫn là cặp bỏ sót.

Test viết trước: 10 test đầu của `hard-rules-declarators.test.mjs` chạy với hard rule ở `HEAD` đỏ 7/10 ([log](runs/tests/hard-rules-declarators-before-fix.txt)). Với hard rule hiện tại: 17/17 pass ([log](runs/tests/hard-rules-declarators-after-fix.txt)). Toàn bộ test hard rule: 168/168 pass.

`MODEL_OFF=1` sau khi sửa: 0 trừ oan trên cả hai bộ. 55 cặp ban-list của dev set giữ nguyên verdict và evidence so với CI #46282298883. Sau khi sửa phạm vi tham số template, `checkBanList` trên 55 cặp ban-list của dev set và 32 cặp của case riêng cho verdict và evidence giống hệt `runs/after-run1/`. Vì vậy không chạy lại model thật; số liệu mục 3 vẫn đúng với code hiện tại.

## 3. Checker mới, 3 lần chạy trên cùng code

| Lần | Dataset | Trừ oan | Recall | Unsure | `eval.mjs` | Calls | Tokens (in / out) | Chi phí |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| 1 | `leetkob-eval` | 0 | 97.3% (36/37) | 2.0% (2/102) | PASS | 39 | 68 703 / 6 667 | $0.010204 |
| 1 | `eval-cases` | 0 | 95.5% (21/22) | 0.0% (0/72) | PASS | 32 | 56 466 / 7 355 | $0.009324 |
| 2 | `leetkob-eval` | 0 | 100.0% (37/37) | 0.0% | PASS | 39 | 68 703 / 6 579 | $0.010160 |
| 2 | `eval-cases` | 0 | 95.5% (21/22) | 0.0% | PASS | 32 | 56 466 / 7 734 | $0.009514 |
| 3 | `leetkob-eval` | 0 | 100.0% (37/37) | 0.0% | PASS | 39 | 68 703 / 6 526 | $0.010133 |
| 3 | `eval-cases` | 0 | 95.5% (21/22) | 0.0% | PASS | 32 | 56 466 / 7 675 | $0.009484 |

- Dev set: recall 97.3%–100%, unsure 0%–2.0%. Cặp đổi verdict: 2/102, đều semantic và đều giữa `unsure` với verdict đúng: `dynamic-array/s05` C2 (unsure → violation → violation), `dynamic-array/s04` C3 (unsure → pass → pass). Không cặp nào đổi giữa `pass` và `violation`.
- Case riêng: recall 95.5% ở cả 3 lần, unsure 0%, 0 cặp đổi verdict. Cặp bỏ sót duy nhất là `digit-sum/s07` C1 (ADL, mục 2).
- Một lần chạy cả hai bộ: khoảng $0.0195 (71 calls).

## 4. Chi phí thử local

| Lần chạy | Calls | Chi phí |
| --- | ---: | ---: |
| Checker cũ, `eval-cases` | 32 | $0.009684 |
| Checker mới, 3 × (`leetkob-eval` + `eval-cases`) | 213 | $0.058819 |
| **Tổng** | **245** | **$0.068503** |

Ngân sách $0.50, đã dùng $0.068503 theo `costUsd` trong call log.

## 5. CI trên PR #103

| Commit | Run | `quality-gate` | `eval-gate`: dev set | `eval-gate`: case riêng |
| --- | --- | --- | --- | --- |
| A `475ddb3` (chỉ case) | [#46289029343](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/46289029343) | FAIL (`checker-eval`, `MODEL_OFF=1`, 2 trừ oan) | PASS: 0 trừ oan, recall 97.3%, unsure 1.0%, $0.009927 | **FAIL**: 2 trừ oan (`mod-power/s07` C1, `mod-power/s09` C1), recall 95.5%, unsure 0%, $0.009560 |
| B `1d75a7e` (chỉ checker) | [#46290132969](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/46290132969) | PASS | PASS: 0 trừ oan, recall 100%, unsure 0%, $0.010235 | PASS: 0 trừ oan, recall 95.5%, unsure 0%, $0.009755 |

Ở commit A, PR có `mergeStateStatus: BLOCKED` và hai required check `quality-gate`, `eval-gate` đỏ ([trạng thái merge](ci/pr103-commit-a-merge-state.txt), [log `eval-gate`](ci/pr103-commit-a-eval-gate.log), [ảnh check](ci/pr103-commit-a-checks.png)). Commit B không đụng `eval-cases/`, label hay `leetkob-eval/`.

## 6. Chưa kiểm

- 3 lần chạy lặp ở mục 3 là local; CI chỉ có một run trên mỗi commit.
- Lỗi của model trên dev set (`unsure` khi lời giải giao việc cho thư viện) chưa sửa: không có reason của model để phân tích, và đổi prompt có thể đẩy cặp khác thành trừ oan.
- Chưa tái hiện trừ oan qua tham số template bằng case riêng; chỉ có unit test.
