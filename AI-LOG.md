# AI-LOG — PA05

Hợp nhất từ các bản ghi theo task trong `docs/evidence/PA05/T*/AI-LOG.md` (bản đầy đủ, ghi ngay khi làm). Đây không phải transcript. Mỗi mục ghi công cụ, phần việc, phần giữ lại, phần nhóm sửa hoặc bác, và phần người làm. AI-LOG của PA04 nằm ở tag `pa4`, của PA03 ở tag `pa3`.

## Model production và chi phí một lab

- **Model đang chạy ở production:** `claude-haiku-5-5` (Anthropic Claude API, [ADR 0001](docs/architecture/decisions/0001-host-model-and-spending-cap.md)). Cost cap mặc định 1 USD mỗi lab; spend limit của workspace 5 USD/tháng.
- **Chi phí thật của một lab, đọc từ metrics:** lab load test 80 bài ngày 13/12/2026 tốn **0,012536 USD** (80 lần gọi, 80/80 có request id của provider, 97.920 token vào, 5.488 token ra). Số liệu đọc từ panel "Model Spend vs Lab Cost Cap (USD)" và bảng `model_calls` trên production ([`load/RESULT.md`](load/RESULT.md) mục 1). Lần chạy lại với 2 worker: 0,012574 USD.

## Công cụ đã dùng

| Công cụ                                                | Phần việc                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`) | Plan, contract và ADR (T01); API lớp (T02); API điểm và appeals (T03); màn TA và admin đợt đầu (T05); thiết kế UI (T13.1); schema PA05 (T14); load script và hai lần chạy trên production (T08); phiên lead qua Orca: review, commit, walkthrough độc lập (T15), hồ sơ (T11) |
| OpenAI Codex CLI (`gpt-6.2-sol`)                       | Real-time và màn sinh viên (T04); dựng web và redesign UI (T13.2); các đợt sửa T05; real-time cho TA (T10); post-mortem (T09); walkthrough preview (T15)                                                                                                                     |
| Antigravity assistant (Gemini 4)                       | Observability (T06); version endpoint, Caddy, deploy và rollback (T07); sửa reservation của G4 (T12)                                                                                                                                                                         |
| Claude in Chrome, Codex Computer Use                   | Thao tác deployment bằng tài khoản người làm đã đăng nhập; đọc Grafana bằng tài khoản Viewer                                                                                                                                                                                 |
| GitHub CLI, Docker, SSH, Grafana Cloud                 | PR/Issue; chạy sandbox, Postgres và load test; đọc log và DB trên VPS (chỉ đọc trừ khi người làm yêu cầu); dashboard và alert                                                                                                                                                |

Mật khẩu production luôn do người làm tự nhập. Assistant không gõ mật khẩu trên site production và không đọc `deploy/.env`, `ACCESS.md`.

## Assistant làm sai: check nào đã phát hiện

| Phần                     | Lỗi của assistant                                                                                                                    | Cách phát hiện                                                                                                               | Xử lý                                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Deployment (T07)         | `rollback.sh` bản đầu checkout về tag cũ rồi mới gọi `./deploy/deploy.sh`, nên không lùi được về `pa4` (chưa có file đó)             | Vỹ và Vượng review PR #125                                                                                                   | Chép `deploy.sh` ra file tạm trước khi checkout (`b0521ab`); diễn tập rollback thật `13dd03d` → `4332077` → `13dd03d` |
| Deployment (T07)         | Runbook gộp `DROP DATABASE; CREATE DATABASE` trong một `psql -c`                                                                     | Lần chạy đầu trên VPS: `DROP DATABASE cannot run inside a transaction block`                                                 | Tách hai `-c`; Vượng bắt thêm restore và migrate đứng rời nhau, bọc trong subshell `set -euo pipefail`                |
| Dashboard và alert (T06) | Import Fastify và Postgres trước `initTelemetry()`, nên HTTP thật không có span và `jobs.trace_context` là `null`: trace đứt ở queue | Vỹ review PR #118                                                                                                            | Khởi tạo telemetry trước rồi mới dynamic import; thêm test dựng server thật (`87f4313`)                               |
| Dashboard và alert (T06) | Histogram latency không có bucket `le="60"`, nên panel SLO và alert `SubmissionResultSLOBurn` không bao giờ có số liệu để fire       | Rà lại diff theo review PR #118                                                                                              | Khai báo bucket tường minh (`87f4313`); alert fire thật lúc 13:55 ngày 13/12                                          |
| Dashboard (T06/T08)      | Assistant comment trên #70 rằng metric của worker không lên Grafana                                                                  | Thử lại bằng bài có ràng buộc semantic: panel đã có số, chỉ panel chi phí sai tên metric (`leetkob_lab_model_spend_usd_USD`) | Đính chính trên #70; Phúc sửa query panel Model Spend                                                                 |
| Load script (T08)        | Bản đầu coi "đủ kết quả" bằng số bài đã nhận lúc đó, có thể dừng khi chưa gửi hết 80 bài                                             | Đọc lại code trước lần chạy đầu                                                                                              | Thêm cờ `burstDone`                                                                                                   |
| Load script (T08)        | Process không thoát sau khi in report, bị `timeout 300` giết (exit 124)                                                              | Lần smoke 2 sinh viên                                                                                                        | `clearTimeout` cho timer 15 phút                                                                                      |
| Load test (T08)          | Coi 1,75 s của Judge Duration là CPU-giây và kết luận chắc chắn có trần 70 giây; sau đó ghi CPU cao nhất 59%                         | Phúc review #151 và #152: số đó là wall-clock; bộ lọc thời gian bỏ sót mẫu 70% lúc 07:58:39Z                                 | Đổi thành giả thuyết, lấy mẫu CPU khi chạy lại, tính lại đủ 38 mẫu                                                    |
| Post-mortem (T09)        | Gộp lúc worker xử lý xong backlog với lúc client thấy đủ kết quả; Markdown lệch dù CI xanh                                           | Vượng review PR #154; chạy Prettier trực tiếp trên file (CI bỏ qua `docs/`)                                                  | Ghi riêng mốc log worker và số đo của client; căn lại bảng                                                            |
| Appeals (T03)            | Không có test bắt việc bỏ khoá trong `decideAppeal`; đọc giờ appeal sau khi giữ khoá                                                 | Vượng viết script riêng khi review                                                                                           | Test đỏ trước khi sửa (mutation 11)                                                                                   |
| Màn sinh viên (T04)      | Hộp thoại khiếu nại trim lời giải thích, trái contract; fixture cũng trim nên test không bắt                                         | Ghép web với API thật (#130)                                                                                                 | Gửi nguyên văn; test gọi client web tới Fastify thật                                                                  |
| Sửa lab (T05)            | Bản đầu cho thêm ràng buộc và tăng mức trừ khi lab đã mở                                                                             | Đối chiếu FAQ-07                                                                                                             | Chặn ở API, thêm test đúng thời điểm mở                                                                               |
| Hồ sơ (T11)              | Bản nháp `PA5.md` ghi log "redact cả prompt" và mô tả FAQ-07 thiếu ý                                                                 | Đối chiếu `src/observability/logger.ts` và AI-LOG T05 trước khi commit                                                       | Ghi đúng danh sách field bị redact và đúng phạm vi FAQ-07                                                             |

## Nhật ký theo phần

### Deployment: `/version`, Caddy, deploy và rollback (T07)

Tool: Antigravity assistant (Gemini 4); Codex cho cấu hình Caddy SSE của TA.
Asked for: endpoint `GET /version` và footer, Caddy phục vụ SPA `/app/` và SSE không nén, `deploy.sh`/`rollback.sh`, runbook, deploy thật lên VPS và diễn tập rollback.
Kept: `loadBuildVersion` chỉ trả 4 field theo contract; route SSE riêng có `flush_interval -1`, không qua `encode`.
Changed: `deploy.sh` build trước rồi mới dừng `api`/`worker` (tránh downtime lúc build); `/app/assets/*` thiếu file trả 404 thay vì HTML; runbook sửa lệnh seed và kiểm checksum 17 bảng PA04 trước và sau migration.
Rejected: `try_files` chung cho cả assets; để rollback tìm `deploy.sh` sau khi checkout.
By hand: Phúc chạy deploy và rollback trên VPS; Vượng kiểm chéo rollback và tài khoản. Nguồn: [AI-LOG T07](docs/evidence/PA05/T07/AI-LOG.md), [evidence T07](docs/evidence/PA05/T07/README.md).

### Dashboard, logs, traces và alert (T06)

Tool: Antigravity assistant (Gemini 4).
Asked for: log JSON có redact, `traceparent` qua `jobs.trace_context`, 10 metric, dashboard 7 panel và alert theo ADR 0004.
Kept: `hard_rules.evaluated` ghi `modelCallSkipped: true` và không mở span `model.call` khi hard rules đã quyết hết constraint; span `model.call` ghi model, token và chi phí.
Changed: thứ tự khởi động telemetry, bucket histogram, lazy-load SDK OpenTelemetry để API khởi động lại khoảng 0,33 s (PR #123).
Rejected: import tĩnh SDK ở đầu file; đưa cấu hình Grafana Cloud thật vào PR #118 khi chưa có VPS chạy bản PA05.
By hand: Phúc nối Grafana Cloud, sửa panel chi phí và cấp quyền Viewer; Vỹ kiểm bằng tài khoản Viewer (Loki, Tempo, grep log không có key hay danh tính). Nguồn: [AI-LOG T06](docs/evidence/PA05/T06/AI-LOG.md), [Issue #70](https://github.com/2609-AWAD-23-3/leetkob/issues/70).

### Load script và load test (T08)

Tool: Claude Code (`claude-opus-5-5`) làm worker qua Orca, rồi phiên lead; Claude in Chrome để chụp dashboard; SSH chỉ đọc.
Asked for: `load/` chạy trong container chỉ với base URL và credentials; 80 tài khoản nộp trong 10 giây; báo cáo đủ số của tiêu chí 4; chạy trên production, tìm thành phần bão hoà và sửa.
Kept: một `Idempotency-Key` cho mọi lần thử của một sinh viên; đọc kết quả qua SSE; chi phí chỉ lấy từ metrics, không ước lượng.
Changed: chạy 2 worker (`WORKER_REPLICAS`, commit `6763e71`) sau khi log worker cho thấy một worker bận 250,9/252,1 giây; chạy lại: drain giảm 37%, p95 từ 238,2 s xuống 148,1 s, không TLE.
Rejected: `WORKER_ALLOW_SIMULATED_JUDGE` (bỏ qua sandbox, chỉ đạt 0–4 điểm); autoscale trên VM 2 vCPU; 3 worker khi chưa đo CPU-time từng bài.
By hand: Vỹ tự nhập mật khẩu và chạy load test; Phúc review và deploy. Nguồn: [AI-LOG T08](docs/evidence/PA05/T08/AI-LOG.md), [`load/RESULT.md`](load/RESULT.md).

### Post-mortem (T09)

Tool: OpenAI Codex.
Asked for: post-mortem cho lần load test làm hàng đợi vượt SLO, đủ 7 phần, mỗi mốc timeline có evidence.
Kept: thời gian từ output load test, log worker và lịch sử alert Grafana; mốc 70 giây ghi là giả thuyết.
Changed: thêm mốc alert về Normal từ Grafana History; tách thời gian drain đo ở client với mốc log worker.
Rejected: chỉ dẫn link Grafana cho mốc 14:06 (người đọc cần đăng nhập) nên trích sự kiện vào file evidence.
By hand: Phúc chọn sự cố và review; Vượng review. Nguồn: [AI-LOG T09](docs/evidence/PA05/T09/AI-LOG.md), [post-mortem](docs/postmortem/2026-12-13-judge-queue-slo.md).

### Publishing, appeals và real-time (T01–T05, T10, T14)

- **T01, plan và contract** (Claude Code): thứ tự kiểm appeal cố định để A1, A2 ra đúng error có tên; không reopen theo FAQ-14. Vượng review bắt mâu thuẫn "mã mời hoặc TA thêm" giữa plan và contract. [AI-LOG](docs/evidence/PA05/T01/AI-LOG.md)
- **T14, schema** (Claude Code): migration `0010`, trigger chặn reopen appeal và khoá review sau Publish; bác chặn `TRUNCATE` vì làm hỏng `reset()` của test. [AI-LOG](docs/evidence/PA05/T14/AI-LOG.md)
- **T02, lớp và tài khoản** (Claude Code): luật username và mật khẩu gộp về `src/shared/accounts.ts` sau review của Vượng; bác cho TA thêm sinh viên bằng username. [AI-LOG](docs/evidence/PA05/T02/AI-LOG.md)
- **T03, điểm và appeals** (Claude Code, Codex): một hàm `computeMark` dùng chung cho hai store; test đồng thời mở sẵn kết nối để race có thật. [AI-LOG](docs/evidence/PA05/T03/AI-LOG.md)
- **T04, real-time cho sinh viên** (Codex qua Orca, lead Claude Code): SSE qua `LISTEN/NOTIFY`, trường `counted` do server trả; kiểm trên deployment bằng click. [AI-LOG](docs/evidence/PA05/T04/AI-LOG.md)
- **T05, màn TA và admin** (Claude Code, Codex): review queue, gia hạn, chọn khoảng dòng bằng chứng, sửa lab trước bài nộp đầu tiên. [AI-LOG](docs/evidence/PA05/T05/AI-LOG.md)
- **T10, real-time cho TA** (Codex): event chỉ chứa ID, stream sinh viên dùng allowlist; bỏ allowlist thì test đỏ. [AI-LOG](docs/evidence/PA05/T10/AI-LOG.md)
- **T12, sửa reservation G4** (Antigravity): bản đầu chỉ gia hạn khi job còn chạy, Vượng bắt; bản sửa gia hạn cả trong `runFlush()`. [AI-LOG](docs/evidence/PA05/T12/AI-LOG.md)

### Giao diện (T13)

Tool: Claude Code (thiết kế, prototype), Codex CLI (`gpt-6.2-sol`, implement); lead Claude Code review và commit.
Kept: chạy giao diện thật, chụp ảnh và kiểm tương phản sau mỗi đợt; một PR cho nhiều đợt.
Rejected: `Breadcrumbs` rơi về nhãn "Lỗi" cho route mới (Vượng phát hiện khi ghép trang T05); sidebar không cập nhật sau SSE (Phúc review #149).
Nguồn: [AI-LOG T13](docs/evidence/PA05/T13/AI-LOG.md).

### Walkthrough (T15)

- 13/12, Codex Computer Use trên preview `967e3c4`: lượt A2 đầu đọc nhầm phản hồi đăng nhập cũ của Swagger; kiểm `/auth/me` thấy phiên là Student Two, chạy lại đúng tài khoản thì nhận `404 submission-not-found`. [AI-LOG](docs/evidence/PA05/T15/AI-LOG.md)
- 13/12, Claude Code qua Claude in Chrome: Vỹ đăng nhập từng tài khoản, assistant thao tác sáu bước, A1, A2 và TA lớp khác; mỗi lần gọi API trước khi chạy A1/A2 đều kiểm `/auth/me`. Kết quả khớp biên bản ([Issue #114](https://github.com/2609-AWAD-23-3/leetkob/issues/114#issuecomment-7675311461)).

### Checker và kiểm tra bằng chứng (T16)

Ngày 20/12, Codex hỗ trợ viết ca đối chứng, sửa nhận diện lời gọi C++ và hướng dẫn kiểm tra nhánh thoát sớm. Một lượt tại `627ff97` trừ oan một ca hợp lệ về thao tác tại chỗ. Sau sửa, ba lượt tại `03b15b8` đều không trừ oan trên hai bộ nội bộ. Phúc chấm lại artifact, Vượng kiểm nhãn và các ca che khuất tên. Codex tích hợp #178 từ `develop` vào #172 sau khi cả hai duyệt `aa256ca`. [Nhật ký T16](docs/evidence/PA05/T16/AI-LOG.md) và [bằng chứng](docs/evidence/PA05/T16/README.md) ghi các lượt kiểm tra và giới hạn.

### Hồ sơ và bản nộp (T11)

Tool: Claude Code (`claude-opus-5-5`), phiên lead.
Asked for: `PA5.md` đủ mục nộp bài, README và AI-LOG ghi model production và chi phí một lab, `SELF_ASSESSMENT_REPORT.md` theo rubric PA05.
Kept: số chi phí lấy từ `load/RESULT.md` (metrics và `model_calls`), không ước lượng; điểm tự chấm có evidence cho từng dòng.
Kế hoạch ban đầu là thêm link recording bằng một commit sau tag `pa5`. Nhóm thay đổi cách bàn giao ngày 18/12.
Rejected: mở PR riêng chỉ để tick checklist (Vỹ yêu cầu gộp vào PR của task); dời tag `pa5` lên commit có link recording.
By hand: Vỹ chốt thứ tự đóng gói, quay recording, đóng zip và kèm `ACCESS.md`; Vượng review.

Ngày 15/12, Codex kiểm tra `GET /version` và sửa mục 1 của `PA5.md` để phân biệt bản preview với các bước xác minh sau khi deploy `pa5`. [Nhật ký kiểm tra T11](docs/evidence/PA05/T11/AI-LOG.md) ghi kết quả và giới hạn kiểm chứng.

Ngày 18/12, Codex thêm liên kết thư mục Google Drive do Vỹ cung cấp vào [mục 6.3 của PA5.md](PA5.md#63-walkthrough-recording) trước khi gắn tag. Truy cập không đăng nhập trả HTTP 200 và đúng tên thư mục. Sau khi triển khai `pa5`, nhóm cần quay, tải video lên và kiểm tra phát video không đăng nhập trước khi nộp.
