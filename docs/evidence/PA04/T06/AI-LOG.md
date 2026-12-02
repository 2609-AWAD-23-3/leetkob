# AI log — PA04-T06

## 2026-11-30 — Phân tích lỗi, case mới và sửa hard rule

Tool: Claude Code (Claude Opus 5.5).
Asked for: Vỹ yêu cầu làm PA04-T06 (#59) theo prompt riêng: phân tích lỗi từ artifact `eval-gate`, viết case mới làm checker sai thật, sửa checker theo cách chung, chạy lại cả hai bộ. Không commit, push hay mở PR trước khi Vỹ review.
Kept:
- Phân tích 7 lần chạy (4 CI, 3 local T05): 3 cặp semantic không ổn định trên dev set, 0 trên case riêng, 0 trừ oan.
- 10 lời giải mới, Accepted cả 10 trong sandbox. Label ghi từ text constraint trước khi chạy checker.
- Checker cũ trên case mới: 2 trừ oan do hard rule (structured binding, tham số con trỏ hàm) và 1 bỏ sót (ADL). Sửa mô hình scope trong `scopes.ts`, kèm test viết trước (đỏ 7/10 với hard rule cũ).
Changed:
- Lời giải `trap` của ban-list được chọn sau khi thử `checkBanList` với các đoạn C++ ngắn, không gọi model. Ghi rõ điều này ở README mục 2.
- Key nằm trong `.env` của checkout chính, không có trong env của shell. Chạy bằng `node --env-file=../leetkob/.env`; không in, không ghi giá trị key.
Rejected:
- Luật ADL ("lời gọi không qualify, tên không do sinh viên khai báo thì là `std::`"): làm đỏ 3 test có sẵn, trong đó có `using namespace std::ranges; sort(a)`, tức thêm trừ oan. Đã gỡ luật và test ADL; giữ giới hạn đã ghi trong test của nhóm.
- Không đổi prompt để xử lý `unsure` của dev set: không có reason của model để làm căn cứ, và luật "giao cho thư viện thì vi phạm" có thể làm cặp kiểu "không cấp phát gì thì pass" thành trừ oan.
By hand: Vỹ review trước khi commit; tự push commit A để gate đỏ, rồi push commit B.

## 2026-11-30 — Review nội bộ: tham số template rò ra scope bao ngoài

Tool: Claude Code (Claude Opus 5.5).
Asked for: Vỹ yêu cầu sửa regression mà review nội bộ tìm thấy trong bản sửa `scopes.ts`, viết test trước, không commit.
Rejected / phát hiện:
- Bản sửa đầu khai báo tham số template vào scope hiện tại (global với template ở đầu file), làm ban-list bị qua mặt. Review nội bộ phát hiện bằng đoạn `template <typename log> log id(log v) { return v; }` rồi `main` gọi `log(2.0)` dưới `using namespace std`: `HEAD` cho `violation`, bản sửa đầu cho `pass`. Assistant không tự phát hiện: các test ban đầu chỉ kiểm tên tham số được dùng bên trong template, không kiểm bên ngoài.
- Bản vá đầu cho scope riêng nhốt cả tên hàm và alias trong scope template, làm đỏ 2 test cũ (`own swap template`, `a template alias`). Đã sửa để chỉ tham số ở lại trong scope template.
Changed:
- Scope `template` riêng, đóng ở cuối khai báo; tham số không vào `declaredAnywhere`; tên khai báo khác đi lên scope bao ngoài qua `declaringScope`.
- Thêm 7 test phạm vi; 2 test đỏ với bản sửa đầu. `checkBanList` trên 87 cặp ban-list của hai bộ không đổi so với `runs/after-run1/`, nên không gọi lại model.
