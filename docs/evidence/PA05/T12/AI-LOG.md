# AI log — PA05-T12

Refs #110 (PR #124).

## 2026-12-04 → 05 — Sửa 2 lỗi budget reservation của G4 trước load test (PR #124)

Tool: Antigravity assistant (Gemini 4).
Asked for: Sửa hai lỗi reservation trong G4 đã ghi từ PA04 (reservation hết hạn khi call model dài hơn lease, và bị release sớm khi ghi `model_calls` còn pending trong journal), kèm test unit và Postgres.
Kept: Hướng giữ nguyên migration hiện có, chỉ sửa logic gia hạn `extendLabModelBudgetLease` khi `renewLease` chạy và giữ reservation tới khi ghi `model_calls` xong ở cả in-memory lẫn Postgres store.
Changed:
- Sau review vòng đầu của Vượng: bổ sung phần gia hạn trong `runFlush()` (`src/worker/runner.ts`) cho các reservation còn trong `pendingBudgetReleases` khi flush gặp lỗi retryable, và bắt kết quả `false` của `extendLabModelBudgetLease` trong `renewLease` để báo qua `onError`.
- Thêm test hồi quy cho cả nhánh lỗi provider và kiểm tra lại bằng removal check.
Rejected:
- Không giữ bản sửa đầu (`ce4037b`) vì job xong rồi không còn `renewLease` nữa, reservation vẫn hết hạn sau 30 giây nếu journal ghi `model_calls` bị lỗi.
- Không thêm bảng DB mới cho journal lúc này; giữ nguyên journal trên tiến trình worker và ghi rõ giới hạn nếu worker bị restart khi đang có entry chưa flush.
Mistakes caught:
- Bản đầu (`ce4037b`) chỉ gia hạn reservation trong `renewLease` lúc job đang chạy; khi job xong mà ghi `model_calls` lỗi nằm chờ ở `pendingBudgetReleases` thì không còn gì gia hạn, sau 30 giây (`DEFAULT_WORKER_LEASE_MS`) reservation vẫn hết hạn để worker 2 vượt cap (Vượng bắt và gửi `Request Changes`).
- Sau khi sửa ở `6c5aee2`, thử bỏ đoạn gia hạn trong `runFlush()` rồi build lại thì cả unit test lẫn Postgres test (`G4 postgres: pending budget reservation is renewed across flush retries past initial leaseMs`) đều fail đúng như kỳ vọng.
By hand: Đọc kỹ lại kịch bản tái hiện trong Issue #56/#110, kiểm tra removal check với Postgres local và tự rà giới hạn khi restart worker để ghi vào Issue #110 và `PA05.md`.
