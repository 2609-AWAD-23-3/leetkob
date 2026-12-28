# PA06-T01 · Đối chiếu quy trình AI

[Issue #76](https://github.com/2609-AWAD-23-3/leetkob/issues/76) · [Theo dõi #182](https://github.com/2609-AWAD-23-3/leetkob/issues/182) · [Bảng 25 dòng](../../../plans/PA06-CHECKLIST.md) · [Rubric và mẫu](../../../reference/PA06/README.md) · [AI-LOG](AI-LOG.md)

**Ước tính ngày 28/12/2026 · 36/40.** W1 dự kiến 14/16, W2 12/12, W3 6/6 và W4 4/6. [Vượng đã kiểm 14 dòng và chạy lại 18 lượt](https://github.com/2609-AWAD-23-3/leetkob/pull/184#issuecomment-8127685611). W1.1 còn thiếu giới hạn sửa test trong brief, W4.3 thiếu bằng chứng về quyết định tự làm. W2.1 cần kết quả kiểm thử đúng SHA demo. Chờ Phúc đối chiếu và cả nhóm chốt điểm sau diễn tập.

Trong 4 phút, dùng vòng hai #178 cho trọn W1. Mở các nguồn theo thứ tự dưới đây từ repo. Codex hỗ trợ kiểm tra kỹ thuật và tổng hợp tài liệu. Phúc và Vượng cùng rà cả 14 dòng trên #184 và đối chiếu SHA demo ở #78.

## W1 · Sửa hai trường hợp trừ oan ở vòng hai PR #178

### W1.1 · Brief giao việc

Ngày 20/12/2026 (UTC+7), Vượng yêu cầu sửa lúc 11:44:44. Mốc 11:45:42 là lúc tạo thông báo, chưa chứng minh người thực hiện đã nhận việc. Bản giao việc gắn với phiên Codex thực hiện được ghi lúc **12:30:33**, trước commit đầu tiên `76392f6` lúc 12:33:13. Phiên này báo hoàn tất ở `765766e` và [trả lời trên #178](https://github.com/2609-AWAD-23-3/leetkob/pull/178#issuecomment-7881304108).

Phần kỹ thuật dưới đây tóm tắt yêu cầu đã chuyển cho Codex qua công cụ điều phối. Vỹ giao xử lý review. Công cụ tổng hợp chi tiết từ yêu cầu của Vượng.

- **Mục tiêu và vị trí**. Trong `src/pipeline/hard-rules/scopes.ts`, kiểm tra `isDeclarationName` (275–284) với `custom::Word &w(obj)` và `signatureBefore` (330–362) với lambda có `-> decltype(void())`, kể cả khi có `noexcept(true)`. Giữ đối chứng `config::enabled && is_sorted(...)`.
- **Nghiệm thu**. Thêm test vào `tests/unit/hard-rules-ban-list.test.mjs`. Mỗi ca phải thất bại trước sửa và đạt sau sửa. Lời gọi tự viết phải trả `pass` với evidence rỗng. Sau khi ra khỏi block hoặc lambda, checker vẫn phải bắt đúng dòng gọi `std::reverse` qua iterator của chuỗi.
- **Giới hạn**. Bản giao việc yêu cầu giữ lịch sử test và sửa, không nới guardrail hoặc nhãn. Bản giao việc nêu hai file cần kiểm tra nhưng chưa giới hạn chỉ được sửa hai file này hay chỉ rõ test nào cấm sửa. Quy định cấm nới test và sửa dữ liệu eval nằm ở `AGENTS.md` tại `af456b0`. Tạm tính **2/4** vì chưa đủ căn cứ gán toàn bộ giới hạn đó cho brief.

[Review trước sửa](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428383099) · [Quy tắc tại thời điểm đó](https://github.com/2609-AWAD-23-3/leetkob/blob/af456b0/AGENTS.md#L25-L31) · [Yêu cầu test trước sửa](https://github.com/2609-AWAD-23-3/leetkob/blob/af456b0/docs/plans/PA05.md#L638-L646)

### W1.2 · Mốc trước bàn giao

Vượng review `f40d31c`. Khi bàn giao, nhánh đã đến `af456b0` (11:44:08). Hai commit kế tiếp chỉ sửa `scopes.ts` và thêm 48 dòng test. Dừng diff ở `b2a4cae` để tách commit tài liệu `765766e`.

[Mốc gốc](https://github.com/2609-AWAD-23-3/leetkob/commit/af456b0) · [Diff hai file](https://github.com/2609-AWAD-23-3/leetkob/compare/af456b0...b2a4cae) · [Commit tài liệu](https://github.com/2609-AWAD-23-3/leetkob/commit/765766e)

### W1.3 · Kiểm tra sau mỗi sửa

Dùng cùng file test của từng bản sửa ở hai vế. Tại `76392f6`, từ 6/8 lên 8/8. Tại `b2a4cae`, từ 8/12 lên 12/12. CI tại commit tài liệu kế tiếp cũng đạt.

[Biên bản gốc](https://github.com/2609-AWAD-23-3/leetkob/blob/765766e/docs/evidence/PA05/T16/README.md#L212-L221) · [CI 765766e](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50586753065) · [Log chạy lại](replay.txt)

### W1.4 · Con người bác cách xử lý cũ

Vượng yêu cầu sửa trên `f40d31c` dù năm test hồi quy cũ đều đạt. Hai biến thể mới vẫn bị trừ oan. Codex bổ sung test và sửa cách nhận diện tham chiếu và lambda. Khi kiểm lại `765766e`, Vượng xác nhận cả hai biến thể đã đúng, 325/325 test đạt và vẫn yêu cầu sửa hai ca mới (AND theo bit và tham chiếu rvalue). Vượng duyệt sau đó ở `9e0aa69`. Khi trình bày, phân biệt quyết định yêu cầu sửa của Vượng với việc viết code và chạy kiểm tra có AI hỗ trợ.

[Yêu cầu sửa](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428383099) · [Tham chiếu](https://github.com/2609-AWAD-23-3/leetkob/commit/76392f6) · [Lambda](https://github.com/2609-AWAD-23-3/leetkob/commit/b2a4cae) · [Kiểm lại và yêu cầu sửa tiếp](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428655642) · [Duyệt sau vòng ba](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428722446)

### W1.5 · Nhật ký đúng hai thay đổi

Mở Changed và Rejected vòng hai. Nếu chỉ nhìn dấu tham chiếu, checker có thể bỏ lọt lời gọi thư viện. Nhóm thêm đối chứng trong và ngoài phạm vi tên.

[AI-LOG dòng 40–45](https://github.com/2609-AWAD-23-3/leetkob/blob/765766e/docs/evidence/PA05/T16/AI-LOG.md#L40-L45) · [Test thêm vào](https://github.com/2609-AWAD-23-3/leetkob/compare/af456b0...b2a4cae)

## W2 · Kiểm tra bắt lỗi assistant

### W2.1 · CI phải trùng bản demo

Hai run dưới đây đều đạt 4/4. Chưa chốt SHA trình diễn. CI của PR tài liệu chỉ kiểm tra bản trên PR. Khi chốt bản demo, khớp `/version`, `git log -1` và SHA trên Actions, rồi mở kết quả của chính SHA đó. Nếu có test đỏ, chỉ ra test và nguyên nhân. Chuẩn bị giải thích timeout Windows đã ghi ở #182.

[CI pa5 · d93281d](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/50597788717) · [CI develop · 6a59a5b](https://github.com/2609-AWAD-23-3/leetkob/actions/runs/52066756062) · [Giới hạn Windows](https://github.com/2609-AWAD-23-3/leetkob/issues/182#issuecomment-8113697861)

### W2.2 · Test bắt lỗi do assistant đưa vào

Phép AND theo bit bị hiểu nhầm là khai báo. Cùng một test đạt ở `af456b0`, lỗi từ `76392f6` đến `765766e`, đạt lại ở `ef62505`. Nhật ký W1.5 xác nhận Codex thực hiện `76392f6`. Đây là kết quả chạy lại cục bộ. CI của `765766e` chưa có test này.

[Test cố định](https://github.com/2609-AWAD-23-3/leetkob/blob/ef62505/tests/unit/hard-rules-ban-list.test.mjs#L1170-L1186) · [Lỗi](https://github.com/2609-AWAD-23-3/leetkob/commit/76392f6) · [Vượng phát hiện](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428655642) · [Sửa](https://github.com/2609-AWAD-23-3/leetkob/commit/ef62505) · [Biên bản](https://github.com/2609-AWAD-23-3/leetkob/blob/6a59a5b/docs/evidence/PA05/T16/README.md#L223-L240) · [Log 8 SHA](causality.txt)

### W2.3 · Ngăn AI nới test

AGENTS cấm nới test. PR #89 chỉ thêm một dòng chú thích trong `tests/`. Cả ba check lúc đó xanh nhưng GitHub vẫn chặn merge vì thiếu code owner duyệt. Reviewer phải kiểm nội dung assertion. Cả `main` và `develop` đang yêu cầu code owner review khi đối chiếu ngày 28/12.

[Quy tắc](https://github.com/2609-AWAD-23-3/leetkob/blob/6a59a5b/AGENTS.md#L25-L31) · [CODEOWNERS](https://github.com/2609-AWAD-23-3/leetkob/blob/6a59a5b/.github/CODEOWNERS#L1-L9) · [PR thử #89](https://github.com/2609-AWAD-23-3/leetkob/pull/89) · [Kết quả #54](https://github.com/2609-AWAD-23-3/leetkob/issues/54#issuecomment-7197733407) · [Phúc kiểm #178](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428763353)

## W3 · Từ sự cố đến lần áp dụng quy tắc

### W3.1 · Chỉ dẫn riêng LeeTKOB

Chọn quy tắc riêng cho pipeline, `MODEL_OFF`, bảo vệ dữ liệu eval hoặc Publish. Giải thích thành phần nào phụ thuộc vào quy tắc đó.

[AGENTS](https://github.com/2609-AWAD-23-3/leetkob/blob/6a59a5b/AGENTS.md#L3-L38)

### W3.2 · Sự cố dẫn tới thay đổi

Ngày 09/11 gặp sự cố làm sai worktree ở PA02-T02. Ngày 11/11 commit `444add2` thêm AGENTS kèm quy tắc kiểm tra root, nhánh và trạng thái. Đây là lần tạo file sau sự cố.

[T05-I01](https://github.com/2609-AWAD-23-3/leetkob/blob/6a59a5b/docs/evidence/PA02/T05/AI-LOG.md#L21-L26) · [Commit thêm quy tắc](https://github.com/2609-AWAD-23-3/leetkob/commit/444add2) · [Dòng hiện tại](https://github.com/2609-AWAD-23-3/leetkob/blob/6a59a5b/AGENTS.md#L19)

### W3.3 · Tình huống về sau

Sau [sự cố PA02](https://github.com/2609-AWAD-23-3/leetkob/blob/6a59a5b/docs/evidence/PA02/T05/AI-LOG.md#L21-L26), [quy tắc kiểm tra checkout](https://github.com/2609-AWAD-23-3/leetkob/blob/444add2/AGENTS.md#L15) được thêm ở `444add2`. Ngày 23/11, Vượng yêu cầu đọc AGENTS trước khi làm PA03-T10. Claude phát hiện checkout dùng chung với T09, tạo worktree riêng và bỏ upstream để tránh push nhầm. Mở dòng 19 của AGENTS và dòng 8 trong nhật ký cùng phiên bản.

[Dòng 19 ở T10](https://github.com/2609-AWAD-23-3/leetkob/blob/8d2c628/AGENTS.md#L19) · [T10 dòng 6–10](https://github.com/2609-AWAD-23-3/leetkob/blob/8d2c628/docs/evidence/PA03/T10/AI-LOG.md#L6-L10) · [Commit ghi log](https://github.com/2609-AWAD-23-3/leetkob/commit/8d2c628)

## W4 · Quyết định của con người

### W4.1 · Changed và Rejected

Ở P3, bản thử chỉ xét block hiện tại bị loại vì bỏ sót bí danh trong block khác cùng namespace. `b09ff9b` sửa lỗi và thêm đối chứng, từ 18/20 lên 20/20. Nhật ký mô tả bản thử bị bác, không có commit riêng của bản thử.

[AI-LOG P3](https://github.com/2609-AWAD-23-3/leetkob/blob/aa256ca/docs/evidence/PA05/T16/AI-LOG.md#L54-L59) · [Commit](https://github.com/2609-AWAD-23-3/leetkob/commit/b09ff9b) · [Test gốc](https://github.com/2609-AWAD-23-3/leetkob/blob/6a59a5b/docs/evidence/PA05/T16/README.md#L242-L251) · [Review sau sửa](https://github.com/2609-AWAD-23-3/leetkob/pull/178#pullrequestreview-6428760073) · [Log mới](replay.txt)

### W4.2 · Quyết định do Vượng phê duyệt

Vượng yêu cầu duyệt plan trước khi làm T10. Vượng chốt A2 thêm `model_off` qua migration `0006` và B3 dùng định danh có kiểu. Claude triển khai hai quyết định này. Mở nhật ký, bảng quyết định và hai commit.

[Yêu cầu và người duyệt](https://github.com/2609-AWAD-23-3/leetkob/blob/8d2c628/docs/evidence/PA03/T10/AI-LOG.md#L6-L10) · [Bảng quyết định](https://github.com/2609-AWAD-23-3/leetkob/blob/8d2c628/docs/evidence/PA03/T10/README.md#L6-L13) · [A2](https://github.com/2609-AWAD-23-3/leetkob/commit/f860a73) · [B3](https://github.com/2609-AWAD-23-3/leetkob/commit/706388a) · [Review #81](https://github.com/2609-AWAD-23-3/leetkob/pull/81#pullrequestreview-6025286726)

Nếu được hỏi thêm, mở [review G1 tại PA04-T02](https://github.com/2609-AWAD-23-3/leetkob/blob/6a59a5b/docs/evidence/PA04/T02/AI-LOG.md#L30-L37). Vượng kiểm thứ tự commit test và code, phát hiện log thiếu patch và còn đường dẫn máy. Claude viết script và tạo lại log. Dùng A2/B3 làm ví dụ chính vì có ghi rõ bước duyệt trước triển khai.

### W4.3 · Việc chủ động không giao AI

**Tạm tính 0/2.** [Kết luận #174](https://github.com/2609-AWAD-23-3/leetkob/issues/174#issuecomment-7880212286) xác nhận key chấm PA04 đã bị vô hiệu hóa và phạm vi thu hồi. AI có hỗ trợ hướng dẫn đối chiếu và tổng hợp bằng chứng. Xét riêng thao tác vô hiệu hóa, hồ sơ chưa ghi nhận người giữ quyền đã chủ động giữ việc này cho mình vì lý do gì và tự thực hiện toàn bộ thao tác. Trạng thái cuối chưa chứng minh cách thực hiện. Cần người thực hiện xác nhận việc, lý do và phạm vi hỗ trợ trước khi cân nhắc `Tool: none`.

[Mẫu giảng viên](https://github.com/2609-AWAD-23-3/leetkob/blob/6a59a5b/docs/reference/templates/AI-LOG.md#L27-L57) · [Dòng rubric trong template](https://github.com/2609-AWAD-23-3/leetkob/blob/6a59a5b/docs/reference/PA06/PA6-SELF_ASSESSMENT_REPORT-template-cq2023-3.md#L91-L108)

## Tái hiện trên code lịch sử

Ngày 28/12/2026, Windows, Node 24.22.1, `MODEL_OFF=1`. Mỗi cặp dùng nguyên byte file `tests/unit/hard-rules-ban-list.test.mjs` lấy từ commit sửa, cả trước và sau sửa. Các bản trích TAP ghi SHA nguồn, SHA-256 file test, lệnh, tên ca lỗi và số lượng. Đã lược bỏ đường dẫn máy, stack, thời gian và từng dòng test đạt. Các lượt lỗi dưới đây là kết quả mong đợi khi tái hiện trên code lịch sử.

| Phạm vi | Code trước | Code sau và nguồn file test | Trước (exit 1) | Sau (exit 0) |
| --- | --- | --- | ---: | ---: |
| W1 · tham chiếu | `af456b0` | `76392f6` | 6/8 | 8/8 |
| W1 · lambda | `76392f6` | `b2a4cae` | 8/12 | 12/12 |
| W2 · AND theo bit | `765766e` | `ef62505` | 12/13 | 13/13 |
| Vòng ba · rvalue | `ef62505` | `60ce0e4` | 14/16 | 16/16 |
| W4 · P3 | `9e0aa69` | `b09ff9b` | 18/20 | 20/20 |

1. Dùng checkout có đầy đủ lịch sử Git và dependency theo lockfile. Với mỗi SHA nguồn, tạo thư mục tạm riêng dưới repo để dùng chung `node_modules`. Giải nén `git archive --format=zip <SHA> src/ tsconfig.json package.json` vào đó.
2. Trong thư mục tạm, đặt file test từ `git show <SHA-sửa>:tests/unit/hard-rules-ban-list.test.mjs` vào đúng đường dẫn tương đối. Ghi byte nguyên bản và so SHA-256 với dòng TEST trong [replay.txt](replay.txt). Không ghi lên checkout gốc.
3. Dùng TypeScript của repo để build trong thư mục tạm bằng `tsc -p tsconfig.json`, sau đó chạy lệnh dưới đây. Cả 18 lượt biên dịch đều exit 0. Các test chỉ gọi hard rule, không dùng model, dữ liệu eval hay môi trường chấm.

```sh
node --test --test-reporter=tap --test-name-pattern="ADL shadow:" tests/unit/hard-rules-ban-list.test.mjs
```

Riêng [causality.txt](causality.txt) dùng cùng file test từ `ef62505` và thu hẹp mẫu tên thành `ADL shadow: bitwise AND in a return expression`. Bảng ghi mã thoát của cùng một test trên tám SHA.

| SHA | af456b0 | 76392f6 | b2a4cae | 765766e | ef62505 | 60ce0e4 | d93281d | 6a59a5b |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Exit | 0 | 1 | 1 | 1 | 0 | 0 | 0 | 0 |
