# Load test 80 submissions (PA05-T08)

`load/run.mjs` mô phỏng 80 sinh viên nộp bài phút cuối: 80 tài khoản khác nhau, mỗi tài khoản nộp đúng 1 bài vào cùng một lab, cả 80 lần gửi đầu tiên nằm trong 10 giây (mặc định trải đều trong 2 giây). Script chỉ cần base URL và credentials, chạy trong container không mount gì, không đọc database hay repo. Kết quả đọc qua API thật như web client: SSE `GET /labs/:labId/submissions/mine/events`, và `GET /submissions/:id` để dự phòng khi stream rớt.

Kết quả lần chạy: [RESULT.md](RESULT.md).

## Chuẩn bị tài khoản và lab

1. **Tài khoản:** dùng `scripts/seed-load.mjs` (`npm run db:seed:load`, PA05-T14). Seed tạo lớp `pa5-load-class`, TA `pa5.load.ta` và 80 sinh viên `pa5.load01` … `pa5.load80`, cùng một mật khẩu lấy từ `DEPLOY_LOAD_PASSWORD`. Không dùng `seed-demo` cho load test.
2. **Lab:** mỗi lần chạy, script đăng nhập TA và tạo một lab mới bằng `POST /classes/pa5-load-class/labs` với `Idempotency-Key`, nên các lần chạy không lẫn dữ liệu vào nhau. Muốn dùng lab có sẵn thì đặt `LOAD_LAB_ID`. Đề bài, test và lời giải do script tự viết, không lấy từ dev set hay `eval-cases/`.
   - `LOAD_LAB_PROFILE=model` (mặc định, dùng cho lần chạy chính thức): một ràng buộc ban list (`Do not use \`goto\``, hard rule quyết) và một ràng buộc semantic, nên mỗi bài AC có 1 lần gọi model.
   - `LOAD_LAB_PROFILE=hard-rules`: chỉ có ràng buộc ban list, worker không gọi model. Profile này chỉ dùng khi máy chạy không có model key.

### Production (Phúc chạy, sau khi deploy bản PA05)

Assistant không chạy các lệnh dưới đây. `deploy/compose.yml` không truyền `DEPLOY_LOAD_PASSWORD` vào container `api`, và `seed-load.mjs` cần `--confirm-load-seed`. Vì vậy lệnh ở bước 4 của `docs/deploy/pa05-runbook.md` (`exec -T api node scripts/seed-load.mjs`) sẽ dừng ở lỗi thiếu xác nhận hoặc thiếu mật khẩu. Nên truyền mật khẩu qua stdin như runbook PA03 làm với `seed-deploy`:

```bash
# Trên VPS, trong ~/leetkob. Đặt DEPLOY_LOAD_PASSWORD (15–128 ký tự) trong deploy/.env trước.
grep '^DEPLOY_LOAD_PASSWORD=' deploy/.env | docker compose --env-file deploy/.env -f deploy/compose.yml exec -T api \
  sh -c 'set -a; . /dev/stdin; set +a; exec node scripts/seed-load.mjs --confirm-load-seed'
# Kỳ vọng: "Load-test accounts: 81 added, ..." (chạy lại thì "... unchanged").
```

Seed chạy lại an toàn: giữ tài khoản có sẵn, chỉ đổi hash khi mật khẩu đổi. Mật khẩu chỉ ghi trong `deploy/.env` trên server và `ACCESS.md` (zip), không vào Git.

## Chạy

```bash
docker build -t leetkob-load load
# Mật khẩu đặt trong biến môi trường của shell, rồi chuyển vào container bằng tên biến (không ghi giá trị trên dòng lệnh).
read -rs LOAD_PASSWORD && export LOAD_PASSWORD
docker run --rm -e LOAD_BASE_URL=https://<public-host> -e LOAD_PASSWORD leetkob-load
```

Không cần Docker thì chạy `node load/run.mjs` (Node 24) với cùng biến môi trường.

| Biến                                                   | Mặc định                      | Ý nghĩa                                                                   |
| ------------------------------------------------------ | ----------------------------- | ------------------------------------------------------------------------- |
| `LOAD_BASE_URL` (`--base-url`)                         | bắt buộc                      | URL gốc của API                                                           |
| `LOAD_PASSWORD`                                        | bắt buộc                      | mật khẩu chung của 80 sinh viên                                           |
| `LOAD_TA_PASSWORD`                                     | = `LOAD_PASSWORD`             | mật khẩu TA `pa5.load.ta` (TA tạo lab, đọc danh sách bài và review items) |
| `LOAD_TA_USERNAME`, `LOAD_STUDENT_PREFIX`              | `pa5.load.ta`, `pa5.load`     | tên tài khoản theo seed                                                   |
| `LOAD_CLASS_ID` (`--class-id`)                         | `pa5-load-class`              | lớp tạo lab                                                               |
| `LOAD_LAB_ID` (`--lab-id`)                             | trống                         | dùng lab có sẵn thay vì tạo mới                                           |
| `LOAD_LAB_PROFILE` (`--profile`)                       | `model`                       | `model` hoặc `hard-rules`                                                 |
| `LOAD_STUDENTS`                                        | 80                            | số sinh viên                                                              |
| `LOAD_SPREAD_MS`                                       | 2000                          | khoảng trải các lần gửi đầu tiên (tối đa 9000)                            |
| `LOAD_TIMEOUT_MS`                                      | 900000                        | chờ kết quả cuối tối đa 15 phút                                           |
| `LOAD_POLL_MS`                                         | 30000                         | chu kỳ đọc lại bài chưa có kết quả (dự phòng SSE)                         |
| `LOAD_REPLAY_CHECK`                                    | bật                           | `0` để tắt bước gửi lại cùng key                                          |
| `LOAD_MODEL_COST_CAP_USD`                              | cap mặc định của server       | cap chi phí model của lab mới                                             |
| `LOAD_PROMETHEUS_URL`, `LOAD_PROMETHEUS_AUTHORIZATION` | trống                         | Prometheus read-only để đọc chi phí model                                 |
| `LOAD_COST_METRIC`                                     | `leetkob_lab_model_spend_usd` | tên metric chi phí (T06)                                                  |
| `LOAD_JSON_OUT`                                        | trống                         | ghi thêm JSON ra file                                                     |

Exit code là 0 khi cả 80 bài được nhận, tất cả có kết quả cuối, không bài nào bị tạo hai lần, không có 5xx và không timeout. Các trường hợp khác trả 1, còn lỗi cấu hình trả 2.

## Script đo gì và đo thế nào

- **Retry không tạo bài trùng:** mỗi sinh viên dùng một `Idempotency-Key` (UUID v4) cho mọi lần thử. Gặp 429, 502, 503, 504 hay lỗi mạng thì script chờ theo `Retry-After`, không có header đó thì backoff lũy thừa có jitter (`retryDecision` trong `lib.mjs`). Server trả lại đúng bài đã tạo kèm `Idempotent-Replayed: true`. Sau khi tất cả bài có kết quả cuối, **replay check** gửi lại mỗi request một lần với cùng key và đếm số lần server trả về cùng submission id.
- **Bài bị tạo hai lần:** TA đọc toàn bộ `GET /labs/:labId/submissions` (phân trang) để đếm số dòng của từng sinh viên, rồi so với các id mà response trả về (`countDuplicates`). Số này đếm sau bước replay, nên replay mà tạo bài mới thì sẽ hiện ra trong số đếm.
- **Thất bại theo status:** gồm status cuối của sinh viên không được nhận và mọi response theo status, kể cả số 5xx.
- **p50/p95:** tính từ lúc gửi lần thử đầu tiên tới lúc client thấy trạng thái cuối (`judged` hoặc `failed`) qua SSE, theo nearest-rank.
- **Queue drain:** từ lần gửi đầu tiên (và từ lúc bài cuối được nhận) tới khi bài cuối cùng có kết quả.
- **Tới model:** TA đọc `GET /labs/:labId/review-items`. Một bài được tính khi có verdict `source: model` mà `unsureCause` không phải `model_off` hoặc `cost_cap`, vì hai cause đó nghĩa là request không được gửi tới model.
- **Chi phí:** API công khai không trả chi phí. Khi có `LOAD_PROMETHEUS_URL`, script đọc `sum(leetkob_lab_model_spend_usd{lab_id="<lab>"})`. Không có thì báo `unavailable`, không tự ước lượng.

Log tiến độ ra stderr, còn report dạng chữ và JSON ra stdout. Script không in mật khẩu, token hay code bài nộp.
