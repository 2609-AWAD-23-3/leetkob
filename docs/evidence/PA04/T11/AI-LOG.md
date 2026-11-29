# AI log — PA04-T11

## 2026-11-30 — Deploy bản `pa4` (`develop` `8a27e0e`), runbook và kiểm chứng live

Tool: Antigravity (Gemini 4).
Asked for: Phúc yêu cầu triển khai `PA04-T11` (#64) lên VPS `70.153.86.114` (`https://app.flytest.io.vn`), viết runbook PA04, chạy kiểm chứng live cho G4 (`T03`), Human gate 3 vai + 10% sampling (`T07`), bài injection (`T11`), và chuẩn bị sẵn lab hết hạn còn pending review cho người chấm.
Kept:
- Giữ nguyên cấu hình bảo mật production (`deploy/.env`, `Caddyfile`, `compose.yml`, `NODE_ENV=production`, `ALLOW_DEV_SEED=0`, `leetkob-sandbox:pa03` không có network và không có secret).
- Giữ nguyên lab demo hết hạn `6e436f91-b117-4f35-9609-2f96ab55b9f7` ở trạng thái chưa publish để reviewer và người chấm kiểm tra trực tiếp.
Changed:
- Trên VPS: sao lưu Postgres (`backup-before-pa04-20261129T182026Z.sql`), chuyển từ nhánh `feat/pa03-t12-deploy` (`7b4b89a`) sang `develop` (`8a27e0e`), dừng và build/khởi động đồng thời `api` + `worker`, áp dụng migration `0007_lab_model_cost_cap` và `0008_review_samples`.
- Chạy script kiểm chứng tạm trên VPS (đọc credential cục bộ từ `deploy/.env` trong runtime container và xoá file tạm ngay khi thoát, không in token/mật khẩu) xác nhận G4 cost cap (`labId: 7de9747a-56a6-4ab1-8f8f-eda4ab26ab12`), bài injection bị đánh `violation`, sampling `3/12` items và Publish từ chối `409`/`403`/`403` (`labId: 6e436f91-b117-4f35-9609-2f96ab55b9f7`).
- Tạo [docs/deploy/pa04-runbook.md](../../../deploy/pa04-runbook.md), [README.md](README.md) và file log này.
Rejected:
- Lần chạy SSH đầu qua pipe `bash -s` bị `docker compose exec -T` nuốt phần stdin còn lại sau lệnh `pg_dump`, và lần thử tiếp theo dùng `node` trực tiếp trên host VPS thất bại vì Node 24 chỉ cài trong container `api`. Chuyển sang ghi file tạm độc lập không dùng pipe stdin và chạy `node` bên trong container `api` hướng tới URL công khai `https://app.flytest.io.vn` kèm `trap` xoá file tạm cả trong container lẫn trên host.
By hand: Phúc cấp quyền SSH VPS qua key cục bộ, chỉ định chạy T11 và rà soát kết quả trước khi mở PR cho `@tranquocvy` và `@vinny2707` nghiệm thu.
