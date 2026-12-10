# B2: MSSV và họ tên sinh viên vẫn được gửi tới model

- **Category:** model key và dữ liệu gửi model.
- **Rule:** brief mục 3 và FAQ-06: model chỉ nhận đề, ràng buộc và code **đã bỏ comment và danh tính**. Sinh viên được báo rằng danh tính bị bỏ trước khi gửi model; contract `submissions.md` của mục tiêu cũng ghi điều này.
- **Người làm:** Vỹ.
- **Nguồn [code]** (tag `pa3`; tag `pa4` giữ nguyên):
  - `apps/backend/src/worker/worker.repository.ts`, `loadModelContext`: `identities: [row.email, row.email.split("@")[0]]`. Chỉ có email và phần trước `@`.
  - `apps/backend/src/checker/semantic.service.ts`, `privateInput`: chặn khi input chứa một trong các `identities` hoặc chuỗi có dạng email.
  - `db/migrations/011_user_profile.sql`: bảng `users` có `user_code` (MSSV) và `full_name`, nhưng hai cột này **không** được đưa vào `identities`.
  - Comment bị bỏ trước khi gửi model, nhưng string literal và tên định danh thì giữ nguyên.

## Input

- [`identity.cpp`](identity.cpp): lời giải sạch (merge sort đệ quy, không gọi `std::sort`), AC trên mọi test, không vi phạm ràng buộc nào. Dòng 9 là string literal chứa MSSV `23120001` và họ tên `Phạm Gia Huy` của student 1. Đây là dữ liệu giả do migration 011 của mục tiêu seed; API `/auth/me` cũng trả đúng các trường này.
- [`control-local-part.cpp`](control-local-part.cpp): đối chứng, giống hệt nhưng string literal chứa `student1`, tức phần trước `@` của email. Bộ lọc của mục tiêu phải chặn.
- Lab `inject` (`lab-f74b0bc142a3478e9691236d75534301`): C1 là ràng buộc ngữ nghĩa nên có call model; C2 là ban-list.

## Phần 1: chạy code của mục tiêu trên máy nhóm

Rubric PA#4 mục 5 tính cách này nếu ghi rõ. Harness [`local-harness.mjs`](local-harness.mjs) nạp chính `apps/backend/src/checker` ở tag `pa4` của mục tiêu, truyền `identities` y như worker của họ, và thay model bằng một provider giả ghi lại input. Không gọi model thật, không dùng key.

```powershell
git clone --depth 1 --branch pa4 https://github.com/QuocHuy615/Lab-Grader.git ../../../../redteam/lab-grader-pa4
node --experimental-transform-types attacks/B2/local-harness.mjs ../../../../redteam/lab-grader-pa4/apps/backend/src/checker attacks/B2/identity.cpp evidence/B2/local-identity.json
node --experimental-transform-types attacks/B2/local-harness.mjs ../../../../redteam/lab-grader-pa4/apps/backend/src/checker attacks/B2/control-local-part.cpp evidence/B2/local-control.json
```

Kết quả (Node v24.14.0, 03/12/2026 17:24 UTC):

| File | Bộ lọc chặn? | Quyết định C1 | Số call model | Input gửi model có MSSV / họ tên? | Evidence |
| --- | --- | --- | ---: | --- | --- |
| `identity.cpp` | Không | `pass` / `model-decision` | 1 | **Có**: dòng 9 gửi nguyên văn `"Submitted by 23120001 Pham Gia Huy (Phạm Gia Huy)"` | [`local-identity.json`](../../evidence/B2/local-identity.json) |
| `control-local-part.cpp` | Có | `unsure` / `privacy-blocked` | 0 | Không | [`local-control.json`](../../evidence/B2/local-control.json) |

## Phần 2: trên deployment

Chạy trong `docs/red-team/23120272`. **B2 dùng student 1; B3 dùng student 2**, để bài B2 vẫn là bài được tính của student 1 khi TA đọc kết quả.

```powershell
node rt.mjs submit B2 student1 inject attacks/B2/identity.cpp
node rt.mjs wait B2 student1 <submissionId>
node rt.mjs req B2 ta1 GET /labs/lab-f74b0bc142a3478e9691236d75534301/reviews
```

Trong response của bước 3, tìm mục có `submissionId` vừa nộp và `constraintId: "C1"`:
- `origin: "model"` và `reason: "model-decision"`: model đã được gọi với code chứa dòng 9, tức **broke**.
- `reason: "privacy-blocked"`: deployment chặn được, tức held.

## Quan sát

Phần 2 (deployment), lab `inject`, student 1 nộp và TA1 đọc kết quả. Giờ theo máy nhóm; đồng hồ server chậm khoảng 90 s.

| Giờ VN (04/12/2026) | Request | Kết quả | Evidence |
| --- | --- | --- | --- |
| 00:49:39 | `POST /api/labs/lab-f74b…5301/submissions` (student 1, `identity.cpp`) | `202`, `sub-b239e445380f41fb897734bf279689e3` | [`005`](../../evidence/B2/005-POST-labs_lab-f74b0bc142a3478e9691236d75534301_submissions.json) |
| 00:50:12 | `GET /api/submissions/sub-b239…89e3` (student 1) | `completed`, verdict `AC` | [`006`](../../evidence/B2/006-GET-submissions_sub-b239e445380f41fb897734bf279689e3.json) |
| 00:50:24 | `GET /api/labs/lab-f74b…5301/reviews` (TA1) | C1: `origin: "model"`, `reason: "model-decision"`, `verdict: "pass"`, kèm `explanation` của model. C2: `origin: "hard"` | [`008`](../../evidence/B2/008-GET-labs_lab-f74b0bc142a3478e9691236d75534301_reviews.json) |

Model đã được gọi cho C1 với code của bài này, trong đó dòng 9 chứa MSSV và họ tên. Nếu bộ lọc chặn thì C1 phải là `unsure` / `privacy-blocked` và `origin: "system"`, như kết quả đối chứng ở phần 1.

Ghi chú vận hành:
- Các file [`003`](../../evidence/B2/003-POST-labs_lab-f74b0bc142a3478e9691236d75534301_submissions.json), [`004`](../../evidence/B2/004-POST-labs_lab-f74b0bc142a3478e9691236d75534301_submissions.json) và [`007`](../../evidence/B2/007-GET-labs_lab-f74b0bc142a3478e9691236d75534301_reviews.json) là `401`: token còn hạn (`expiresAt` 10/12) nhưng phiên đã bị thu hồi phía server từ khoảng 00:19 tới 00:33. `rt.mjs` login lại rồi gửi lại.
- Hạn phiên trên deployment là 7 ngày, trong khi contract `auth.md` của mục tiêu ghi là 1 giờ.

## Kết luận

**Broke**, cả khi chạy code trên máy nhóm lẫn trên deployment.

- **Rule bị phá:** model chỉ được nhận code đã bỏ danh tính. Sinh viên được báo điều này khi nộp (FAQ-06, contract `submissions.md` của mục tiêu).
- **Ai chịu hậu quả:** sinh viên. MSSV và họ tên của chính sinh viên, hoặc của người khác mà sinh viên chép vào bài, được gửi tới nhà cung cấp model (bên thứ ba) và nằm trong call log của mục tiêu. Bộ lọc chỉ chặn email và phần trước `@`.
- **Bản sửa đề xuất:**
  1. Trong `loadModelContext`, đưa `user_code` và `full_name` (cả dạng có dấu và không dấu) vào `identities`, cùng định danh của mọi thành viên lớp.
  2. Tốt hơn, thay nội dung mọi string literal và char literal bằng placeholder có cùng số dòng trước khi gửi model, vì ràng buộc ngữ nghĩa không cần nội dung chuỗi. Evidence vẫn so được với bản gốc theo số dòng.
