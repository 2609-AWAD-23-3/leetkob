# AI log — PA04-T07

## 2026-11-29 — Human gate theo bốn quyết định đã chốt

Tool: Codex desktop, GPT-6; đọc/sửa repo và chạy PowerShell, Node, Postgres local qua Docker.

Asked for: Vượng hỏi yêu cầu và gap T07, chốt bốn đề xuất về thời điểm/mẫu cố định/chấm lại/review ngoài mẫu, duyệt plan rồi giao thực hiện.

Changed: thêm sampling và fingerprint, migration, hai store, đường duyệt ngoài mẫu, OpenAPI, contract, test unit/contract/integration/e2e và evidence. Nhánh local từ `develop` `21b6022`; chưa commit, push hay cập nhật Issue/PR.

Rejected: không mở thêm API rejudge ngoài scope T07; phần đọc điểm sinh viên giữ cho PA05; không sửa data, label hay checker để làm gate xanh; không nhận evidence loopback là deployment; không tự nhận Phúc đã review. Không gọi provider thật hoặc đọc model key.

By hand: Vượng quyết định hành vi và giao thực hiện. Codex viết code, test và tài liệu; chưa có review độc lập hay thực nghiệm TA trên deployment. Bảy test mới đỏ trước implementation; các test bổ sung và test PA03 thay đổi theo contract được hoàn thiện trong cùng working tree, chưa có commit history để chứng minh thứ tự commit. Kết quả command, source fingerprint và giới hạn xem README cùng log bên cạnh; không ghi checksum working tree thành commit SHA.

## 2026-11-29 — Review trước commit

Asked for: Vượng yêu cầu review toàn bộ yêu cầu và evidence trước khi commit.

Changed: đối chiếu lại Issue #60 trên GitHub, rubric, contract, toàn bộ diff và fingerprint/log; tìm regression completion sau Publish chặn cả bài cũ không được tính. Thêm test đỏ trước khi sửa, rồi thu hẹp điều kiện khóa ở cả hai store để job cũ hoàn tất mà không đổi publication. Thêm test làm tròn mẫu trên tổng pass của nhiều sinh viên. Cập nhật contract/evidence và chạy lại checks.

Rejected: không nhận đây là review độc lập của Phúc, không tick checklist deployment, không commit/push. Không mở API rejudge. Các kết quả trước review giữ vai trò lịch sử; log cuối và source fingerprint được cập nhật sau thay đổi.

## 2026-11-29 — Chuẩn bị commit, push và PR theo yêu cầu

Asked for: Vượng yêu cầu đổi nhánh thành `feat/pa04-t07-human-gate`, sau đó commit, push và mở PR vào develop.

Changed: đổi tên nhánh, cập nhật tên nhánh/trạng thái trong plan và evidence, kiểm lại source fingerprint và format trước commit. Giữ nguyên các entry trước như lịch sử tại thời điểm thực hiện. Code và test được đóng gói cùng commit implementation; không tái dựng history để tạo thứ tự test/code giả.

Rejected: không tự merge, đóng Issue #60 hoặc nhận Phúc đã approve; deployment và review độc lập vẫn chờ. Quyền commit/push/PR được Vượng cấp rõ trong chat này.
