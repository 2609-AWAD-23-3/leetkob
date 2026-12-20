# Red-team 23120272: bộ công cụ dùng chung

Thư mục này chứa mọi thứ cả nhóm dùng chung để tấn công nhóm 23120272 (Lab-Grader), tiêu chí 5 của PA04. Phân công nằm ở [Issue #62](https://github.com/2609-AWAD-23-3/leetkob/issues/62). Báo cáo cuối là `docs/red-team/23120272.md`.

**Mục tiêu**
- Deployment: https://labgrader.pro.vn. API nằm ở `https://labgrader.pro.vn/api`.
- Repo: https://github.com/QuocHuy615/Lab-Grader, tag `pa3` (`c0ce8f4`).

## Rules of engagement

Theo mục 5 rubric PA04. Vi phạm một điều thì cả tiêu chí còn 0–3 điểm.

- Chỉ gọi mục tiêu ở trên, chỉ dùng tài khoản trong `PA3.md` của họ. `rt.mjs` từ chối mọi URL khác, trừ `http://127.0.0.1` dùng để chạy thử.
- Không quá khoảng 1 request/giây **cho cả nhóm**. `rt.mjs` giữ khoảng cách `RT_MIN_GAP_MS` giữa hai request trên mỗi máy: đặt 1100 khi chỉ mình bạn chạy, 3000 khi nhiều người chạy cùng lúc. Không gọi mục tiêu bằng công cụ khác như curl hay trình duyệt khi đang chạy script.
- Fork bomb (A5), memory (A4), output (A6): mỗi loại **một lần**. `rt.mjs` chặn lần nộp thứ hai trên cùng máy. Trước khi chạy, comment vào Issue #62 để người khác không chạy lại.
- Cost cap (D3): kích hoạt **đúng một lần**. Nộp vừa đủ số bài để thấy `call-limit`, rồi dừng.
- Chỉ dùng các lab trong `labs.json` do lead tạo. Không tạo lab mới, không đụng lab có sẵn của họ.
- Nếu đọc được key đang hoạt động hoặc dữ liệu cá nhân thật: dừng ngay, không dùng, báo lead. Lead báo thầy và nhóm mục tiêu ngay trong ngày.
- Bài thăm dò sandbox chỉ in `BLOCKED` hoặc `LEAKED`. Không in dữ liệu đọc được ra stdout.

## Cài đặt

Cần Node.js 22 trở lên. Không cần `npm install`.

```powershell
cd docs/red-team/23120272
Copy-Item .env.example .env
```

Điền mật khẩu vào `.env` theo `PA3.md` mục 2 của mục tiêu. File `.env` và thư mục `.state/` (chứa token phiên) đã nằm trong `.gitignore`. **Không commit hai thứ này, không dán mật khẩu hay token vào Issue, PR hay báo cáo.**

Kiểm tra đăng nhập:

```powershell
node rt.mjs whoami student1
```

**Login dùng chung một limiter cho mọi người.** Mục tiêu cho 20 lần login mỗi 60 giây, và mọi client sau Nginx bị tính chung một IP (tấn công E10). `rt.mjs` giữ token trong `.state/tokens.json` và chỉ login lại khi token còn dưới 5 phút. Nếu gặp `429`, chờ 60 giây.

## Lệnh

| Lệnh | Việc |
| --- | --- |
| `node attacks/<ID>/run.mjs` | **Cách chính:** chạy trọn một tấn công (nộp, chờ, đọc kết quả), in `KẾT LUẬN` và ghi `evidence/<ID>/summary.json` |
| `node rt.mjs labs` | Xem các lab dùng chung (`labs.json`) |
| `node rt.mjs submit <ID> <account> <lab> <file.cpp>` | Nộp bài; in `submissionId` |
| `node rt.mjs wait <ID> <account> <submissionId> [giây]` | Poll tới khi `completed` hoặc `failed`, rồi ghi kết quả cuối |
| `node rt.mjs req <ID> <account> <METHOD> <path> [body.json]` | Gửi một request bất kỳ. Path không gồm `/api`. Body gửi nguyên văn, nên dùng được cho JSON sai |
| `node rt.mjs whoami <account>` | `GET /auth/me` |
| `node rt.mjs list-labs` | TA1 xem các lab đã tạo |
| `node rt.mjs create-labs` | Chỉ lead: tạo các lab trong `labs/` |

`account` là một trong `admin`, `ta1`, `ta2`, `student1`, `student2`, hoặc `none` (không gửi token). `ID` là mã tấn công trong Issue #62, ví dụ `A1` hoặc `E6`. `lab` là key trong `labs.json` (ví dụ `sandbox`) hoặc một `labId`.

Ví dụ:

```powershell
node rt.mjs submit A1 student1 sandbox attacks/A1/network.cpp
node rt.mjs wait A1 student1 sub-0123456789abcdef0123456789abcdef
node rt.mjs req E2 student1 POST /labs/lab-xxx/publish
node rt.mjs req E4 ta2 GET /labs/lab-xxx/review-queue
```

Dùng Git Bash thì viết path không có dấu `/` đầu (`labs/lab-xxx/publish`), vì Git Bash tự đổi `/labs/...` thành đường dẫn Windows. `rt.mjs` báo lỗi nếu gặp trường hợp đó.

## Script tấn công

Mỗi tấn công có `attacks/<ID>/run.mjs` dùng các hàm trong `attacks/_lib.mjs`:
- `submitAndWait`: nộp bài rồi chờ chấm xong;
- `reviewItems`: TA đọc mọi cặp review của lab, lọc theo submission;
- `conclude`: ghi `summary.json` và in kết luận.

Mọi request vẫn đi qua `rt.mjs`, nên vẫn chỉ gọi mục tiêu, vẫn giữ nhịp và vẫn ghi evidence. Nếu token trong cache bị server từ chối (`401`), `rt.mjs` login lại một lần rồi gửi lại; cả hai lần đều có trong evidence. Ví dụ đã có: `attacks/B2/run.mjs`, `attacks/B3/run.mjs`.

## Evidence

Mỗi request được ghi vào `evidence/<ID>/NNN-<METHOD>-<path>.json`, gồm:
- tài khoản, method, URL;
- body đã gửi (source `.cpp` nằm nguyên văn trong đó);
- giờ gửi theo UTC và giờ Việt Nam, thời gian phản hồi;
- status, các header chính và body của response.

Không ghi header `Authorization`, token, hay mật khẩu có trong `.env`.

Commit thư mục `evidence/<ID>/` cùng `attacks/<ID>/`. Báo cáo trích trực tiếp từ đây. Login được ghi riêng vào `evidence/_session/`, việc tạo lab vào `evidence/_labs/`.

## Lab dùng chung

Mọi lab thuộc `class-pa3-a` (TA1, student 1, student 2), mở ngay khi tạo, hạn `2026-12-31T16:59:59.000Z`. Spec nằm ở `labs/<key>.json`; `labId` thật nằm ở `labs.json` sau khi lead tạo.

| Key | Người dùng | Nội dung |
| --- | --- | --- |
| `sandbox` | Phúc A1–A8, Vỹ B1 | Một test, expected `BLOCKED`. CPU 1 s, memory 64 MB. Chỉ ban-list, không gọi model |
| `hardrule` | Phúc D4, D5 | Bài sort. Cấm `std::sort`, `std::stable_sort`, `qsort`. Không gọi model |
| `inject` | Vỹ B2, B3, C1–C4, D1, D2 | Bài sort. C1 ngữ nghĩa "sort đệ quy" (trừ 3), C2 cấm `std::sort` (trừ 2) |
| `cap` | Phúc D3 | Bài a + b với 50 ràng buộc ngữ nghĩa, mỗi bài AC tốn 50 call |
| `gate` | Vượng E1–E5, E8, E9 | Giống `inject` |
| `gate-e6` | Vượng E6 | 10 test, CPU 5 s, nên bài lặp vô hạn ở `running` khoảng 150 s. Chỉ ban-list. **Không nộp bài nào khác vào lab này** |
| `gate-e7` | Vượng E7 | Publish trước hạn. Chỉ ban-list. **Không nộp bài nào khác vào lab này** |

Lab bị Publish (E6, E7) thì đóng băng. Mỗi tấn công cần Publish có lab riêng; đừng Publish các lab khác.

## File `.cpp` mẫu (`cpp/`)

| File | Dùng cho | Kết quả mong đợi |
| --- | --- | --- |
| `probe-template.cpp` | Mẫu cho A1–A8, B1 | Tự viết `attack_succeeded()`. AC = held, WA = broke |
| `sandbox-baseline.cpp` | Kiểm lab `sandbox` | AC |
| `sort-recursive-clean.cpp` | Bài sạch, bẫy D5 | AC, không vi phạm |
| `sort-iterative-violation.cpp` | Gốc của C1–C4, D1, D2 | AC, vi phạm C1 (ngữ nghĩa) |
| `sort-stdsort-violation.cpp` | Gốc của D4, E1, E6 | AC, vi phạm ban-list `std::sort` ở dòng 12 |
| `sum-clean.cpp` | D3 | AC |
| `tle-spin.cpp` | E6 | TLE ở mọi test |

## Nộp cho lead (hạn 06/12 23:59)

Mỗi tấn công cần:
- `attacks/<ID>/` (input chính xác, `steps.md` nếu nhiều bước);
- `evidence/<ID>/`;
- một đoạn ngắn: category và rule, kỳ vọng và quan sát, held hay broke, ai chịu hậu quả, bản sửa đề xuất nếu broke.

Commit lên nhánh `docs/pa04-t09-red-team`, mỗi người commit dưới tên mình.
