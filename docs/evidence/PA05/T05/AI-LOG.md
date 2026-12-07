# AI log — PA05-T05

## 2026-12-06 → 07 — Màn hình TA và admin

Tool: Claude Code (desktop app), model Claude Opus 5.5 (`claude-opus-5-5`).
Asked for: Làm T05 trên nhánh `feat/pa05-t05-ta-admin-screens` (từ `develop` `7366649`), gồm:

- đọc Issue #69 và các contract;
- làm màn TA và admin trên nền `web/` của T13;
- viết test, chạy walkthrough local, viết evidence.

Kept:

- **Một SPA duy nhất trong `web/`,** không tách web riêng cho admin. Phân quyền có 3 lớp: server, `roles` trong `route-config`, menu của sidebar. Admin không phải bản mở rộng của TA, nên trang lab chỉ mở cho TA.
- **Chỉ dùng component có sẵn của T13.** Thêm một component dùng chung là `FormDialog`, cho các form trong modal (tạo lớp, tạo TA, gán TA, đổi tên, đặt lại mật khẩu). Cần Vỹ review.
- **Kiểm tra cục bộ trước khi mở hộp xác nhận:** trigger gọi `preventDefault()` khi thiếu input. Server vẫn kiểm lại, nên lỗi của server vẫn hiện tên error.
- **Idempotency-Key:** dùng lại key khi nội dung không đổi, đổi key khi nội dung đổi.
- **Giờ:** nhập theo giờ Việt Nam (GMT+7), gửi UTC.

Changed:

- Thêm `features/staff/`, `features/ta-lab/`, `components/form-dialog.tsx`, `api/use-refresh.ts` và các kiểu trong `api/contracts.ts`.
- Sửa `route-config`, breadcrumb trong `app-shell` và `classes.tsx`; bỏ `PlaceholderPage`.
- Sửa 3 test placeholder của T13 trong `tests/app.test.tsx`, vì màn thật đã thay placeholder (ghi ở README).

Rejected:

- Gõ ID ở bất kỳ bước nào: gán TA chọn từ danh sách, review và khiếu nại mở bằng link.
- Chỉ ẩn nút: mỗi nút ẩn đều có direct request chứng minh server từ chối.
- Real-time cho TA: ngoài phạm vi T05. Thay bằng tải lại khi quay lại tab.

Mistakes caught:

- **Đổi mã mời:** lúc đầu gọi sai đường dẫn cho TA. Contract dùng `/admin/classes/{id}/invite-code` cho cả admin và TA của lớp. Đã sửa, và bỏ helper `missing()` để dùng `localProblem` có sẵn.
- **Mã mời hiện hai lần** (thẻ `code` và `IdChip`). Chỉ giữ `IdChip`.
- **Test:**
  - query trùng nhiều phần tử: đổi sang tìm trong bảng;
  - dùng lại body của một `Response` hai lần: đổi sang `mockImplementation`;
  - tìm `main` trước khi phiên tải xong: đổi sang chờ alert trước.
- **Worker gọi model thật 2 lần trong walkthrough local.** Assistant tưởng `MODEL_OFF=1` tắt cả worker, nhưng biến này chỉ có tác dụng với checker. Đã ghi lại trong README; không dùng lần chạy này làm bằng chứng model thật, không in key.
- **Vượng phát hiện khi thử giao diện:** tab Review queue hiện badge "1" và "còn chờ 1" nhưng queue rỗng. Nguyên nhân: assistant dùng thẳng `pendingCount`, mà theo `review-queue.md` số này đếm cả bài chưa chấm xong. Đã tách thành "chưa chấm" và "chưa review"; badge chỉ đếm mục chưa review. Thêm test cho trường hợp này (mutation M9) và sửa câu báo `pending-reviews`.
- **Lời giải thích khiếu nại bị lỗi dấu:** do gửi bằng `curl` trên Git Bash Windows, không phải lỗi API. Đã ghi lại; không tạo lại khiếu nại vì mỗi khoản trừ chỉ khiếu nại được một lần.

By hand: Vượng yêu cầu làm T05 và quyết định giữ một SPA. Assistant đọc contract và code, viết code, test, mutation, direct request, chạy walkthrough local và viết evidence. Chưa commit hay mở PR; chờ Vượng cho phép.

Checks: xem [README.md](README.md).

- `web`: 78/78 test; lint, typecheck, build đều đạt.
- Root: `npm test` 725 pass, 4 skip; build, lint, type-check, format-check đều đạt.
- Gỡ từng kiểm tra trong 9 lần thử thì lần nào cũng có test fail.
