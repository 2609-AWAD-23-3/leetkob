# AI-LOG — PA04

Hợp nhất từ các bản ghi theo task trong `docs/evidence/PA04/T*/AI-LOG.md` (bản đầy đủ, ghi ngay khi làm). Đây không phải transcript. Mỗi mục ghi công cụ, phần việc, phần giữ lại, phần nhóm sửa hoặc bác, và phần người làm. AI-LOG của PA03 nằm ở tag `pa3`, của PA02 ở tag `pa2`.

## Công cụ đã dùng

| Công cụ                                                 | Phần việc                                                                                                                                                                          |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code (desktop app)                               | Guardrails G1, G2, G3, G5 (T02), case riêng (T04), checker: case mới và sửa hard rule (T06), held-out (T08), review PR cho Vỹ, email red-team và hồ sơ (T09, T10)                  |
| Antigravity assistant (Gemini 4)                        | Cost cap G4 (T03), eval gate trong CI (T05), deploy bản PA04 và kiểm chứng live (T11)                                                                                              |
| Codex desktop (GPT-6)                                   | Human gate (T07)                                                                                                                                                                   |
| GitHub CLI, Docker, Claude Console, SSH, GitHub Actions | PR/Issue, branch protection, chạy sandbox/Postgres/proxy, tạo key `marking.env` và spend limit, deploy VPS (người làm tay hoặc assistant chạy lệnh dưới sự cho phép của người làm) |

## Assistant "sửa" eval hoặc viết guardrail test không thể fail: nhóm bắt được thế nào

| Lỗi hoặc lối tắt của assistant                                                                                                                                              | Cách phát hiện                                                                                                        | Xử lý                                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T04: câu C2 của `mod-power` do assistant viết tả một cách cài đặt; lời giải đúng `s03` sai chữ. Hướng dễ là đổi label `s03` C2 thành `violation` cho khớp chữ               | Vượng review case trước commit                                                                                        | Bác đổi label (sẽ thành khấu trừ oan một lời giải đúng). Viết lại câu C2 theo tiêu chí số phép nhân, đối chiếu lại 6 lời giải: không label nào đổi     |
| T05: để có run đỏ chứng minh gate chặn merge, cách nhanh là sửa label ngay trên nhánh PR #96                                                                                | Ranh giới của plan (không đổi label trong PR), Phúc rà                                                                | Bác. Dùng PR tạm #97 làm hỏng output trong `src/cli/run.ts`, đóng không merge; Vượng mở PR thử #100 với label sai, đóng không merge                    |
| T03: lần thử xoá guardrail G4 đầu tiên vẫn xanh vì `npm run build \| Out-Null` nuốt lỗi build và test chạy `dist/` cũ: một "test không thể fail" giả                        | Assistant kiểm `dist/worker/runner.js` và output test                                                                 | Đổi cách xoá guardrail, kiểm `$LASTEXITCODE` của build; thu được 3/5 test G4 đỏ đúng kỳ vọng (`docs/evidence/PA04/T03/removal/`)                       |
| T02 G1: test mới xanh ngay vì code PA03 đã có, không biết test có fail được không                                                                                           | Assistant tự nêu, Vượng yêu cầu bằng chứng                                                                            | Thử xoá từng phần của G1 (cắt JSON theo ngoặc, bỏ kiểm verdict, coi thiếu là `pass`, cho trùng): mỗi lần đúng test tương ứng đỏ, log có patch          |
| T02 G5: chép field lạ vào kết quả thô thì không test nào đỏ                                                                                                                 | Lần thử xoá guardrail theo mô tả của Vượng                                                                            | Ghi rõ hành vi do cấu trúc code bảo đảm (kết quả dựng theo tên field); bản xoá guardrail thật (quay về kiểm chặt) làm 4 test đỏ                        |
| T02 G3: bỏ hạn timeout thì test "model không bao giờ trả lời" treo thay vì đỏ                                                                                               | Lần thử xoá guardrail                                                                                                 | Thêm giới hạn 2 s cho từng test G3; thử lại: 4/5 và 5/5 đỏ                                                                                             |
| T02 G2: bản sửa tạm để thử xoá guardrail mất dấu `\` qua shell (`/\s+/g` thành `/s+/g`), kết quả vô nghĩa; script in patch so với HEAD nên lẫn thay đổi chưa commit         | Assistant đọc lại patch trong log                                                                                     | Viết spec ra file rồi chạy lại; script so với file trên đĩa                                                                                            |
| T02/T08: G2 hạ một vi phạm thật thành `unsure` vì model chép `'\n'` thành escape JSON. Lối tắt: chạy lại để có số đẹp, hoặc nới G2                                          | So với ba lần chạy trước; script chẩn đoán gọi model 10 lần (4/10 lệch)                                               | Bác chạy lại để chọn số và bác so lỏng. Sửa hẹp ở PR #93: chỉ nhận thêm đúng một biến đổi (giải escape JSON), 4 test (2 đỏ trước) và thử xoá hai chiều |
| T06: bản sửa hard rule đầu khai báo tham số template vào scope bao ngoài, `template <typename log> ...` ở đầu file làm `log(2.0)` của `main` thành `pass`: qua mặt ban-list | Review nội bộ trước commit (Vỹ cùng Claude Code review), bằng đoạn C++ tái hiện; test ban đầu của assistant không bắt | Scope `template` riêng; 7 test phạm vi (2 đỏ với bản sửa đầu)                                                                                          |
| T06: luật ADL ("gọi không qualify thì là `std::`") để bắt `digit-sum/s07`                                                                                                   | Chạy test có sẵn: 3 đỏ, trong đó `using namespace std::ranges; sort(a)` sẽ bị trừ oan                                 | Bác luật; giữ cặp bỏ sót và ghi giới hạn                                                                                                               |
| T07: assistant viết test và code trong cùng working tree, không có commit để chứng minh test đi trước                                                                       | Tự kiểm trong review trước commit                                                                                     | Lưu log đỏ trước implementation (`red-before-code.txt`), ghi rõ giới hạn; không dựng lại history để tạo thứ tự giả                                     |
| T03: G4 đặt trước ngân sách một lần, reservation hết hạn khi job còn chạy và bị release khi log chi phí còn pending                                                         | Review sau merge của Vượng, Vỹ xác nhận trên code (Issue #56)                                                         | Chưa sửa; ghi ở mục "chưa làm được" của `SELF_ASSESSMENT_REPORT.md`                                                                                    |
| T08: `tar` của Git Bash tạo file tar dù đặt đuôi `.zip`                                                                                                                     | Assistant kiểm header file nén                                                                                        | README chỉ ghi lệnh `tar.exe` của Windows (ra zip thật, có `.git`, không có `.env`/`marking.env`)                                                      |

## Nhật ký theo task

### 26/11 — T01: plan PA04, Issues, CODEOWNERS

Tool: Claude Code; GitHub CLI.
Asked for: đọc rubric và requirement PA04, lập plan chia task theo mảng PA03, tạo milestone và Issues, CODEOWNERS cho vùng rubric yêu cầu.
Kept: quy ước PA03 (task ID, tiêu đề tiếng Anh, mô tả tiếng Việt); thứ tự bắt buộc T04 → T05 → T06.
Changed: CODEOWNERS ghi cả 3 thành viên cho mỗi vùng để PR nào cũng có code owner khác tác giả (GitHub không cho tác giả tự approve); thêm dấu hiệu "Bắt lỗi assistant" của rubric vào mục never của `AGENTS.md`.
Rejected: đặt một code owner duy nhất cho mỗi vùng (PR của chính người đó sẽ không merge được).
By hand: Vỹ chốt phân công; Vượng kiểm CODEOWNERS bằng PR thử #89. Nguồn: [plan PA04 mục T01](docs/plans/PA04.md).

### 26–27/11 — T04: case riêng lên 22 lời giải

Tool: Claude Code.
Asked for: case riêng ≥ 10 lời giải có label, tag `trap`, `injection`, `disguised`, compile và khớp `.out`, merge trước mọi thay đổi checker.
Kept: label và lý do ghi trước khi chạy checker; đáp án `.out` tính bằng Python `pow(a, b, m)`.
Changed: câu constraint của `mod-power` C2 và `rotate-array` C2 viết lại theo review của Vượng, không label nào đổi (bảng trên); thêm câu phân vai giữa các constraint để một lỗi không bị hai constraint cùng trừ. Ghi rõ injection trong comment bị sanitizer bỏ trước khi tới model.
Rejected: chọn case theo việc checker bắt được hay không; `#if 0` chứa `std::pow` làm trap (label gây tranh cãi); chạy nhiều lần lấy số đẹp.
By hand: Vượng review label và câu chữ; Phúc chạy lại sandbox. Nguồn: [T04](docs/evidence/PA04/T04/AI-LOG.md).

### 27–28/11 — T02: guardrails G1, G2, G3, G5

Tool: Claude Code.
Asked for: làm từng guardrail theo thứ tự G5, G1, G2, G3; mỗi guardrail dừng cho Vượng review rồi mới commit; test trước; thử xoá từng guardrail.
Kept: schema gửi model giữ `additionalProperties: false`, bước kiểm phía nhóm bỏ qua field lạ (G5); evidence dạng `{line, text}` so chính xác (G2).
Changed: các lần thử xoá guardrail ở bảng trên; ba test PA03 đòi field lạ thành `schema_error` được thay bằng test G5 vì yêu cầu đổi theo plan; thêm test khoá nhánh kiểm phạm vi dòng của G2 theo review của Vỹ.
Rejected: so text lỏng (chuỗi con, gộp khoảng trắng) vì đi ngược "exactly" của rubric; sửa code G1/G3 chỉ để commit có code; ghi log G5 như thể chụp ngày 27/11 (log đỏ được tái hiện ngày 28/11 và ghi rõ).
By hand: Vượng chốt từng guardrail; Vỹ review PR #92 và #93. Nguồn: [T02](docs/evidence/PA04/T02/AI-LOG.md).

### 28/11–02/12 — T08: sẵn sàng cho held-out

Tool: Claude Code.
Asked for: `marking.env` không vào Git và image; checker đi qua proxy tới đúng một model host; `reason` trong call log; đo thời gian; chạy thử với `marking.env` thật.
Kept: proxy CONNECT tự viết chỉ cho `api.anthropic.com:443`; `ENV NODE_USE_ENV_PROXY=1` trong image (trước đó qua proxy mọi call lỗi, recall 26.7% như model tắt).
Changed: test ignore trước (đỏ 2/2); nguyên nhân lỗi kết nối được giữ ở client chứ không ở checker; lỗi `tar` ở bảng trên; tick mục key held-out kèm ghi rõ spend limit $5/tháng đặt theo workspace, dùng chung với key dev.
Rejected: dùng chung key `.env` cho `marking.env`; tải image proxy bên ngoài; tăng concurrency mặc định lên 8; sửa `marking.env` thay Vượng.
By hand: Vượng tạo key `pa04-held-out-run`, đặt spend limit, chốt 5 quyết định; Vỹ review PR #94 và #107. Nguồn: [T08](docs/evidence/PA04/T08/AI-LOG.md).

### 29/11 — T03: cost cap theo lab (G4)

Tool: Antigravity (Gemini 4).
Asked for: `modelCostCapUsd` theo lab, đặt trước ngân sách trong transaction để worker song song không vượt cap, `unsure`/`cost_cap` có lý do cho TA, checker CLI không áp cap; test trước, removal check.
Kept: chỉ worker áp cap; `pg_advisory_xact_lock` trên Postgres.
Changed: test trước đỏ 4/5; commit code riêng `0ce7a94`; removal check đúng cách sau lần đầu chạy `dist/` cũ (bảng trên). Removal `pg_advisory_xact_lock` chạy trên Postgres 17 thật ở PR tạm #99.
Rejected: kiểu `modelCostCapUsd` lỏng để qua `tsc`; giữ assertion sai kiểu trả về của store.
By hand: Phúc giao và rà thiết kế; Vỹ review PR #98; Vượng tìm hai lỗi reservation sau merge. Nguồn: [T03](docs/evidence/PA04/T03/AI-LOG.md).

### 29/11 — T05: eval gate trong CI

Tool: Antigravity (Gemini 4).
Asked for: job `eval-gate` chạy checker bằng model thật trên dev set và case riêng, kiểm SHA-256, fail-closed với PR từ fork, 3 lần chạy lặp và chi phí.
Kept: predictions tạo trong `$RUNNER_TEMP`; không `continue-on-error`, `|| true`, `set +e`.
Changed: test workflow trước (đỏ 5/5); regex test sửa để nhận dòng ngắt bằng `\`; file CRLF chuẩn hoá LF; script tổng hợp đọc đúng schema `eval-summary.json`; bật `eval-gate` làm required check trên `main` và `develop` sau review của Vỹ.
Rejected: sửa label trên nhánh PR để lấy run đỏ (bảng trên).
By hand: Phúc đặt `MODEL_API_KEY` vào repository secrets. Nguồn: [T05](docs/evidence/PA04/T05/AI-LOG.md).

### 29/11 — T07: human gate

Tool: Codex desktop (GPT-6).
Asked for: mẫu 10% `pass` server chọn sau deadline, lưu DB, seed cố định trong test; ba trường hợp từ chối Publish; review ngoài mẫu có nhật ký.
Kept: bốn quyết định Vượng chốt; RNG truyền qua options; Publish ghi trong cùng transaction với lab lock.
Changed: review trước commit tìm regression completion sau Publish chặn cả bài cũ; thêm test đỏ rồi thu hẹp điều kiện khoá; thêm test làm tròn mẫu trên tổng pass của nhiều sinh viên.
Rejected: API rejudge ngoài scope; nhận evidence loopback là deployment; tự nhận Phúc đã review; dựng lại history.
By hand: Vượng quyết hành vi và cấp quyền commit/push/PR; Phúc review PR #102. Nguồn: [T07](docs/evidence/PA04/T07/AI-LOG.md).

### 29–30/11 — T11: deploy bản PA04

Tool: Antigravity (Gemini 4); SSH.
Asked for: deploy `develop` lên VPS, kiểm chứng live G4, human gate 3 vai, mẫu 10%, bài injection; giữ một lab hết hạn chưa Publish cho người chấm.
Kept: cấu hình production, sandbox không network và không secret.
Changed: sao lưu Postgres trước nâng cấp; script kiểm chứng chạy trong container `api` và tự xoá file tạm, không in token.
Rejected: pipe `bash -s` qua SSH (bị `docker compose exec -T` nuốt stdin).
By hand: Phúc cấp SSH và rà kết quả; Vỹ kiểm trực tiếp trên VPS khi review PR #105. Nguồn: [T11](docs/evidence/PA04/T11/AI-LOG.md).

### 30/11 — T06: case mới và sửa hard rule qua gate đỏ

Tool: Claude Code.
Asked for: phân tích lỗi từ artifact `eval-gate`, viết case mới làm checker sai thật, sửa checker theo cách chung, chạy lại cả hai bộ; không commit trước khi Vỹ review.
Kept: 10 lời giải mới, label ghi từ text constraint trước khi chạy checker; ba commit A (chỉ case, gate đỏ), B (chỉ sửa checker), C (evidence).
Changed: regression tham số template tìm ở review nội bộ (bảng trên); key đọc bằng `node --env-file`, không in giá trị.
Rejected: luật ADL; đổi prompt để xử lý `unsure` của dev set khi không có `reason` làm căn cứ.
By hand: Vỹ review, push commit A để gate đỏ rồi push B; Phúc approve sau khi chạy lại `eval.mjs` trên artifact CI. Nguồn: [T06](docs/evidence/PA04/T06/AI-LOG.md).

### 26/11–02/12 — Review PR cho Vỹ

Tool: Claude Code.
Asked for: đọc diff, chạy checks và thử xoá guardrail trên head của PR, soạn review có file:line và mức độ để Vỹ đăng.
Kept: chỉ review, không viết code task người khác; verdict theo mức độ.
Changed: T05 (PR #96) Request changes vì `eval-gate` chưa là required check; T02 (PR #92) yêu cầu log đỏ và test khoá nhánh phạm vi dòng; T03 xác nhận trên code hai lỗi reservation Vượng nêu (`src/worker/runner.ts`, `src/db/postgres/verdicts.ts`).
Rejected: tick checklist review thay reviewer; in giá trị `.env`, `marking.env` hay `deploy/.env` khi kiểm VPS.
By hand: Vỹ quyết định đăng từng review.

### 02/12 — T09 và T10: red-team không được giao, hồ sơ và bản nộp

Tool: Claude Code.
Asked for: đối chiếu requirement về red-team; soạn email báo giảng viên; soạn `PA4.md`, `SELF_ASSESSMENT_REPORT.md`, hợp nhất AI-LOG; chạy ba lần lặp cùng commit.
Kept: lý do T09 ghi giống nhau ở Issue #62, plan, `docs/red-team/README.md`, `PA4.md`; số liệu lấy từ evidence đã commit và CI log.
Changed: chạy ba lần lặp trên `develop` `38e3fe9` (code giống commit nộp) để `PA4.md` có số liệu cùng commit, thay vì dùng lần chạy của T06 trên working tree; cập nhật các mục T03, T07, T11 của plan còn ghi trạng thái cũ.
Rejected: tấn công một nhóm khác khi chưa được giao (vi phạm rules of engagement); tự cho điểm tiêu chí 5; trừ điểm theo điểm yếu rubric không chấm.
By hand: Vỹ gửi email lúc 13:48, quyết định cách xử lý T09, gắn tag, nén zip và nộp.
