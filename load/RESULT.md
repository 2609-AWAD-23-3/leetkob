# Load test result — PA05-T08

Kết quả load test 80 submissions trên deployment công khai. Lần chạy chính thức ở mục 1. Thay đổi vì thành phần bão hòa ở mục 1.6; lần chạy lại sau khi deploy thay đổi đó ở mục 2. Lần chạy local trước đó giữ ở cuối file để đối chiếu.

## 1. Lần chạy chính thức — production, 2026-12-13 06:51:32Z (13:51 giờ VN)

| Mục         | Giá trị                                                                                                               |
| ----------- | --------------------------------------------------------------------------------------------------------------------- |
| Base URL    | `https://app.flytest.io.vn`                                                                                           |
| Commit chạy | `13dd03def285c3e10e37721d61e31bbf752d5665` (`/version` trả đúng hash này)                                             |
| Profile lab | `model`: một ràng buộc semantic, nên mỗi bài AC đi qua sandbox, hard rules rồi tới model                              |
| Hạ tầng     | VPS 2 vCPU, 3,8 GB RAM; Docker Compose gồm `api`, **một** `worker`, `postgres`, `caddy`                               |
| Lab         | `0960b6d5-612a-45ff-9cfd-aa07f0a6f520`, tạo mới bởi script                                                            |
| Kết quả     | 80/80 được nhận, 80/80 có kết quả cuối (`judged`, AC), 0 bài tạo hai lần, 0 response 5xx, 0 lần 429, drain 255,3 giây |

### 1.1 Lệnh chính xác

Chạy trong Git Bash trên máy của Vỹ. Mật khẩu chung của 81 tài khoản load test được nhập ẩn, không ghi vào file hay lịch sử lệnh:

```bash
docker build -t leetkob-load load
read -rs LOAD_PASSWORD && export LOAD_PASSWORD
docker run --rm -e LOAD_BASE_URL=https://app.flytest.io.vn -e LOAD_PASSWORD \
  -e LOAD_COST_METRIC=leetkob_lab_model_spend_usd_USD \
  -e "LOAD_LABEL=official run 13/12" leetkob-load | tee load/run-2026-12-13.txt
```

Container không mount gì, chỉ có network. `LOAD_COST_METRIC` chỉ có tác dụng khi có thêm `LOAD_PROMETHEUS_URL`; lần này không có URL đó, xem mục 1.3.

### 1.2 Output

Bản đầy đủ (gồm JSON) ở [official-run-2026-12-13.txt](../docs/evidence/PA05/T08/official-run-2026-12-13.txt).

```text
LeeTKOB load test — official run 13/12
base URL           https://app.flytest.io.vn
server version     13dd03def285c3e10e37721d61e31bbf752d5665
lab                0960b6d5-612a-45ff-9cfd-aa07f0a6f520 (model)
started            2026-12-13T06:51:32.406Z
students           80, first attempts sent within 1.999s
accepted           80/80
final result       80/80 (judged=80)
judge verdicts     AC=80
failed (by status) none
responses          201=80; 5xx=0
retries            0 (replayed responses: 0)
replay same key    80/80 returned the same submission (80 marked Idempotent-Replayed, 0 different, 0 other status)
created twice      0 students (0 extra rows; server lists 80 rows)
latency submit->final  p50=126.9s p95=238.2s max=253.4s
queue drain        255.3s from first submit, 253.3s after last accepted
reached the model  80 submissions (80 model verdicts, 80 hard-rule verdicts)
model cost         unavailable: the public API does not expose model spend; set LOAD_PROMETHEUS_URL (read-only metrics) to read it
```

### 1.3 Model và chi phí

Script báo `model cost unavailable` vì API công khai không trả chi phí và lần chạy không có URL Prometheus chỉ đọc. Chi phí đọc từ hai nguồn khác, khớp nhau:

- Bảng `model_calls` trên production (đọc qua SSH, chỉ đếm và cộng): 80 lần gọi `claude-haiku-5-5`, 80/80 có request id của provider, `outcome=ok` cả 80. Tổng 97.920 token vào, 5.488 token ra, **0,012536 USD**. Latency mỗi lần gọi p50 1.222 ms, p95 1.340 ms.
- Panel "Model Spend vs Lab Cost Cap (USD)" trên dashboard: series `spend 0960b6d5-…` của lab này, nằm rất xa cap 1 USD (ảnh 3 bên dưới).

Không bài nào bị `cost_cap` hay `unsure`: script đếm 80 model verdict và 80 hard-rule verdict.

### 1.4 Dashboard trong lúc chạy

Dashboard T06 "LeeTKOB PA05 Observability & SLO" trên Grafana Cloud, khung 15 phút, giờ VN:

| Ảnh                                                                   | Nội dung                                                                                                                  |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [1](../docs/evidence/PA05/T08/screens/official-01-queue-peak.jpg)     | 13:53: Queue depth lên khoảng 63 job, request rate tăng, Judge Duration p50 khoảng 1,75 s và p95 khoảng 2,4 s             |
| [2](../docs/evidence/PA05/T08/screens/official-02-oldest-job-age.jpg) | 13:55: queue còn khoảng 25 job, oldest unfinished job age lên khoảng 3 phút                                               |
| [3](../docs/evidence/PA05/T08/screens/official-03-spend-slo.jpg)      | Model Spend theo lab và cap 1 USD; SLO "% submissions judged ≤ 60s" xuống 85,7%                                           |
| [4](../docs/evidence/PA05/T08/screens/official-04-slo-30.jpg)         | SLO xuống 30% khi các bài cuối hàng đợi có kết quả                                                                        |
| [5](../docs/evidence/PA05/T08/screens/official-05-alert-history.jpg)  | Alert history: `SubmissionResultSLOBurn` Pending 13:53 → **Firing 13:55**; `QueueStuck` Pending 13:55 rồi về Normal 13:57 |

### 1.5 Thành phần bão hòa đầu tiên: judge worker (1 worker, 1 job một lúc)

Bằng chứng chính là log `job.claimed`/`job.completed` của worker cho lab này ([worker-jobs-official-run.txt](../docs/evidence/PA05/T08/worker-jobs-official-run.txt)):

- 80 bài được nhận trong 2 giây (`submitted_at` từ 06:51:45.857Z tới 06:51:47.858Z). Worker nhận job đầu lúc 06:51:45.945Z và xong job thứ 80 lúc 06:55:58.069Z, tức 252,1 giây.
- Tổng thời gian bận là 250,9 giây trên 252,1 giây (99,5%). Mỗi job mất p50 3,09 s, p95 3,62 s: bước chấm khoảng 1,75 s (panel Judge Duration, wall-clock đo bằng `performance.now()` quanh lời gọi chấm, gồm cả khởi động container và overhead của Docker), model khoảng 1,2 s (bảng `model_calls`). Khoảng nghỉ giữa hai job p50 15 ms, không có hai job nào chạy chồng nhau.
- Vì vậy latency tỉ lệ với vị trí trong hàng đợi: bài đầu có kết quả sau khoảng 3 giây, bài cuối sau 253 giây; p50 126,9 s và p95 238,2 s gần bằng một nửa và toàn bộ thời gian drain.

Các thành phần khác chưa bão hòa:

- **Intake (API):** 80/80 nhận ngay với 201, không 429, không 5xx; 80 stream SSE mở đủ và đưa cả 80 kết quả về.
- **Model:** 80/80 lần gọi `ok`, latency ổn định (p95 1,34 s), không lỗi rate limit, chi phí rất xa cap.
- **CPU và memory của VPS:** worker chỉ chạy một sandbox một lúc, mỗi sandbox tối đa 1 CPU và 256 MB, nên lần chạy này chỉ dùng tới khoảng một nửa CPU. Lần này không lấy mẫu CPU trên VPS; nhận định dựa trên cấu hình sandbox và việc job không chạy chồng nhau.

So với lần chạy local (mục cuối), mỗi job dài hơn khoảng 1,3 s do có bước gọi model, nên drain dài gấp khoảng 1,9 lần (255 s so với 133 s).

### 1.6 Thay đổi vì điều đó

Commit [`6763e71`](https://github.com/2609-AWAD-23-3/leetkob/commit/6763e712d62feed8490abda2123f408f58171147): `deploy/compose.yml` chạy `worker` với `deploy.replicas: ${WORKER_REPLICAS:-2}`, thêm `WORKER_REPLICAS=2` vào `deploy/.env.example`.

- **Vì sao chạy song song an toàn:** worker nhận job bằng `FOR UPDATE SKIP LOCKED` (`src/db/postgres/job-queue.ts`), nên hai worker không nhận trùng job. Ngân sách model khóa theo lab (`src/db/postgres/verdicts.ts`), nên chạy song song không vượt cost cap. Mỗi worker có id ngẫu nhiên và tên container sandbox ngẫu nhiên. Các panel hàng đợi và chi phí dùng `max(...)`, nên nhiều worker không làm số bị cộng đôi.
- **Vì sao là 2:** bằng số vCPU. Mỗi job gồm khoảng 1,75 s wall-clock cho bước chấm và khoảng 1,2 s chờ model (gần như không tốn CPU). Với 2 worker, bước chấm của job này có thể chạy trong lúc job kia chờ model. Giả thuyết: drain giảm còn khoảng một nửa (khoảng 130 s), p95 khoảng 120 s. Mục 2 kiểm giả thuyết này.
- **Vì sao không nhiều hơn:** mỗi sandbox chạy với `--cpus 1`, còn VPS có 2 vCPU và phải chạy cả API, Postgres, Caddy. Chạy nhiều sandbox hơn số CPU làm các sandbox tranh CPU; giới hạn wall time (gấp 3 lần CPU time) khi đó có thể biến bài đúng thành TLE.
- **Giả thuyết về trần của VPS này (chưa kiểm):** nếu phần lớn 1,75 s của bước chấm là CPU thì 80 bài cần khoảng 140 CPU-giây, chia cho 2 vCPU là khoảng 70 giây, và thêm worker sẽ không đưa drain xuống dưới mức đó. Số 1,75 s là wall-clock, có thể gồm thời gian chờ và overhead của Docker, nên con số 70 giây và kết luận "cần thêm CPU để p95 dưới 60 giây" chỉ là giả thuyết. Lần chạy lại ở mục 2 sẽ lấy mẫu CPU của VPS (`docker stats` và tải CPU) để kiểm. Tự scale số worker theo độ sâu hàng đợi chỉ đáng làm nếu lần đo đó cho thấy CPU chưa phải giới hạn, hoặc khi có thêm máy để scale ra.
- **SLO 60 giây:** là SLO nhóm chọn ở ADR 0004 cho tiêu chí 3, không phải yêu cầu của tiêu chí 4. Với 80 bài dồn cùng lúc, SLO này bị vi phạm và alert `SubmissionResultSLOBurn` đã fire đúng như thiết kế (ảnh 5).

### 1.7 Nếu lần chạy của người chấm khác số ở đây

- Nếu production đã chạy 2 worker (sau khi deploy mục 1.6), p95 dự kiến thấp hơn con số ở mục 1 khoảng một nửa. Số đo sau khi deploy ở mục 2.
- Nếu người chấm chạy khi lab khác cũng đang có bài chờ, bài của load test xếp sau các bài đó trong cùng hàng đợi, nên p95 cao hơn tương ứng.

## 2. Lần chạy lại sau khi deploy 2 worker

Chưa chạy: chờ PR của mục 1.6 merge và deploy. Sẽ ghi ngày giờ, commit, số container `worker` đang chạy, output (gồm verdict theo loại, đặc biệt TLE), p95, queue drain, mẫu CPU của VPS trong lúc chạy, và so sánh với mục 1.

## 3. Các lần chạy trước

### Lần chạy 1 — local (bản nháp), 2026-12-09 18:02:25Z (01:02 ngày 10/12 giờ VN)

| Mục         | Giá trị                                                                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base URL    | `http://host.docker.internal:3108` (API local trên máy dev, container load đi qua Docker Desktop)                                                                          |
| Commit chạy | `09ca6b40cd4a38f77d4cdcb96af6b203c8d72b56` (`origin/develop`; `/version` trả đúng hash này)                                                                                |
| Image load  | `leetkob-load` build từ `load/` của working tree T08 (chưa commit); sau lần chạy chỉ sửa một dòng theo lint ở `run.mjs` (`catch (error)` thành `catch`), không đổi hành vi |
| Profile lab | `hard-rules`: máy dev không có model key, xem "Giới hạn"                                                                                                                   |
| Kết quả     | 80/80 được nhận, 80/80 có kết quả cuối (`judged`, AC), 0 bài tạo hai lần, 0 response 5xx, exit 0                                                                           |

#### Stack

- Postgres 17 (`postgres:17-alpine`, container riêng `127.0.0.1:5434`, giới hạn 512 MiB), DB mới; `scripts/db-migrate.mjs` áp 10 migration tới `0010`.
- Tài khoản: `scripts/seed-load.mjs --confirm-load-seed` với `DEPLOY_LOAD_PASSWORD` sinh ngẫu nhiên cho máy local (không ghi ra file trong repo), kết quả `81 added`.
- API `node dist/api/server.js` (`NODE_ENV=production`, `127.0.0.1:3108`) và **một** worker `node dist/worker/index.js`. Production cũng có một service `worker`, và mỗi worker chấm một job một lúc.
- Sandbox: image `leetkob-sandbox:pa03` build từ `docker/sandbox.Dockerfile`, worker gọi qua Docker như production. `npm run test:sandbox` chạy ngay trước lần đo: 16/16 pass, gồm M1–M9 ([sandbox-m1-m9.txt](../docs/evidence/PA05/T08/sandbox-m1-m9.txt)).
- Trước lần đo có hai lần smoke 2 sinh viên trên cùng DB. Mỗi lần smoke tạo lab riêng, nên không tính vào lab được đo.

#### Lệnh chính xác

```bash
docker build -t leetkob-load load
export LOAD_PASSWORD=...   # mật khẩu local của seed-load, không in ra
docker run --rm -e LOAD_BASE_URL=http://host.docker.internal:3108 -e LOAD_PASSWORD \
  -e LOAD_LAB_PROFILE=hard-rules -e "LOAD_LABEL=local run, not the official run" leetkob-load
```

#### Output đầy đủ

stderr (tiến độ), rồi stdout (report). Bản gốc nằm ở [local-run-2026-12-09.txt](../docs/evidence/PA05/T08/local-run-2026-12-09.txt).

```text
[    0.0s] server version: 09ca6b40cd4a38f77d4cdcb96af6b203c8d72b56
[    0.2s] created lab 8373941f-14cd-4a82-8fdd-ae2a75062eee (hard-rules)
[    0.2s] logging in 80 students
[    5.7s] SSE streams open: 80/80
[    5.7s] sending 80 submissions over 2000ms
[    8.2s] accepted 80/80; first attempts spanned 2.00s
[   38.2s] waiting: 18/80 final, 62 pending
[   68.6s] waiting: 37/80 final, 43 pending
[   98.9s] waiting: 56/80 final, 24 pending
[  129.1s] waiting: 74/80 final, 6 pending
[  138.9s] all accepted submissions are final
LeeTKOB load test — local run, not the official run
base URL           http://host.docker.internal:3108
server version     09ca6b40cd4a38f77d4cdcb96af6b203c8d72b56
lab                8373941f-14cd-4a82-8fdd-ae2a75062eee (hard-rules)
started            2026-12-09T18:02:25.498Z
students           80, first attempts sent within 2.001s
accepted           80/80
final result       80/80 (judged=80)
judge verdicts     AC=80
failed (by status) none
responses          201=80; 5xx=0
retries            0 (replayed responses: 0)
replay same key    80/80 returned the same submission (80 marked Idempotent-Replayed, 0 different, 0 other status)
created twice      0 students (0 extra rows; server lists 80 rows)
latency submit->final  p50=65.6s p95=124s max=130.7s
queue drain        132.7s from first submit, 130.7s after last accepted
reached the model  0 submissions (0 model verdicts, 80 hard-rule verdicts)
model cost         unavailable: the public API does not expose model spend; set LOAD_PROMETHEUS_URL (read-only metrics) to read it
--- JSON ---
{
  "meta": {
    "label": "local run, not the official run",
    "baseUrl": "http://host.docker.internal:3108",
    "version": "09ca6b40cd4a38f77d4cdcb96af6b203c8d72b56",
    "labId": "8373941f-14cd-4a82-8fdd-ae2a75062eee",
    "labProfile": "hard-rules",
    "spreadMs": 2000,
    "sseStreamsOpen": 80,
    "finalSeenVia": {
      "sse": 80
    }
  },
  "startedAt": "2026-12-09T18:02:25.498Z",
  "students": 80,
  "sendWindowSeconds": 2.001,
  "accepted": 80,
  "withFinalResult": 80,
  "notFinalAtTimeout": 0,
  "timedOut": false,
  "finalStatuses": {
    "judged": 80
  },
  "judgeVerdicts": {
    "AC": 80
  },
  "failedByStatus": {},
  "responsesByStatus": {
    "201": 80
  },
  "responses5xx": 0,
  "retries": 0,
  "replayedResponses": 0,
  "duplicates": {
    "studentsWithMoreThanOne": 0,
    "extraSubmissions": 0,
    "serverRowsListed": 80
  },
  "latencySeconds": {
    "from": "first submit attempt sent -> final status seen by the client",
    "p50": 65.6,
    "p95": 124,
    "max": 130.7
  },
  "queueDrainSeconds": {
    "fromFirstSubmit": 132.7,
    "fromLastAccepted": 130.7
  },
  "replayCheck": {
    "sent": 80,
    "sameSubmission": 80,
    "markedReplayed": 80,
    "differentSubmission": 0,
    "otherStatus": 0
  },
  "model": {
    "available": true,
    "source": "TA GET /labs/:labId/review-items (verdict source)",
    "submissions": 0,
    "modelVerdicts": 0,
    "hardRuleVerdicts": 80,
    "notSent": {}
  },
  "cost": {
    "available": false,
    "reason": "the public API does not expose model spend; set LOAD_PROMETHEUS_URL (read-only metrics) to read it"
  }
}
```

#### Thành phần bão hòa đầu tiên: judge worker (1 worker, 1 job một lúc)

Bằng chứng ([worker-jobs-local-run.txt](../docs/evidence/PA05/T08/worker-jobs-local-run.txt), log `job.claimed`/`job.completed` của worker):

- Worker nhận job đầu lúc 18:02:31.8Z và xong job thứ 80 lúc 18:04:44.4Z, tức 132.6 giây. Tổng thời gian bận của 80 job là 131.6 giây (mỗi job từ 1.65 giây ở p50 tới 1.81 giây ở max: compile và 3 test, mỗi bước là một container sandbox). Khoảng nghỉ giữa hai job ở p50 là 13 ms và cao nhất là 18 ms. Nghĩa là worker bận gần như 100% từ đầu tới cuối và hàng đợi luôn có job chờ.
- Thứ tự xong tăng tuyến tính, khoảng 18–19 bài mỗi 30 giây theo các dòng `waiting:` trong output. Latency vì vậy tỉ lệ với vị trí trong hàng đợi: p50 65.6 giây, p95 124 giây, gần bằng thời gian drain.
- Phía intake không bão hòa: 80 request nhận xong trong 2.5 giây, toàn bộ 201, không 429, không 5xx. 80 stream SSE mở đủ và đưa kết quả về cho cả 80 bài.
- Postgres lấy mẫu mỗi khoảng 3 giây ([sampler-local-run.txt](../docs/evidence/PA05/T08/sampler-local-run.txt)): CPU cao nhất 16%, bộ nhớ dưới 75 MiB / 512 MiB. Không lần lấy mẫu nào thấy quá 1 container sandbox cùng lúc, đúng với một worker chấm tuần tự.

Kết luận tạm: với một worker, thời gian drain xấp xỉ 80 nhân thời gian một job. Khi có model, mỗi job còn cộng thêm thời gian gọi model, nên drain trên production sẽ dài hơn con số local. Việc cần quyết sau lần chạy chính thức là chạy nhiều worker (worker đã dùng lease nên chạy song song được) và giới hạn bao nhiêu worker để không vượt CPU/RAM của VM hay rate limit của model. Lúc đó chưa có commit nào sửa vì điểm bão hòa này; thay đổi sau lần chạy chính thức ở mục 1.6.

#### Giới hạn của lần chạy này

- **Không gọi model:** máy dev không có model key, và client model luôn gọi `https://api.anthropic.com`. Worker bắt buộc phải có `MODEL_API_KEY` mới khởi động, nên lần chạy dùng giá trị giữ chỗ `local-placeholder-no-model-call`, không phải key. Lab profile `hard-rules` chỉ có ràng buộc ban list, nên worker bỏ qua bước model (`modelCallSkipped`) và không có request nào ra ngoài. Report vì vậy ghi "reached the model: 0" và 80 hard-rule verdict, và file journal model call (`WORKER_MODEL_CALL_JOURNAL_PATH`) không được tạo. Số bài tới model và chi phí thật phải lấy từ lần chạy chính thức với profile `model`.
- **Chi phí:** `unavailable`. API không trả chi phí, và local không có Prometheus/Grafana.
- **429:** lần này không gặp 429 (giới hạn nộp bài là 10 request/phút mỗi sinh viên, giới hạn login là 120/phút mỗi IP). Đường retry được kiểm bằng unit test (`tests/unit/load-test.test.mjs`) và replay check: 80/80 request gửi lại cùng key nhận về cùng submission id, kèm `Idempotent-Replayed: true`, và server vẫn chỉ có 80 dòng.
- Máy dev là Windows và Docker Desktop, đồng thời có một cụm kind khác đang chạy. Thời gian tuyệt đối vì vậy không đại diện cho VM production.

## Việc còn lại

- [ ] Deploy `WORKER_REPLICAS=2` lên production (Phúc), xác nhận `docker compose ps` có 2 container `worker`.
- [ ] Chạy lại cùng lệnh ở mục 1.1, ghi kết quả vào mục 2 và cập nhật `PA5.md`.
