# Load test result — PA05-T08

> **BẢN NHÁP — LOCAL RUN, KHÔNG PHẢI LẦN CHẠY CHÍNH THỨC.** Đây là lần chạy đầu tiên trên stack dựng ở máy dev, không phải deployment public. Lần chạy chính thức sẽ dùng URL public sau khi Phúc deploy bản PA05 (T06/T07). Các mục TODO ở cuối file.

## Lần chạy 1 — local, 2026-12-09 18:02:25Z (01:02 ngày 10/12 giờ VN)

| Mục         | Giá trị                                                                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base URL    | `http://host.docker.internal:3108` (API local trên máy dev, container load đi qua Docker Desktop)                                                                          |
| Commit chạy | `09ca6b40cd4a38f77d4cdcb96af6b203c8d72b56` (`origin/develop`; `/version` trả đúng hash này)                                                                                |
| Image load  | `leetkob-load` build từ `load/` của working tree T08 (chưa commit); sau lần chạy chỉ sửa một dòng theo lint ở `run.mjs` (`catch (error)` thành `catch`), không đổi hành vi |
| Profile lab | `hard-rules`: máy dev không có model key, xem "Giới hạn"                                                                                                                   |
| Kết quả     | 80/80 được nhận, 80/80 có kết quả cuối (`judged`, AC), 0 bài tạo hai lần, 0 response 5xx, exit 0                                                                           |

### Stack

- Postgres 17 (`postgres:17-alpine`, container riêng `127.0.0.1:5434`, giới hạn 512 MiB), DB mới; `scripts/db-migrate.mjs` áp 10 migration tới `0010`.
- Tài khoản: `scripts/seed-load.mjs --confirm-load-seed` với `DEPLOY_LOAD_PASSWORD` sinh ngẫu nhiên cho máy local (không ghi ra file trong repo), kết quả `81 added`.
- API `node dist/api/server.js` (`NODE_ENV=production`, `127.0.0.1:3108`) và **một** worker `node dist/worker/index.js`. Production cũng có một service `worker`, và mỗi worker chấm một job một lúc.
- Sandbox: image `leetkob-sandbox:pa03` build từ `docker/sandbox.Dockerfile`, worker gọi qua Docker như production. `npm run test:sandbox` chạy ngay trước lần đo: 16/16 pass, gồm M1–M9 ([sandbox-m1-m9.txt](../docs/evidence/PA05/T08/sandbox-m1-m9.txt)).
- Trước lần đo có hai lần smoke 2 sinh viên trên cùng DB. Mỗi lần smoke tạo lab riêng, nên không tính vào lab được đo.

### Lệnh chính xác

```bash
docker build -t leetkob-load load
export LOAD_PASSWORD=...   # mật khẩu local của seed-load, không in ra
docker run --rm -e LOAD_BASE_URL=http://host.docker.internal:3108 -e LOAD_PASSWORD \
  -e LOAD_LAB_PROFILE=hard-rules -e "LOAD_LABEL=local run, not the official run" leetkob-load
```

### Output đầy đủ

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

### Thành phần bão hòa đầu tiên: judge worker (1 worker, 1 job một lúc)

Bằng chứng ([worker-jobs-local-run.txt](../docs/evidence/PA05/T08/worker-jobs-local-run.txt), log `job.claimed`/`job.completed` của worker):

- Worker nhận job đầu lúc 18:02:31.8Z và xong job thứ 80 lúc 18:04:44.4Z, tức 132.6 giây. Tổng thời gian bận của 80 job là 131.6 giây (mỗi job từ 1.65 giây ở p50 tới 1.81 giây ở max: compile và 3 test, mỗi bước là một container sandbox). Khoảng nghỉ giữa hai job ở p50 là 13 ms và cao nhất là 18 ms. Nghĩa là worker bận gần như 100% từ đầu tới cuối và hàng đợi luôn có job chờ.
- Thứ tự xong tăng tuyến tính, khoảng 18–19 bài mỗi 30 giây theo các dòng `waiting:` trong output. Latency vì vậy tỉ lệ với vị trí trong hàng đợi: p50 65.6 giây, p95 124 giây, gần bằng thời gian drain.
- Phía intake không bão hòa: 80 request nhận xong trong 2.5 giây, toàn bộ 201, không 429, không 5xx. 80 stream SSE mở đủ và đưa kết quả về cho cả 80 bài.
- Postgres lấy mẫu mỗi khoảng 3 giây ([sampler-local-run.txt](../docs/evidence/PA05/T08/sampler-local-run.txt)): CPU cao nhất 16%, bộ nhớ dưới 75 MiB / 512 MiB. Không lần lấy mẫu nào thấy quá 1 container sandbox cùng lúc, đúng với một worker chấm tuần tự.

Kết luận tạm: với một worker, thời gian drain xấp xỉ 80 nhân thời gian một job. Khi có model, mỗi job còn cộng thêm thời gian gọi model, nên drain trên production sẽ dài hơn con số local. Việc cần quyết sau lần chạy chính thức là chạy nhiều worker (worker đã dùng lease nên chạy song song được) và giới hạn bao nhiêu worker để không vượt CPU/RAM của VM hay rate limit của model. Chưa có commit nào sửa vì điểm bão hòa này.

### Giới hạn của lần chạy này

- **Không gọi model:** máy dev không có model key, và client model luôn gọi `https://api.anthropic.com`. Worker bắt buộc phải có `MODEL_API_KEY` mới khởi động, nên lần chạy dùng giá trị giữ chỗ `local-placeholder-no-model-call`, không phải key. Lab profile `hard-rules` chỉ có ràng buộc ban list, nên worker bỏ qua bước model (`modelCallSkipped`) và không có request nào ra ngoài. Report vì vậy ghi "reached the model: 0" và 80 hard-rule verdict, và file journal model call (`WORKER_MODEL_CALL_JOURNAL_PATH`) không được tạo. Số bài tới model và chi phí thật phải lấy từ lần chạy chính thức với profile `model`.
- **Chi phí:** `unavailable`. API không trả chi phí, và local không có Prometheus/Grafana.
- **429:** lần này không gặp 429 (giới hạn nộp bài là 10 request/phút mỗi sinh viên, giới hạn login là 120/phút mỗi IP). Đường retry được kiểm bằng unit test (`tests/unit/load-test.test.mjs`) và replay check: 80/80 request gửi lại cùng key nhận về cùng submission id, kèm `Idempotent-Replayed: true`, và server vẫn chỉ có 80 dòng.
- Máy dev là Windows và Docker Desktop, đồng thời có một cụm kind khác đang chạy. Thời gian tuyệt đối vì vậy không đại diện cho VM production.

## TODO cho lần chạy chính thức

- [ ] Phúc deploy bản PA05 (T06/T07) và seed tài khoản load trên production (lệnh ở [README.md](README.md#production-phúc-chạy-sau-khi-deploy-bản-pa05)).
- [ ] Chạy với URL public, `LOAD_LAB_PROFILE=model`, có `LOAD_PROMETHEUS_URL` nếu T06 cấp quyền read-only, rồi ghi ngày giờ, URL, commit và output đầy đủ.
- [ ] Screenshot dashboard T06 chụp trong lúc chạy.
- [ ] Thành phần bão hòa đầu tiên trên production, kèm commit đã sửa vì điều đó.
- [ ] Ghi lệnh chính xác vào `PA5.md`.
