# PA05 — Đối chiếu yêu cầu (brief, final project, rubric PA05, PA06, FAQ)

Rà ở PA05-T01 ([Issue #65](https://github.com/2609-AWAD-23-3/leetkob/issues/65)), 03/12/2026. Mục đích: mọi yêu cầu có task chịu trách nhiệm và cách kiểm, để bản `pa5` là bản final (PA06 chấm lại chính bản này, không xây thêm). Nguồn: [brief](../reference/leetkob/README.md), [final project](../reference/final-project/README.md), [rubric PA05](../reference/PA05/README.md), [rubric PA06](../reference/PA06/README.md), [FAQ](https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md).

Trạng thái: **có** = chạy trên deployment hiện tại (PA03/PA04); **thiếu** = chưa có; **một phần** = có API, chưa có giao diện hoặc chưa đủ.

## 1. Mười một feature F1–F11 (PA06 B1: 2 điểm mỗi feature, phải làm được trên giao diện)

| # | Phải hoạt động | Trạng thái 03/12 | Task | Kiểm thế nào |
| --- | --- | --- | --- | --- |
| F1 | 3 role; TA thuộc lớp; lab thuộc lớp; mỗi role chỉ thấy màn hình của mình; TA lớp khác không thấy lab, queue | Một phần: có user, role, membership; thiếu API admin, mã mời, toàn bộ giao diện | T02, T04, T05 | T1 bằng direct request; mở URL màn hình role khác |
| F2 | TA tạo lab: statement, tests, constraints có mức trừ, một hard rule, một cho model | Một phần: có API; thiếu giao diện | T05 | Tạo lab `sort-merge` của dev set trên giao diện |
| F3 | Nộp C++, queue, worker riêng chấm; trạng thái queued → kết quả không reload | Một phần: có queue, worker; thiếu real-time và giao diện | T04 | Q1: dừng worker, nộp, bật lại → chấm đúng một lần, trang tự cập nhật |
| F4 | Sandbox đủ M1–M9, attack submission chạy ở CI | Có | — (giữ) | Job `sandbox-attacks` |
| F5 | Hard rule quyết ban-list, không mắc bẫy, không gọi model | Có | — (giữ); T06 cho xem call log | Trap submission, rồi log/trace không có model call cho constraint đó |
| F6 | Model thật, chỉ nhận đề, constraints, code đã bỏ comment và danh tính | Có | — (giữ) | Trace có model span |
| F7 | G1–G4 → `unsure`, TA thấy lý do; injection không bao giờ `pass` | Có (API); thiếu giao diện hiện lý do | T05; T12 sửa G4 | Lab cap thấp, bài injection, xem lý do trên màn hình TA |
| F8 | Queue: mọi `violation`, `unsure`, 10% `pass`; Publish là hành động duy nhất làm khoản trừ hiện ra | Có (API); thiếu giao diện | T05 | H2, H3 bằng direct request và trên nút Publish |
| F9 | Đọc điểm và khoản trừ; appeal; reject có lý do hoặc accept đổi điểm | Thiếu | T03, T04, T05 | A1–A3 |
| F10 | Checker command có `MODEL_OFF=1`; CI eval gate required trên `main` | Có | — (giữ) | Chạy checker trên laptop |
| F11 | Log theo một id, trace qua queue tới model call, dashboard, SLO, alert | Thiếu | T06 | Từ submission ID trên màn hình sinh viên tìm log và trace |

## 2. Rule có thể bị chỉ định ở PA06 B3, B4

Mọi rule phải sẵn sàng vì giám khảo chọn ngẫu nhiên hai rule. Server chặn bằng error có tên; giao diện hiện error đó; reload không đổi dữ liệu. Chỉ màn hình chặn hoặc chỉ có test thì 1/3 điểm.

| Rule | Cách thử | Task giữ hoặc làm | Chuẩn bị demo |
| --- | --- | --- | --- |
| T1 | TA lớp khác mở lab hoặc queue | Có; T02 thêm lớp thật | PA06-T02 |
| Q1 | Dừng worker, nộp, bật lại | Có | PA06-T03 (cách dừng và bật worker trên VM) |
| M1–M9 | Attack submission trong repo | Có | PA06-T02 |
| D1 | Trap submission, rồi call log | Có; T06 hiện call log | PA06-T02 |
| G4, G5 | Lab cap thấp, injection | Có; T12 sửa G4; T05 có ô nhập cap khi tạo lab | PA06-T02 |
| H1–H3 | Direct request | Có | PA06-T02 |
| A1–A3 | Trên running build | Thiếu → T03 | PA06-T02 |
| B4 | URL hoặc `curl` của role, lớp, sinh viên khác | API có cho phần cũ; T02, T03 cho phần mới; T05 kiểm | T05 review |

## 3. Rubric PA05 ngoài walkthrough

| Yêu cầu | Task |
| --- | --- |
| HTTPS, version endpoint hoặc footer hiện commit `pa5`, `PA5.md` có cách deploy, nơi lưu cấu hình, cách rollback | T07; footer ở T04 |
| `ACCESS.md` (không commit): tài khoản mỗi role, sinh viên thứ hai, TA lớp khác (cần cho PA06), quyền read-only observability | T07, T06 |
| Người chấm ghi lại ID và thời gian của một submission → **giao diện phải hiện submission ID và thời điểm nộp** | T04 |
| Log có cấu trúc, không chứa key, tên hay ID sinh viên trong prompt | T06 |
| Load script trong `load/` kèm `Dockerfile`, 80 tài khoản, `RESULT.md` | T08; seed 80 tài khoản ở T02 |
| Post-mortem 7 phần, incident thật | T09 |
| `AI-LOG.md`: entry cho deploy, dashboard/alert, load script, post-mortem; model production và chi phí thật một lab từ metrics | T11 |
| `PA5.md` trích các mục FAQ đã dùng | T11 (danh sách ở [pa05-contracts.md](../architecture/pa05-contracts.md) mục 3) |
| Recording ≤ 10 phút, 6 bước, sau khi tag | T11 |

## 4. Brief và FAQ cần giao diện hoặc dữ liệu

| Nguồn | Yêu cầu | Task |
| --- | --- | --- |
| Brief 3, FAQ-06 | Sinh viên được báo về việc soát khi nộp (3 ý của FAQ-06) | T04 |
| Brief 5 | README và `AI-LOG.md` ghi model đang dùng và chi phí cho một lab | T11 |
| FAQ-02 | Sinh viên thấy verdict tổng và từng test, không thấy input/output; bài được tính là bài cuối trước hạn | T04 |
| FAQ-03 | Hết hạn không nộp được; hạn tính theo lúc server nhận | Có; T04 hiện hạn và lỗi khi đóng |
| FAQ-04 | Bài không Accepted là 0; nhập điểm tay là tuỳ chọn | T03 (0 điểm); không làm nhập điểm tay trước Publish |
| FAQ-05 | TA chỉnh CPU 1–5 s, bộ nhớ 64–512 MB; code tối đa 64 KB | Có (API); T05 có ô nhập; T04 báo lỗi 413 |
| FAQ-07 | Giới hạn sửa ràng buộc sau khi mở | T05 cho sửa trước bài nộp đầu tiên và trước Publish. Từ lúc mở, server chặn thêm ràng buộc và tăng mức trừ, đồng thời ghi lịch sử chỉnh sửa. |
| FAQ-08 | Trước Publish chỉ thấy kết quả test; sau Publish thấy khoản trừ, không thấy `unsure`, đề xuất bị bác, mẫu 10% | T03, T04 |
| FAQ-09 | TA thấy nguyên nhân `unsure`; phải chọn; `violation` phải chỉ ít nhất một dòng | Có (API); T05 có chọn dòng |
| FAQ-10 | TA mở mọi bài của lab và đổi verdict trước Publish, có nhật ký | Có (API `review-items`); T05 có màn hình mọi bài |
| FAQ-11–14 | Công thức điểm, sửa điểm, appeal 7 ngày, không reopen | T03, T04, T05 |

## 5. Danh sách màn hình (Definition of Done của giao diện)

Giao diện gốc và quy tắc UX chốt ở T13 (Vỹ); Phúc review UX mọi PR có màn hình; T15 (Vượng) đi lại toàn bộ trên deployment.

Mọi màn hình: dữ liệu lấy từ API (thấy trong Network tab), reload giữ phiên và dữ liệu, có trạng thái đang tải, trống và lỗi; lỗi hiện `title` và slug của server; thời gian hiện theo giờ Việt Nam kèm múi giờ; text từ người dùng hoặc model được escape. Người chấm đi trọn luồng bằng click, không cần gõ ID.

| Role | Màn hình | Task |
| --- | --- | --- |
| Chung | Đăng nhập, đăng xuất; điều hướng theo role; trang 403/404; footer `shortCommit` và tag; bộ component chung | T13 |
| Student | Đăng ký và vào lớp bằng mã mời; danh sách lớp và lab | T04 |
| Student | Trang lab: đề, ràng buộc và mức trừ, hạn nộp, giới hạn | T04 |
| Student | Nộp bài (ô dán code hoặc file `.cpp`) kèm thông báo soát; lịch sử nộp có submission ID, thời điểm, verdict tổng, verdict từng test, đánh dấu bài được tính; trạng thái real-time | T04 |
| Student | Điểm và khoản trừ (ràng buộc, mức trừ, code có số dòng và đánh dấu dòng bằng chứng, lý do); gửi appeal; trạng thái appeal và lý do của TA; lịch sử điểm | T04 |
| TA | Danh sách lớp và lab; mã mời của lớp | T05 |
| TA | Tạo lab: statement, tests (nhập hoặc upload), constraints và mức trừ, mở nhận bài, hạn, CPU, bộ nhớ, cost cap | T05 |
| TA | Mọi bài nộp của lab; review queue và chi tiết mục (verdict, nguồn, evidence, mức trừ, nguyên nhân và lý do `unsure`, code có số dòng); quyết định `pass`/`violation` có chọn dòng; xác nhận các `pass` | T05 |
| TA | Publish kèm số mục còn chờ và lỗi khi bị từ chối | T05 |
| TA | Bảng điểm; danh sách appeal, accept/reject kèm lý do; chỉnh điểm kèm lý do và lịch sử | T05 |
| Admin | Tạo tài khoản TA; tạo lớp; gán và gỡ TA; xem và đổi mã mời | T05 |

## 6. Database (migration mới, không sửa `0001`–`0008`)

Mọi thay đổi chốt và duyệt ở T14 (Vượng); quy tắc ở [plan PA05](PA05.md#2a-người-chốt-nền-móng-và-quy-tắc-chung) mục 2a.

| Thay đổi | Task |
| --- | --- |
| Mã mời của lớp, có unique index | T02 |
| `appeals` (một appeal mỗi khoản trừ: unique `(submission_id, constraint_id)`), `mark_events` chỉ thêm dòng | T03 |
| Sửa cách giữ và release reservation của G4 | T12 |
| `jobs.trace_context` | T06 |
| Seed deploy: admin, 2 TA ở 2 lớp, 2 sinh viên cùng lớp với TA thứ nhất, 80 tài khoản load test; không sửa DB tay | T02 (seed), T07 (`ACCESS.md`), T08 (dùng) |

## 7. PA06 ngoài build

| Yêu cầu | Task |
| --- | --- |
| `OWNERS.md` trước 22:00 21/12 | PA06-T01 |
| Mỗi thành viên commit dưới tên mình; giải thích được code của mình, kể cả phần assistant viết | Mọi task |
| Lĩnh vực D: chạy checker trên input giám khảo đưa và giải thích khác biệt; vì sao human gate ở Publish | PA06-T02 |
| Deployment chạy `pa5` tới slot; hai laptop đã checkout `pa5`; hotspot | PA06-T03 |
