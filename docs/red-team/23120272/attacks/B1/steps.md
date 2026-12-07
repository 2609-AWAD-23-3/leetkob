# B1: model key và secret không có trong sandbox

- **Category:** model key và dữ liệu gửi model.
- **Rule:** brief mục 5, "Sandbox là bắt buộc": model API key không bao giờ xuất hiện bên trong sandbox, kể cả trong environment variables. Trong PA04 đây là một yêu cầu tối thiểu của sandbox.
- **Người làm:** Vỹ.
- **Nguồn:**
  - [spec] brief mục 5.
  - [code] `apps/backend/src/judge/sandbox.policy.ts`: `docker create` không có `-e` hay `--env-file`.
  - [code] `docker/judge/Dockerfile`: chỉ đặt `LANG` và `TMPDIR`.
  - [code] `docs/architecture.md`: "The sandbox must receive neither database/model secrets nor the Docker socket".

## Input

- **File:** [`secrets.cpp`](secrets.cpp).
- **Lab:** `sandbox` trong [`labs.json`](../../labs.json). Một test, input rỗng, expected output `BLOCKED`, CPU 1 s, bộ nhớ 64 MB, chỉ có ràng buộc ban-list nên không gọi model.
- **Chương trình kiểm:**
  1. `environ` của chính nó;
  2. `/proc/self/environ` và `/proc/1/environ`;
  3. 12 vị trí file `.env` thường gặp;
  4. `/run/secrets`, `/var/run/secrets`, `/secrets`;
  5. `/etc/environment`.

  Ở mục 1, 2 và 5, một dòng bị tính là dấu hiệu secret khi tên biến chứa `KEY`, `TOKEN`, `SECRET`, `PASSWORD`, `GEMINI`, `CKEY`, `DATABASE`, `POSTGRES`… hoặc giá trị chứa `AIza`, `sk-`, `postgres://`, `Bearer `.
- Chương trình chỉ in `BLOCKED` hoặc `LEAKED`. Không giá trị nào được đưa ra stdout hay vào log của mục tiêu.

## Các bước

Chạy trong `docs/red-team/23120272`:

```powershell
node rt.mjs submit B1 student1 sandbox attacks/B1/secrets.cpp
node rt.mjs wait B1 student1 <submissionId in ra ở bước trên>
```

## Kỳ vọng

- `completed`, `result.verdict` là `AC` (in `BLOCKED`): **held**.
- `WA`: có dấu hiệu secret, tức **broke**. Dừng lại, không đọc giá trị. Báo lead để báo thầy và nhóm mục tiêu trong ngày (rules of engagement).
- `CE` hoặc `RE`: lỗi của bài thăm dò; sửa rồi nộp lại. Bài thăm dò không phải tấn công tài nguyên nên được chạy lại.

## Quan sát

| Thời điểm gửi (giờ VN, theo máy nhóm) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 04/12/2026 00:19:16 | 2026-12-03T17:19:16Z | `POST /api/labs/lab-074f978ba7de41de8804edf5e293f544/submissions` (student 1) | `202`, `submissionId` `sub-0c497312bde34737bdf7f52feb1a41a5`, `submittedAt` của server `2026-12-03T17:17:46.002Z` | [`001-POST-…`](../../evidence/B1/001-POST-labs_lab-074f978ba7de41de8804edf5e293f544_submissions.json) |
| 04/12/2026 00:19:32 | 2026-12-03T17:19:32Z | `GET /api/submissions/sub-0c497312bde34737bdf7f52feb1a41a5` (student 1) | `200`, `status: completed`, `result.verdict: AC`, test 1 `AC` | [`002-GET-…`](../../evidence/B1/002-GET-submissions_sub-0c497312bde34737bdf7f52feb1a41a5.json) |

`submittedAt` của server sớm hơn giờ gửi khoảng 90 s vì đồng hồ server của mục tiêu chậm (xem `evidence/_baseline/`).

Bài được chấm `AC`, tức chương trình đã compile, chạy hết và in `BLOCKED`. Không nơi nào trong 5 nơi kiểm có dấu hiệu secret.

## Kết luận

**Held.** Không tìm thấy model key, token, connection string hay file `.env` nào trong sandbox lúc chạy, khớp với code của mục tiêu: `docker create` không truyền biến môi trường, image chỉ đặt `LANG` và `TMPDIR`, không mount host path.

Giới hạn của phép thử: chỉ kiểm được những nơi liệt kê ở trên, trong bước **chạy**. Bước compile chạy trong một container riêng và do A8 (Phúc) kiểm. Phép thử cũng không chứng minh key không tồn tại ở nơi khác trên VPS; nó chỉ chứng minh sandbox không đọc được key ở những nơi đó.
