# AI log — PA04-T03

## 2026-11-29 — Guardrail G4: cost cap theo lab và đặt trước ngân sách song song

Tool: Antigravity (Gemini 4).
Asked for: Phúc yêu cầu triển khai `PA04-T03` theo `docs/plans/PA04.md` và Issue `#56`: mỗi lab có `modelCostCapUsd`, worker cộng `costUsd` của `model_calls` theo lab và đặt trước ngân sách trong transaction để nhiều worker chạy song song không vượt cap, trả `unsure`/`cost_cap` kèm lý do hiển thị trong review queue, checker CLI không áp cap; test viết trước và có removal check.
Kept:
- Giữ ranh giới pipeline/worker: `src/cli/run.ts` (checker) không nhận `labBudgetStore`, chỉ `src/worker/runner.ts` và `src/worker/cli.ts` áp cost cap theo lab.
- Giữ tương thích cho các mock `WorkerStore` tối giản trong test unit cũ bằng cách để `LabBudgetStore` là phần tuỳ chọn trên `WorkerStore` trong `src/worker/types.ts`, đồng thời cả `InMemoryStore` và `PostgresStore` đều bắt buộc cài đặt `reserveLabModelBudget` và `releaseLabModelBudget`.
Changed:
- Viết trước `tests/unit/worker-cost-cap.test.mjs` và xác nhận đỏ 4/5 (`red/g4-tests-before-code.txt`).
- Cài đặt G4 trên domain (`DEFAULT_LAB_MODEL_COST_CAP_USD = 1`, `MAX_LAB_MODEL_COST_CAP_USD = 100`), migration `0007_lab_model_cost_cap.ts` (`model_cost_cap_usd` và bảng `lab_cost_reservations`), `VerdictStore` (`pg_advisory_xact_lock` trên Postgres + kiểm đếm `spent + reserved` trên cả hai store), API/OpenAPI `labs`, `src/worker/{types,runner,cli,index}.ts`, và cập nhật `docs/contract/{review-queue,labs}.md`.
- Bổ sung contract test `modelCostCapUsd` trong `tests/contract/labs.test.mjs` và conformance test `reserveLabModelBudget` trong `tests/support/store-conformance.mjs`.
- Commit code riêng tại `0ce7a94`, chạy removal check trên `src/worker/runner.ts` (`3/5` test G4 đỏ), khôi phục file nguồn và xác nhận toàn bộ suite pass.
Rejected:
- Lần đầu viết `NewLab['modelCostCapUsd']` không có `| undefined` bị `tsc` từ chối do bật `exactOptionalPropertyTypes: true`: sửa type thành `modelCostCapUsd?: number | undefined` để giữ kiểm type chặt.
- Trong test đầu tiên của `worker-cost-cap.test.mjs` gọi nhầm `queue.items.find(...)` thay vì `queue.find(...)` (`store.listReviewQueue` trả mảng trực tiếp): sửa lại assertion theo đúng kiểu trả về của store.
- Lần thử removal check đầu dùng `if (false && labBudgetStore !== undefined)` bị `tsc` báo lỗi unreachable branch và `npm run build | Out-Null` làm chạy nhầm `dist/` cũ (khiến test vẫn xanh giả). Phát hiện ngay khi kiểm tra `dist/worker/runner.js` và output test; đổi sang `allowed = true;` kèm kiểm `$LASTEXITCODE` nghiêm ngặt của `npm run build`, thu được `3/5` test G4 đỏ đúng kỳ vọng.
By hand: Phúc giao task, rà soát thiết kế G4 và yêu cầu kiểm chứng trên nhánh riêng trước khi push/mở PR. Assistant viết code, test, thực hiện red-run/removal-check và ghi evidence.
