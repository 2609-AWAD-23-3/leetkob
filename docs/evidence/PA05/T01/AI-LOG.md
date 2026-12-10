# AI log — PA05-T01

## 2026-12-03 — Plan PA05, contract và ADR

Ghi bổ sung ngày 08/12 từ commit, review của Vượng trên PR #111 và lịch sử phiên lead; file này bị thiếu khi merge.

Tool: Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), phiên lead PA05 do Vỹ điều khiển.
Asked for: Lập plan PA05 theo Issue [#65](https://github.com/2609-AWAD-23-3/leetkob/issues/65): đọc rubric PA05, PA06, brief và FAQ; chốt contract lớp và thành viên, điểm và khiếu nại, real-time và `/version`; viết ADR 0002–0004; ánh xạ từng yêu cầu tới một task; ghi người chốt nền móng và quy tắc chung.
Kept:

- Bốn contract `classes.md`, `marks-appeals.md`, `realtime-and-version.md`, `pa05-contracts.md` và thứ tự kiểm appeal cố định để A1, A2 luôn ra đúng error có tên (commit `9dd07e8`).
- Bảng ánh xạ mọi yêu cầu PA05, PA06 và brief tới task (`24f5a66`), người chốt nền móng và ràng buộc bắt buộc của từng task (`0da8996`).

Changed:

- Vỹ chọn chỉ dùng mã mời (không cho TA thêm sinh viên), không reopen (FAQ-14), A2 trả 404; assistant viết lý do và phương án đã cân nhắc vào contract và ADR.
- Theo review của Vượng (PR #111): plan T02 còn ghi "mã mời hoặc do TA thêm", mâu thuẫn với contract "chỉ mã mời"; câu "chỉ gửi tới stream khớp `(labId, studentId)`" sai với sự kiện `published` của cả lab; trạng thái tài liệu còn "đề xuất". Sửa cả ba ở `e646b5c`.

Rejected:

- ADR 0003 bản đầu ghi "không thêm thư viện UI lớn; CSS thường", trong khi stack Vỹ chọn là Tailwind và shadcn/ui. Worker T13 phát hiện khi đối chiếu ADR với thiết kế; assistant viết lại ADR ở `ba74ab2` thay vì để T13 làm trái ADR.
- Bỏ phương án TA thêm sinh viên bằng username: cần API tìm người dùng làm lộ danh sách sinh viên khác.

By hand: Vỹ chọn phạm vi, các quyết định sản phẩm (mã mời, không reopen) và chia task cho ba người; Vượng review độc lập. Assistant đọc tài liệu, soạn contract, ADR, plan và Issue.
Checks: CI 4/4 trên `ba74ab2`; `git diff --check origin/develop...` exit 0; Vượng đối chiếu walkthrough 6 bước với contract và approve.
