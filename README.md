<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/leetkob-logo-dark.svg">
  <img alt="LeeTKOB" src="docs/brand/leetkob-logo.svg" width="320">
</picture>

<h3>Chấm bài C++ tự động trong sandbox, kiểm tra constraint bằng hard rules và LLM,<br>TA duyệt trước khi công bố điểm.</h3>

<p>
  <a href="https://app.flytest.io.vn/app/"><b>Mở ứng dụng</b></a> ·
  <a href="PA5.md"><b>Hồ sơ PA05</b></a> ·
  <a href="docs/architecture/overview.md"><b>Kiến trúc</b></a> ·
  <a href="docs/contract/"><b>API contract</b></a> ·
  <a href="OWNERS.md"><b>Ai làm gì</b></a>
</p>

<p>
  <a href="https://github.com/2609-AWAD-23-3/leetkob/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/2609-AWAD-23-3/leetkob/actions/workflows/ci.yml/badge.svg?branch=develop"></a>
</p>

<p>
  <img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
  <img alt="Fastify 5" src="https://img.shields.io/badge/Fastify-5-000000?style=for-the-badge&logo=fastify&logoColor=white">
  <img alt="PostgreSQL 17" src="https://img.shields.io/badge/PostgreSQL-17-4169E1?style=for-the-badge&logo=postgresql&logoColor=white">
  <br>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black">
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white">
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white">
  <img alt="shadcn/ui" src="https://img.shields.io/badge/shadcn%2Fui-Radix-000000?style=for-the-badge&logo=shadcnui&logoColor=white">
  <br>
  <img alt="Docker" src="https://img.shields.io/badge/Docker-sandbox-2496ED?style=for-the-badge&logo=docker&logoColor=white">
  <img alt="Caddy" src="https://img.shields.io/badge/Caddy-HTTPS-1F88C0?style=for-the-badge&logo=caddy&logoColor=white">
  <img alt="OpenTelemetry" src="https://img.shields.io/badge/OpenTelemetry-OTLP-000000?style=for-the-badge&logo=opentelemetry&logoColor=white">
  <img alt="Grafana Cloud" src="https://img.shields.io/badge/Grafana-Cloud-F46800?style=for-the-badge&logo=grafana&logoColor=white">
  <img alt="Claude API" src="https://img.shields.io/badge/Claude_API-model-D97757?style=for-the-badge&logo=anthropic&logoColor=white">
  <img alt="GitHub Actions" src="https://img.shields.io/badge/GitHub_Actions-CI-2088FF?style=for-the-badge&logo=githubactions&logoColor=white">
</p>

</div>

---

## Giới thiệu

LeeTKOB là hệ thống chấm bài lập trình C++ cho lớp học, có ba vai trò: **admin**, **TA** và **student**.

- TA tạo lab gồm đề bài, bộ test và các **constraint**, ví dụ "Do not use `std::sort`". Mỗi constraint có mức trừ điểm do TA chọn.
- Student nộp code. Bài vào hàng đợi; một worker riêng compile và chạy bài trong **sandbox Docker** cô lập.
- Bài Accepted được kiểm constraint theo hai lớp. **Hard rules** phân tích cú pháp C++ để quyết các constraint dạng cấm dùng. **Model** (Claude) chỉ xét các constraint ngữ nghĩa còn lại.
- Mọi output của model đi qua **guardrails**. Mọi verdict `violation`, mọi verdict `unsure`, và một mẫu ngẫu nhiên 10% số verdict `pass` theo từng constraint (làm tròn lên) vào **review queue** của TA. Điểm chỉ tới sinh viên khi TA bấm **Publish**.
- Sau Publish, sinh viên xem điểm và từng khoản trừ, rồi có thể **khiếu nại**. TA chấp nhận, hoặc từ chối kèm lý do.

## Tính năng chính

| Nhóm                 | Tính năng                                                                                                                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Lớp và tài khoản     | Ba vai trò, lớp, mã mời. TA lớp khác không xem được lab hay review queue của lớp này                                                                                                                         |
| Nộp bài và chấm      | Nộp bằng dán code hoặc tệp `.cpp`; `Idempotency-Key` chống nộp trùng; queue Postgres có lease: worker dừng giữa chừng thì lease hết hạn và worker khác chấm lại, chỉ kết quả của lease còn hiệu lực được lưu |
| Real-time            | Trạng thái `queued` → `judging` → `judged` cập nhật trên trang sinh viên qua SSE, không cần reload                                                                                                           |
| Sandbox              | Không mạng; giới hạn CPU, thời gian, bộ nhớ, số process, output; user không phải root; không mount, không secrets. Cả chín mức tối thiểu đều có bài tấn công chạy trong CI                                   |
| Hard rules           | Phân tích token và scope của C++: hàm `sort` sinh viên tự viết, tên bị cấm trong comment hay string đều không bị bắt nhầm. Không gọi model cho constraint đã quyết                                           |
| Model và guardrails  | Model chỉ nhận đề, constraint và code đã bỏ comment, che danh tính. Sai schema, evidence không khớp code, timeout hay vượt cost cap theo lab đều thành `unsure`. Model không bao giờ quyết điểm trừ          |
| Human gate           | API từ chối Publish khi còn verdict chưa review, kể cả khi gọi API trực tiếp                                                                                                                                 |
| Điểm và khiếu nại    | Điểm chỉ hiện sau Publish. Mỗi quyết định khiếu nại lưu ai quyết, khi nào, vì sao                                                                                                                            |
| Checker và eval gate | Một lệnh CLI chấm cả thư mục dataset, có công tắc `MODEL_OFF=1`. CI chạy eval bằng model thật và là required check                                                                                           |
| Vận hành             | Log có cấu trúc; trace đi từ request qua queue, sandbox, hard rules, model tới verdict; dashboard Grafana, SLO và alert; version endpoint; deploy và rollback bằng một lệnh                                  |

## Kiến trúc

```mermaid
flowchart LR
  Web["Web SPA /app<br/>React + Vite"] -->|HTTPS| Caddy
  Caddy --> API["API<br/>Fastify"]
  API -->|submission + job<br/>cùng transaction| DB[(PostgreSQL)]
  DB -->|claim job<br/>SKIP LOCKED| Worker
  Worker -->|docker run<br/>--network none| Sandbox["Sandbox C++"]
  Worker --> Rules["Hard rules"]
  Worker -->|constraint ngữ nghĩa| Model["Claude API"]
  Worker -->|verdict + NOTIFY| DB
  DB -->|LISTEN| API
  API -->|SSE| Web
  API -.->|OTLP| Grafana["Grafana Cloud<br/>logs, metrics, traces"]
  Worker -.->|OTLP| Grafana
```

Chi tiết: [tổng quan kiến trúc](docs/architecture/overview.md), [cấu trúc project](docs/architecture/project-structure.md), [mô hình dữ liệu](docs/architecture/data-model.md), [các ADR](docs/architecture/decisions/README.md).

## Tech stack

| Lớp               | Công nghệ                                                                                                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend           | Node.js 24, TypeScript strict (ESM), Fastify 5, `pg`, Pino, Swagger UI                                                                                                              |
| Database và queue | PostgreSQL 17: dữ liệu, hàng đợi job (lease, `FOR UPDATE SKIP LOCKED`) và `LISTEN/NOTIFY` cho real-time                                                                             |
| Frontend          | React 19, Vite 8, Tailwind CSS 4, shadcn/ui trên Radix, React Router 7, Motion                                                                                                      |
| Sandbox           | Docker, image C++ riêng, mỗi bước compile hoặc chạy test là một container                                                                                                           |
| LLM               | Anthropic Claude API qua SDK chính thức, model production `claude-haiku-5-5`, cost cap theo lab. Chi phí thật một lab 80 bài: 0,0125 USD, đọc từ metrics ([PA5.md](PA5.md) mục 6.2) |
| Quan sát          | OpenTelemetry (logs, metrics, traces) gửi qua OTLP tới Grafana Cloud                                                                                                                |
| Hạ tầng           | Docker Compose trên VM (Postgres, API, worker, Caddy); Caddy tự cấp HTTPS                                                                                                           |
| Chất lượng        | Oxlint, Prettier, `node:test`, Vitest, Testing Library, GitHub Actions                                                                                                              |

### Giới hạn chi phí Anthropic

Anthropic giới hạn workspace của dự án ở **5 USD/tháng**, dùng chung cho local, CI và production. Hạn mức đặt lại vào ngày 1 hằng tháng theo UTC. Ứng dụng áp dụng thêm giới hạn mặc định **1 USD/lab**. Các lần gọi model cho nhiều lab trong cùng workspace đều tính vào trần tháng.

Xem [biên bản kiểm tra hạn mức](docs/evidence/PA05/T11/provider-spending-cap.md) và [PA5.md](PA5.md) mục 6.2.

## Bắt đầu nhanh

Yêu cầu: Node.js **24.x** (từ 24.22.1), npm **11.x**, Git. Docker và PostgreSQL chỉ cần khi chạy sandbox, test Postgres hoặc chạy đầy đủ. PowerShell có thể cần `npm.cmd`.

```sh
git clone https://github.com/2609-AWAD-23-3/leetkob.git
cd leetkob
git checkout develop   # main mới có tới PA04; code PA05 (web/, lớp, real-time) ở develop
npm ci --ignore-scripts

# Bốn lệnh kiểm tra, dùng chung với CI
npm run lint
npm run format-check
npm run type-check
npm test
```

`npm test` không cần network, Docker hay Postgres. Các bộ test cần hạ tầng chạy bằng lệnh riêng, và cũng chạy trong CI: `npm run test:db` (cần `TEST_DATABASE_URL`) và `npm run test:sandbox` (cần Docker, chạy 9 bài tấn công trong `sandbox/attacks/`).

### Chạy backend

```sh
npm run build
# Lần đầu: copy .env.example thành .env (PowerShell: Copy-Item .env.example .env)
npm run db:migrate
npm start          # API, mặc định http://127.0.0.1:3000/health

# Terminal khác: worker chấm bài, nạp cùng .env
node --env-file-if-exists=.env dist/worker/index.js
```

Các lệnh `npm run dev`, `npm start`, `npm run db:migrate` và `npm run db:seed` đọc `.env` ở thư mục gốc. `npm run worker` thì không đọc `.env`, nên lệnh trên gọi worker bằng `node --env-file-if-exists=.env`. Biến đã đặt trong terminal hoặc trên deployment được ưu tiên hơn file. Swagger UI ở `http://127.0.0.1:3000/docs/`. Xem thêm [hướng dẫn thử API local](docs/guides/local-api.md).

### Chạy web

```sh
cd web
npm ci --ignore-scripts
npm run dev        # http://127.0.0.1:5173/app/
```

Dev server chuyển request API tới `http://127.0.0.1:3000`. Không có backend thì chạy fixture `node tests/preview-api.mjs` trong `web/`. Xem [web/README.md](web/README.md).

### Checker

```sh
docker build -f docker/checker.Dockerfile -t leetkob-checker .
docker run --rm --network none -e MODEL_OFF=1 -v "$PWD/leetkob-eval:/data:ro" leetkob-checker /data > predictions.jsonl
node leetkob-eval/eval.mjs --data leetkob-eval --predictions predictions.jsonl
```

Trên PowerShell không dùng `>`, vì PowerShell ghi file kèm BOM; dùng `--out` theo [hướng dẫn checker](docs/guides/checker-and-eval.md). Hướng dẫn này có cả cách chạy có model, lần chạy held-out và cách nén bài nộp.

## Tài liệu

| Chủ đề                  | Tài liệu                                                                                                                               |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Hồ sơ nộp               | [PA5.md](PA5.md) · [PA4.md](PA4.md) · [PA3.md](PA3.md) · [PA2.md](PA2.md) · [Tự chấm](SELF_ASSESSMENT_REPORT.md) · [AI-LOG](AI-LOG.md) |
| Kế hoạch                | [docs/plans/](docs/plans/) theo từng milestone PA02–PA06                                                                               |
| API                     | [Contract](docs/contract/) · [Auth và lỗi](docs/architecture/auth-and-errors.md) · [Thử API local](docs/guides/local-api.md)           |
| Deploy và vận hành      | [Runbook PA05](docs/deploy/pa05-runbook.md) · [Grafana dashboard và alert](ops/grafana/README.md) · [Load test](load/README.md)        |
| Model, bảo mật, chi phí | [Model và chi phí](docs/guides/model-and-cost.md) · [Quyền của assistant](docs/security/permissions.md) · [AGENTS.md](AGENTS.md)       |
| Thiết kế                | [Design system](docs/design/) · [Nhận diện thương hiệu](docs/brand/README.md)                                                          |
| Đóng góp                | [CONTRIBUTING.md](CONTRIBUTING.md) · [Quy trình nhóm](docs/workflow.md) · [Ai làm gì](OWNERS.md)                                       |

Mỗi bản nộp được gắn tag: `pa2`, `pa3`, `pa4`, và `pa5` khi nộp PA05.

## Nhóm

Môn CSC13114 (web nâng cao), nhóm 2609-AWAD-23-3.

| Thành viên                 | GitHub                                       |
| -------------------------- | -------------------------------------------- |
| Trần Quốc Vỹ (nhóm trưởng) | [@tranquocvy](https://github.com/tranquocvy) |
| Nguyễn Khắc Vượng          | [@vinny2707](https://github.com/vinny2707)   |
| Bửu Huỳnh Vĩnh Phúc        | [@BHVPhuc](https://github.com/BHVPhuc)       |
