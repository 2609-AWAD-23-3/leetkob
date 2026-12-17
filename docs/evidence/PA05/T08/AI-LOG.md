# AI-LOG — PA05-T08

## 2026-12-10 · Issue #72 · Load script 80 submissions, Dockerfile, lần chạy local đầu tiên

- **Tool:** Claude Code (Orca worker), model Claude Opus 5.5 (`claude-opus-5-5`), effort medium.
- **Asked for:** theo Issue #72 và mục T08 của `docs/plans/PA05.md`: viết `load/` (script và `Dockerfile`) chạy chỉ với base URL và credentials; 80 tài khoản, mỗi tài khoản nộp 1 bài vào cùng lab trong 10 giây; retry 429 mà không tạo bài trùng; báo cáo đủ các số của tiêu chí 4; chạy lần đầu trên stack local; viết `load/RESULT.md` dạng nháp; unit test cho phần thuần. Không chạy gì trên production, không commit hay push.
- **Kept:** dùng lại `scripts/seed-load.mjs` (T14) cho 80 sinh viên và TA. Lab do script tạo mới mỗi lần qua API của TA với `Idempotency-Key`, nên không cần seed lab và các lần chạy không lẫn nhau.
- **Kept:** retry dùng một `Idempotency-Key` cho mọi lần thử của một sinh viên. Đây là cơ chế có sẵn của `POST /labs/:labId/submissions`, không thêm cơ chế phía client.
- **Kept:** đọc kết quả qua SSE `.../submissions/mine/events` như web client, poll `GET /submissions/:id` chỉ để dự phòng. Lần chạy local nhận cả 80 kết quả qua SSE.
- **Kept:** số bài tới model đọc từ `GET /labs/:labId/review-items` của TA (`source: model`, trừ `model_off` và `cost_cap`). Chi phí chỉ đọc từ Prometheus khi có URL read-only; không có thì báo `unavailable`.
- **Kept:** thêm bước replay check (gửi lại mỗi request với cùng key, đếm id trả về và số dòng server) để có con số chứng minh retry không tạo bài trùng, vì lần chạy local không gặp 429 thật.
- **Changed:** thêm `load/lib.mjs`, `load/run.mjs`, `load/Dockerfile`, `load/README.md`, `load/RESULT.md`, `tests/unit/load-test.test.mjs` (10 test) và evidence trong thư mục này. Thêm `load` vào script `lint`.
- **Changed:** nhánh đổi từ `origin/main` sang `origin/develop` và đổi tên thành `feat/pa05-t08-load-test`. Worker hỏi lead trước khi đổi, vì `main` chưa có code PA05 (`seed-load.mjs`, API lớp, SSE). Spec ban đầu của lead ghi sai `main`.
- **Changed:** chạy local bằng profile `hard-rules`, vì máy dev không có model key và client model luôn gọi `api.anthropic.com`. Worker nhận một giá trị giữ chỗ cho `MODEL_API_KEY` chỉ để khởi động, không có lần gọi model nào. `RESULT.md` ghi rõ điều này.
- **Rejected:** chế độ `WORKER_ALLOW_SIMULATED_JUDGE` để chạy nhanh. Chế độ đó bỏ qua sandbox, trong khi tiêu chí 4 chỉ cho 0–4 điểm nếu load test chạy khi tắt sandbox.
- **Rejected:** ràng buộc semantic kèm key giả để "thử" đường model. Request sẽ ra mạng tới provider với key không hợp lệ và không chứng minh được gì.
- **Rejected:** lấy chi phí từ ước lượng trong code (`DEFAULT_ESTIMATED_MODEL_CALL_COST_USD`). Đó là số dự trữ budget, không phải chi phí thật.
- **Rejected:** sửa lệnh seed-load trong `docs/deploy/pa05-runbook.md` (thiếu `--confirm-load-seed` và mật khẩu trong container). Tài liệu đó thuộc T07; lệnh đúng ghi ở `load/README.md` và đã báo lead.
- **Mistakes caught:** bản đầu tính "tất cả bài đã có kết quả" bằng số bài đã nhận tại thời điểm đó, nên có thể kết thúc khi còn bài chưa gửi xong. Phát hiện khi đọc lại code trước lần chạy đầu; sửa bằng cờ `burstDone`.
- **Mistakes caught:** lần smoke 2 sinh viên in report xong nhưng process không thoát và bị `timeout 300` giết (exit 124). Nguyên nhân là timer chờ 15 phút còn treo. Sửa bằng `clearTimeout`, chạy lại thì exit 0.
- **By hand:** Vỹ giao task qua Orca, chốt việc đổi nhánh sang `develop`, review diff, sửa định dạng AI-LOG này và commit. Assistant viết script, test và tài liệu, dựng stack local, chạy load test và ghi kết quả. Lần chạy chính thức trên production, screenshot dashboard và commit sửa thành phần bão hòa còn là TODO.

### Kiểm thử

| Lệnh hoặc kịch bản | Kết quả |
| --- | --- |
| `node --test tests/unit/load-test.test.mjs` | Exit 0, 10/10 |
| `npm run test:sandbox` | Exit 0, 16/16 gồm M1–M9 ([sandbox-m1-m9.txt](sandbox-m1-m9.txt)) |
| Lần chạy local, profile `hard-rules` | Exit 0. 80/80 kết quả cuối, 0 trùng, 0 5xx ([local-run-2026-12-09.txt](local-run-2026-12-09.txt)) |
| `npm run lint`, `npm run format-check`, `npm run type-check`, `npm test`, `git diff --check` | Exit 0. `npm test` 735 pass, 0 fail |

## 2026-12-13 · Issue #72 · Lần chạy chính thức trên production, thành phần bão hòa và thay đổi 2 worker

- **Tool:** Claude Code (lead session qua Orca), model Claude Opus 5.5 (`claude-opus-5-5`); Claude in Chrome để đọc Grafana bằng tài khoản Viewer của Vỹ; SSH chỉ đọc vào VPS.
- **Asked for:** Vỹ chạy load test chính thức sau khi T06 sửa panel chi phí; assistant chụp dashboard trong lúc chạy, đọc kết quả, tìm thành phần bão hòa, viết `load/RESULT.md`, ghi lệnh vào `PA5.md` và đề xuất thay đổi.
- **Kept:** Vỹ tự nhập mật khẩu chung bằng `read -rs` và tự chạy `docker run`; assistant không thấy mật khẩu. Output gốc chuyển nguyên vào [official-run-2026-12-13.txt](official-run-2026-12-13.txt).
- **Kept:** chi phí lấy từ bảng `model_calls` (đếm và cộng, không in code hay tên) vì script báo `unavailable` khi không có URL Prometheus chỉ đọc; đối chiếu với panel Model Spend.
- **Kept:** thành phần bão hòa xác định bằng log `job.claimed`/`job.completed` của worker cho đúng lab ([worker-jobs-official-run.txt](worker-jobs-official-run.txt)): bận 250,9/252,1 giây, không job nào chạy chồng.
- **Changed:** `deploy/compose.yml` chạy `worker` với `deploy.replicas: ${WORKER_REPLICAS:-2}`; `deploy/.env.example` thêm `WORKER_REPLICAS=2`. Kiểm bằng `docker compose config`: mặc định ra `replicas: 2`, đặt `WORKER_REPLICAS=1` ra `replicas: 1`.
- **Changed:** `load/RESULT.md` viết lại: lần chạy chính thức, chi phí, 5 ảnh dashboard, thành phần bão hòa, thay đổi, và giả thuyết về trần khoảng 70 giây của VPS 2 vCPU; lần chạy local chuyển xuống cuối. `PA5.md` mục 4 có lệnh và tóm tắt kết quả.
- **Rejected:** tự scale số worker theo độ sâu hàng đợi (script giám sát hoặc KEDA). Vỹ hỏi; assistant giải thích là trên một VM 2 vCPU, thêm worker lúc cao điểm không thêm năng lực, chỉ đáng làm khi có thêm máy.
- **Rejected:** 3 worker trở lên: mỗi sandbox `--cpus 1`, VPS 2 vCPU còn chạy API và Postgres; tranh CPU có thể biến bài đúng thành TLE do giới hạn wall time.
- **Rejected:** coi SLO 60 giây là yêu cầu của load test. Vỹ hỏi lại; rubric tiêu chí 3 chỉ nêu 60 giây làm ví dụ và tiêu chí 4 không có ràng buộc p95, nên `RESULT.md` ghi rõ đây là SLO nhóm chọn.
- **Mistakes caught:** trước lần chạy, assistant comment trên #70 rằng metric của worker không lên Grafana. Kết luận sai: hai bài dùng để kiểm không gọi model (một bài CE, một lab không có ràng buộc). Bài thử có ràng buộc semantic cho thấy panel đã lên, chỉ panel chi phí sai tên metric (`leetkob_lab_model_spend_usd_USD`). Đã đính chính trên #70.
- **Mistakes caught:** bản phân tích đầu gán toàn bộ 3 giây mỗi job cho sandbox; đối chiếu panel Judge Duration (p50 khoảng 1,75 s) và latency trong `model_calls` (p50 1,22 s) mới tách được phần chấm và phần chờ model.
- **Mistakes caught:** bản đầu của `RESULT.md` coi 1,75 s của Judge Duration là CPU-giây và kết luận chắc chắn có trần khoảng 70 giây. Phúc chỉ ra trong review #151 rằng số đó là wall-clock đo bằng `performance.now()`, có thể gồm thời gian chờ và overhead của Docker. Đã sửa thành giả thuyết và thêm việc lấy mẫu CPU khi chạy lại.
- **By hand:** Vỹ chạy load test, chọn hướng 2 worker sau khi hỏi về ảnh hưởng, nơi scale và autoscale. Phúc deploy và chạy lại sau khi merge.

### Kiểm thử

| Lệnh hoặc kịch bản | Kết quả |
| --- | --- |
| Load test chính thức, profile `model`, `https://app.flytest.io.vn` | 80/80 kết quả cuối, 0 trùng, 0 5xx, drain 255,3 s ([official-run-2026-12-13.txt](official-run-2026-12-13.txt)) |
| `docker compose --env-file <file giả> -f deploy/compose.yml config` | `replicas: 2` mặc định, `replicas: 1` khi đặt `WORKER_REPLICAS=1` |

## 2026-12-13 · Issue #72 · Lần chạy lại với 2 worker, kiểm giả thuyết CPU

- **Tool:** Claude Code (lead session qua Orca), model Claude Opus 5.5 (`claude-opus-5-5`); Claude in Chrome để chụp dashboard; SSH chỉ đọc vào VPS để lấy log worker, `model_calls` và mẫu CPU.
- **Asked for:** sau khi Phúc deploy `cbcf792`, Vỹ chạy lại load test; assistant xác nhận 2 container `worker`, lấy mẫu CPU trong lúc chạy theo góp ý review #151, ghi mục 2 của `load/RESULT.md` và cập nhật `PA5.md`.
- **Kept:** lấy mẫu CPU bằng một script đọc `/proc/stat`, `docker ps` và `docker stats --no-stream` mỗi khoảng 3 giây, chạy trong 15 phút từ trước khi Vỹ bấm chạy; script nằm ở `/tmp` trên VPS, không sửa gì của deployment. Output lưu ở [sampler-rerun-2-workers.txt](sampler-rerun-2-workers.txt).
- **Kept:** thời gian từng job lấy từ log `job.claimed`/`job.completed` của cả hai worker cho đúng lab ([worker-jobs-rerun-2-workers.txt](worker-jobs-rerun-2-workers.txt)); số đồng thời tối đa đếm từ log là 2.
- **Changed:** `load/RESULT.md` thêm mục 2 (bảng so sánh 1 và 2 worker, kết luận), cập nhật mục 1.6 và 1.7 theo số đo mới, bỏ danh sách việc còn lại. `PA5.md` mục 4 thêm kết quả lần chạy lại.
- **Rejected:** đổi sang 3 worker ngay trong lần này. CPU tổng chưa bão hòa (p95 59%, cao nhất 70%) nhưng chưa đo tách thời gian khởi động container và CPU-time từng bài; ghi thành bước tiếp theo thay vì đổi cấu hình khi chưa đo.
- **Mistakes caught:** giả thuyết drain giảm một nửa ở mục 1.6 không đúng: mỗi job chậm thêm 23% ở p50 khi hai sandbox chạy cùng lúc, nên drain chỉ giảm 37%.
- **Mistakes caught:** bản đầu của PR #152 ghi CPU cao nhất 59% và kết luận đã bác mốc 70 giây. Phúc chỉ ra trong review #152: bộ lọc thời gian của assistant bắt đầu từ 07:58:40 nên bỏ sót mẫu 07:58:39Z (70%) dù mẫu đó nằm trong khoảng drain; và chỉ đo CPU tổng thì chưa bác được mốc tính theo CPU-time từng bài. Đã tính lại 38 mẫu theo đúng khoảng claim đầu tới hoàn thành cuối (max 70%) và để mốc 70 giây ở trạng thái chưa kiểm chứng.
- **By hand:** Phúc deploy; Vỹ chạy lại load test bằng mật khẩu tự nhập.

### Kiểm thử

| Lệnh hoặc kịch bản | Kết quả |
| --- | --- |
| Load test lần chạy lại, profile `model`, 2 worker, commit `cbcf792` | 80/80 kết quả cuối, AC=80, 0 trùng, 0 5xx, p95 148,1 s, drain 161,4 s ([rerun-2-workers-2026-12-13.txt](rerun-2-workers-2026-12-13.txt)) |

## 2026-12-14 · Review trước tag `pa5` · Load script báo đạt sai và chi phí đếm đôi

- **Tool:** OpenAI Codex (`gpt-6.3-astra`, effort xhigh) làm worker qua Orca; lead Claude Code (`claude-opus-5-5`) review diff và commit.
- **Asked for:** review độc lập toàn bộ file của `release/pa5`, rồi sửa phần load script mà review tìm ra.
- **Mistakes caught:** chạy nguyên script với fetch giả, 80 người, mỗi lần có một 429:
  - cả 80 bài `failed` mà script vẫn báo 80/80 có kết quả cuối, exit 0;
  - replay trả 500 mà script vẫn báo 0 lỗi 5xx;
  - TA nhận 403 khi liệt kê bài mà script vẫn báo 0 bài trùng.
- **Mistakes caught:** query chi phí dùng `sum` trên các series. Khi có 2 worker cùng báo gauge của một lab, kết quả gấp đôi (0,025072 thay vì 0,012536 USD với hai gauge giả).
- **Changed:**
  - Chỉ bài `judged` được tính là có kết quả.
  - Mọi pha đếm lỗi theo HTTP status.
  - Số bài trùng và thời gian drain ghi `null` khi không xác minh được.
  - Kiểm cửa sổ gửi 10 giây; dùng một hạn chung 900 giây tính từ lúc khởi động.
  - Exit code 1 khi kết quả không đạt.
  - Query chi phí dùng `max by (lab_id)`, có fallback tên metric như dashboard #166, đọc lại tối đa 3 lần khi Prometheus trả rỗng.
- **Checks:**
  - 11 test trọng tâm và 2 test biên đỏ trên mã gốc, xanh sau khi sửa.
  - `npm test` 762 pass. Lint, format-check, type-check, build đều exit 0.
- **By hand:** Vỹ duyệt danh sách lỗi cần sửa trước tag. Token Prometheus chỉ đọc cho người chấm do Phúc cấp, ghi trong `ACCESS.md`.

## 2026-12-15 · Mẫu chi phí cũ trong báo cáo load

- **Tool** — OpenAI Codex, theo [review P2 của Phúc trên #168](https://github.com/2609-AWAD-23-3/leetkob/pull/168#pullrequestreview-6336061045).
- **Mistake caught** — Trên `ca62796`, hai test hồi quy mới đều thất bại (exit 1). CLI nhận ngay 0,006268 USD dù mẫu sau là 0,012536 USD và vẫn báo có chi phí khi mọi mẫu đều cũ.
- **Changed** — Lọc từng gauge bằng [`timestamp()`](https://prometheus.io/docs/prometheus/latest/querying/functions/#timestamp) trước khi lấy `max by (lab_id)`. Mốc lọc là lúc client thấy kết quả cuối cộng một chu kỳ đọc chi phí của worker (15 giây). Giữ hạn chung, tối đa 3 lần đọc cách nhau 20 giây.
- **Rejected** — Dùng thời điểm đánh giá truy vấn để suy ra thời điểm thu mẫu. Fixture mô phỏng truy vấn mới trả dữ liệu cũ.
- **Checks** — Trên nền `ca62796` với bản sửa P2, `node --test tests/unit/load-test.test.mjs` đạt 20/20. `npm test` đạt 764, bỏ qua 4, lỗi 0. Các lệnh này cùng `npm run lint`, `npm run type-check`, `npm run format-check` và `git diff --check` đều exit 0. Chỉ kiểm trên fixture, chưa chạy với Prometheus thật.
