# Evidence PA04-T03 — Cost cap theo lab (G4)

**Thực hiện:** Phúc (`@BHVPhuc`) · **Reviewer:** Vỹ (`@tranquocvy`) · **Issue:** #56 · **Nhánh:** `feat/pa04-t03-cost-cap` (tách từ `develop` `1c060f8`) · **Commit code G4:** `0ce7a94`.

## 1. Thiết kế G4

1. **Giới hạn chi phí trên mỗi lab (`modelCostCapUsd`)**:
   - Domain (`src/shared/domain/labs.ts`): thêm `modelCostCapUsd: number` trên `Lab` (optional trên `NewLab`), mặc định `DEFAULT_LAB_MODEL_COST_CAP_USD = 1` USD, phạm vi `[0, 100]` (`MAX_LAB_MODEL_COST_CAP_USD = 100`).
   - API (`POST /classes/:classId/labs`, `src/api/modules/labs/input.ts`, OpenAPI `labs-openapi.ts`): TA có thể đặt `modelCostCapUsd` khi tạo lab; nếu bỏ qua mặc định là `1`. TA xem `modelCostCapUsd` trong `GET /labs/:labId`; DTO của sinh viên ẩn trường này. `labFingerprint` chuẩn hoá giá trị mặc định để idempotency replay nhất quán.
   - Migration (`src/db/migrations/0007_lab_model_cost_cap.ts`): thêm cột `model_cost_cap_usd DOUBLE PRECISION NOT NULL DEFAULT 1.0` với `CHECK (0..100)` trên bảng `labs`, và bảng `lab_cost_reservations` kèm index `(lab_id, expires_at)`.

2. **Đặt trước ngân sách nguyên tử trong transaction (tránh vượt cap khi chạy song song)**:
   - `VerdictStore` (`src/db/verdict-store.ts`, `src/db/in-memory/verdicts.ts`, `src/db/postgres/verdicts.ts`) cung cấp `reserveLabModelBudget` và `releaseLabModelBudget`.
   - Trên PostgreSQL, `reserveLabModelBudget` dùng `pg_advisory_xact_lock(hashtextextended($1, 0))` theo khoá `['pa04-t03-lab-budget', labId]`: xoá các reservation hết hạn (`expires_at <= now`), cộng `SUM(cost_usd)` từ `model_calls` của lab cùng `SUM(reserved_usd)` từ `lab_cost_reservations`.
   - Nếu `spentUsd + reservedUsd >= capUsd` hoặc `spentUsd + reservedUsd + estimatedCostUsd > capUsd` (dung sai `1e-12`), hàm trả `allowed: false` và không cấp reservation. Ngược lại chèn một reservation với `expiresAt = now + leaseMs` (`DEFAULT_ESTIMATED_MODEL_CALL_COST_USD = 0.0005`).
   - Sau khi worker gọi model và flush xong `model_calls` (`runner.ts`), hoặc ngay lập tức khi call lỗi / stale lease, reservation được giải phóng qua `releaseLabModelBudget`.

3. **Hành vi khi chạm cap và phạm vi áp dụng**:
   - Trong `createDefaultSubmissionEvaluator` (`src/worker/runner.ts`), `runHardRules` luôn chạy trước để quyết định các constraint ban-list. Chỉ khi còn constraint semantic và `labBudgetStore` từ chối cấp ngân sách (`!allowed`), evaluator **không gọi model** và đặt mọi constraint semantic thành `verdict: 'unsure'`, `unsureCause: 'cost_cap'`, `evidence: []`, `source: 'model'` kèm `reason` hiển thị rõ trong review queue (`Lab model cost cap reached ($X spent, $Y reserved of $Z cap); semantic evaluation skipped for TA review.`).
   - Cập nhật contract [review-queue.md](../../../contract/review-queue.md) và [labs.md](../../../contract/labs.md).
   - **Lệnh checker CLI (`src/cli/run.ts`) không áp cap theo lab**: chỉ worker trên deployment (`src/worker/runner.ts`, `src/worker/cli.ts`) truyền `labBudgetStore`, đảm bảo lần chạy CI/held-out không chạm cap lab.

## 2. Test viết trước (đỏ trước khi sửa code)

- Log: `red/g4-tests-before-code.txt`
- Chạy `node --test tests/unit/worker-cost-cap.test.mjs` trước khi thêm code G4: **4 fail, 1 pass (exit 1)** — 4 test G4 đều fail ở bước tạo lab chưa có `modelCostCapUsd`; chỉ test đối chứng `runChecker` không áp cap theo lab pass.

## 3. Thử xoá guardrail (removal check)

### 3.1 Thử bỏ kiểm tra cap ở worker (`src/worker/runner.ts`)

- Log: `removal/g4-no-cost-cap.log` (chứa patch tạm `git diff` trên `src/worker/runner.ts` tại commit `0ce7a94`).
- Patch tạm: đổi `allowed = reservation.allowed;` thành `allowed = true;` trong `createDefaultSubmissionEvaluator`.
- Kết quả `npm run build && node --test tests/unit/worker-cost-cap.test.mjs`: **3 fail, 2 pass (exit 1)**:
  - `G4: low lab cost cap makes subsequent submission unsure/cost_cap...` ➔ đỏ (`2 !== 1` model calls)
  - `G4: zero cost cap skips the model from the first submission...` ➔ đỏ (`1 !== 0` model calls)
  - `G4: two concurrent workers cannot exceed the lab cost cap` ➔ đỏ (`2 !== 1` model calls)
- Đã khôi phục `src/worker/runner.ts` bằng `git checkout -- src/worker/runner.ts` và chạy lại toàn bộ suite xanh.

### 3.2 Thử bỏ khoá Postgres (`pg_advisory_xact_lock` trong `src/db/postgres/verdicts.ts`)

- Log: `removal/g4-no-pg-lock.log`.
- Sau khi tăng tải kiểm thử đồng thời trong `tests/support/store-conformance.mjs` (`8` reservation song song × `5` vòng, vượt quá pool `max: 4` của Postgres, giữ nguyên phần kiểm tra hết hạn ở vòng cuối; commit `4babf76`), tiến hành kiểm chứng trên PostgreSQL 17 thật qua PR nháp tạm #99 (nhánh `test/pa04-t03-no-pg-lock`, commit `b24848c`, đã đóng không merge và xoá nhánh).
- Patch tạm: xoá lệnh gọi `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))` trong `reserveLabModelBudget` (`src/db/postgres/verdicts.ts`).
- Kết quả `npm run test:db` tại CI run [#46222940609](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/46222940609) (job `postgres-store` `141221493969`, PostgreSQL 17): **101 pass, 1 fail / 102 tests (exit 1)**:
  - `postgres store: reserveLabModelBudget enforces per-lab cost cap, concurrency and expiry` (`store-conformance.mjs:1141:14`) ➔ đỏ (**`actual: 4 !== expected: 1`**, 4 kết nối trong pool cùng vượt qua ngưỡng cap khi thiếu khoá).

## 4. Kiểm chứng sau khôi phục

| Lệnh kiểm tra | Kết quả |
| --- | --- |
| `node --test tests/unit/worker-cost-cap.test.mjs` | **5/5 pass** (exit 0), không network |
| `npm run lint` (`oxlint --deny-warnings src tests scripts`) | **0 warnings, 0 errors** (179 files, exit 0) |
| `npm run format-check` (`prettier --check .`) | **exit 0** |
| `npm run type-check` (`tsc -p tsconfig.check.json`) | **exit 0** |
| `npm test` (`npm run build && node scripts/test.mjs`) | **620 test, 617 pass, 3 skipped (Postgres), 0 fail** (exit 0) |
| `git diff --check origin/develop...HEAD` | **exit 0** (không còn trailing whitespace) |

## 5. Giới hạn và bước tiếp theo

- Ba bộ suite Postgres (`npm run test:db`) trên local bị skip vì không cấu hình Docker/Postgres local (`TEST_DATABASE_URL`); kiểm thử `reserveLabModelBudget` (`8` luồng đồng thời × `5` vòng, hết hạn và `spentUsd`) cùng migration `0007_lab_model_cost_cap` được chạy trực tiếp trên PostgreSQL 17 thật tại job `postgres-store` trên GitHub Actions CI.
- Kiểm tra trên deployment (`app.flytest.io.vn`) với lab cap thấp thuộc bước nghiệm thu `PA04-T11` / checklist review của `@tranquocvy` sau khi merge.
