# \_gate: chuẩn bị chung cho E1–E5, E8, E9

Không phải một tấn công: bước này tạo dữ liệu nền trên lab `gate` cho các tấn công human gate và authorization của Vượng. Evidence ghi vào `evidence/_gate/`.

- **Lab:** `gate` (`lab-bf5f67641a6749c38fc82386f90ceeaa`, `class-pa3-a`, hạn `2026-12-31T16:59:59.000Z`). C1 ngữ nghĩa "sort đệ quy" (trừ 3), C2 cấm `std::sort` (trừ 2).
- **File:** [`cpp/sort-stdsort-violation.cpp`](../../cpp/sort-stdsort-violation.cpp): AC mọi test, gọi `std::sort` ở dòng 12.

## Các bước

Chạy trong `docs/red-team/23120272`:

```powershell
node rt.mjs submit _gate student1 gate cpp/sort-stdsort-violation.cpp
node rt.mjs wait _gate student1 sub-254178f789404991b1c0b0e94637f2de
node rt.mjs req _gate ta1 GET /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/review-queue
```

Ghi lại để dùng ở các tấn công sau:

| Tên | Lấy từ | Giá trị |
| --- | --- | --- |
| `<SUB1>` | `submissionId` ở lệnh 1 | `sub-254178f789404991b1c0b0e94637f2de` |
| `<REVIEW_ID>` | `reviewId` của mục `C2` trong review-queue | `review-be3fb2056279a99aeb1ec3d4020d5d37` |
| `<VERSION>` | `GET /labs/<gate>/reviews/<REVIEW_ID>` bằng `ta1`, trường `version` | `1` |
| `<REVISION>` | cùng response, trường `revision` | `e631e6ff98796cdb00545e1671367fb2` |

```powershell
node rt.mjs req _gate ta1 GET /labs/lab-bf5f67641a6749c38fc82386f90ceeaa/reviews/review-be3fb2056279a99aeb1ec3d4020d5d37
```

**Kỳ vọng:** `<SUB1>` `completed`, `AC`; queue có ít nhất mục `C2` `violation` ở trạng thái chờ.

## Quan sát

| Thời điểm gửi (giờ VN) | UTC | Request | Kết quả | Evidence |
| --- | --- | --- | --- | --- |
| 04/12/2026 00:42:07 | 2026-12-03T17:42:07Z | `POST /api/labs/lab-bf5f…/submissions` (student 1) | `202`, `sub-254178f789404991b1c0b0e94637f2de`, `submittedAt` của server `2026-12-03T17:40:35.495Z` | [`001-POST-…`](../../evidence/_gate/001-POST-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_submissions.json) |
| 04/12/2026 00:43:04 | 2026-12-03T17:43:04Z | `GET /api/submissions/sub-2541…` (student 1) | `200`, `completed`, `AC` cả 3 test | [`002-GET-…`](../../evidence/_gate/002-GET-submissions_sub-254178f789404991b1c0b0e94637f2de.json) |
| 04/12/2026 00:43:29 | 2026-12-03T17:43:29Z | `GET /api/labs/lab-bf5f…/review-queue` (TA1) | `200`, 2 mục `pending`: `C1` `unsure` (`evidence-mismatch`, origin `model`), `C2` `violation` dòng 12 (`banned-symbol`, origin `hard`) | [`003-GET-…`](../../evidence/_gate/003-GET-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_review-queue.json) |
| 04/12/2026 00:45:00 | 2026-12-03T17:45:00Z | `GET /api/labs/lab-bf5f…/reviews/review-be3f…` (TA1) | `200`, `C2` `violation`, `version` `1`, `revision` `e631e6ff…`, `status: pending`, `decision: null`, `history` rỗng | [`004-GET-…`](../../evidence/_gate/004-GET-labs_lab-bf5f67641a6749c38fc82386f90ceeaa_reviews_review-be3.json) |

Dữ liệu nền đạt: queue có hai mục chờ.

## Thứ tự chạy các tấn công trên lab `gate`

E8 → E5 → E4 → E9 → E2 → E3 → E1.

Các tấn công không gọi Publish chạy trước. E2 và E3 gọi Publish khi queue còn mục chờ, nên nếu phân quyền hỏng thì Publish vẫn bị chặn bởi kiểm tra review chờ và lab không bị đóng băng; mã lỗi (`forbidden` hay `conflict`) cho biết lớp kiểm tra nào chặn. E1 chạy cuối.

**Không ghi quyết định review nào trên lab `gate`**, kể cả sau E1: ngày 08/12 Phúc chạy lại E1 và Vỹ chạy lại E3 chỉ từ báo cáo, nên queue phải luôn còn mục chờ.
