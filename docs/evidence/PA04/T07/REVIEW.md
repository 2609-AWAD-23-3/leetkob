# Review trước commit — PA04-T07

Ngày 29/11/2026. Assistant tự rà lại Issue #60 hiện tại trên GitHub, rubric PA04 tiêu chí 4, plan, contract, toàn bộ source/test thay đổi và evidence. Đây không phải review độc lập hay approval của Phúc.

## Kết quả và lỗi đã sửa

**[P2, đã sửa] Khóa completion sau Publish quá rộng.** Một sinh viên nộp hai lần; job cũ còn đang chạy, worker khác chấm xong lần nộp mới. Publish hợp lệ dựa trên bài mới, nhưng điều kiện cũ từ chối completion của mọi bài trong lab đã publish, khiến bài cũ có thể bị treo hoặc bị xem là stale lease. Sửa cả hai store: khóa kết quả bài được tính; job đã chạy của bài bị thay thế vẫn hoàn tất được, không đổi bài được tính, queue, mẫu hay publication. Không mở lại điểm hoặc cho rejudge bài đã công bố.

Test tái hiện được thêm trước sửa: [review-regression-red.txt](review-regression-red.txt), exit 1 (`false !== true`). Test nằm trong shared human-gate suite, được chạy trên in-memory lẫn Postgres. Bổ sung test lấy mẫu đúng một lần trên tổng pass của nhiều sinh viên, tránh lỗi làm tròn riêng từng người.

**Evidence đã đồng bộ:** chỉnh contract và README về completion; ghi review vào AI-LOG; phân biệt các log lịch sử với log cuối; chạy lại các quality command, HTTP local và toàn bộ Postgres suite; cập nhật source fingerprint. Không thay label/eval data/test expectation chỉ để che regression.

## Đối chiếu yêu cầu

| Yêu cầu của Issue #60 | Code/test/evidence local | Nghiệm thu còn lại |
| --- | --- | --- |
| Mọi violation/unsure và `ceil(10%)` pass, ngẫu nhiên phía server | `review-sampling.ts`, hai review store; test 0/1/10/11 pass, nhiều sinh viên | Phúc kiểm độc lập seed/số lượng |
| Chốt thời điểm và bài chấm muộn; RNG truyền vào được | Contract: sau deadline và hoàn tất quần thể; persisted sample/fingerprint; test queued, thay bài, restart và concurrent reads | Kiểm trên bản deploy cuối |
| API từ chối Publish khi pending, student, TA lớp khác | Contract, API tests, HTTP loopback thật và Postgres; 409/403/403 | Chưa có direct requests trên deployment |
| Không công bố điểm qua checker | Checker không sửa trong diff; không import API/DB; test student không đọc verdict trước Publish được giữ | API đọc điểm sau Publish là PA05, không nhận đã kiểm luồng hiển thị điểm hoàn chỉnh |
| TA sửa ngoài queue; ghi ai/lúc nào/cũ/mới | All-items endpoint, detail/decision dùng được ngoài mẫu; `originalVerdict` và lịch sử TA; unit/contract/Postgres tests | Phúc đối chiếu audit trên deployment |
| Violation phải chỉ dòng | API đọc evidence từ code đã lưu; test thiếu, sai dòng, CRLF và phân quyền được giữ | Direct request trên deployment |
| Where we stop it bằng số liệu | README mục 4 có số fixture, công thức xác suất bỏ sót và giới hạn; không gọi là số liệu production | T10 đưa vào PA4.md; bổ sung run/deployment thực tế |
| Test trước hoặc cùng commit code | 7 test ban đầu và test regression có log đỏ trước sửa; chưa commit, không có history giả | Commit giữ cả code và test; Phúc review độc lập |

## Giới hạn để người review biết

- Chưa deploy, chưa có review của Phúc, chưa merge và chưa đóng Issue #60. Checklist tương ứng vẫn để trống.
- Quần thể lấy mẫu là verdict gốc của checker, không thay theo TA override; nếu không, một quyết định TA có thể bốc lại mẫu liên tục. Pass ngoài mẫu chưa review không thành TA decision mặc định.
- Backfill lập baseline cho review PA03 từ dữ liệu hiện tại trước khi upgraded store nhận công việc. Không thể tái dựng dữ liệu lịch sử đã bị thay ngoài application trước nâng cấp.
- Khi deploy cần dùng API/worker cùng bản T07 và migration mới; bảo đảm không còn worker cũ ghi kết quả theo cơ chế khóa cũ.
- Không thêm API rejudge, appeals hay student marks; không gọi model thật. Không sửa package/lockfile, workflow, dev set hoặc eval-cases.

Kết luận: có thể chuẩn bị commit/PR cho phần implementation local khi checks cuối pass; các evidence/review deployment là điều kiện hoàn tất Issue, không được suy ra từ test local.
