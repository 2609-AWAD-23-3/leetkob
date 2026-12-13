# Thiết kế giao diện LeeTKOB — PA05-T13

Giao diện dùng bố cục **C**, sidebar nổi thu gọn được và dấu hiệu tròn gradient hổ phách–mòng két. Vỹ duyệt bảng màu **B · Stone v2** với nền đá xám ấm cho sáng và tối. Xanh lá dùng cho AC, pass và accepted. Quyết định TA đã chọn dùng nền đặc và icon. Chuyển động nền dành cho đăng nhập và vùng trống. Bảng và mã dùng phản hồi ngắn. Thiết lập giảm chuyển động tắt các hiệu ứng.

Mực là bản T13.2 đầu với header ngang và bị loại sau khi Vỹ chạy thử. Prototype vòng 2 dựng A · Lam (inset, lấy nhịp từ Linear/Raycast), B · Graphite (đơn sắc gợi Vercel/Resend), C · Ấm (sidebar nổi, quầng màu từ moodboard Arc/Clerk). Mẫu bảng gọn và badge có tint tham khảo Supabase. Vòng 3 chọn C, hạ độ bão hoà của nền sáng, tăng phân tầng, tách xanh AC khỏi mòng két và chuyển mặc định sang IBM Plex Mono.

Qua ba vòng, prototype sửa ô tìm kiếm xuống dòng, cột ràng buộc bị cắt, animation đứng giữa hai trạng thái khi chụp, palette thiếu wrapper Cmdk, và vi phạm CSP từ font nội tuyến và stylesheet sinh lúc chạy. Ảnh có kích thước chuẩn 1366×768. Kiểm trực tiếp trình duyệt để thấy chuyển động thực tế.

## Redesign 12/2026: chỉn chu, dễ đọc lâu, không màu mè

Câu định hướng: “Tiếng Việt, dễ đọc lâu, trông chỉn chu, không màu mè”. Đây là sản phẩm sinh viên mở mỗi ngày, nên lab đang mở và hạn nộp phải thấy ngay. Tám batch của PR #146 sửa các số đo (tương phản, phân tầng ΔL), nhưng chưa ai chịu trách nhiệm về tổng thể.

**Trước khi sửa** (ảnh `redesign-before-*` trong `docs/evidence/PA05/T13/screens`, repo giữ 7 cặp tiêu biểu):

- Nội dung trải hết bề ngang. Ở 2560 px, tên lab và hạn nộp cách nhau hơn 1700 px.
- Bảng dùng chữ 13 px và đề bài dùng 15 px, nhỏ so với một app đọc hằng ngày.
- “Đang mở” và “Đã đóng” là các hàng đậm trong bảng, nên đọc như dữ liệu chứ không như tiêu đề.
- Mọi bề mặt đều nâu xám. Nhãn trạng thái chỉ là viền mảnh, còn “Đang mở” trùng màu mòng két với nút chính.
- Không có gì cho mắt bám vào. Lab còn 2 giờ chỉ khác lab còn 8 ngày ở một nhãn hổ phách nhỏ.
- Mốc giờ mono dài nổi hơn tên lab, còn dòng “còn 2 giờ” lại là chữ phụ nhỏ.
- Trang lab có ba panel cùng cỡ tiêu đề. Khi đã công bố, điểm và khiếu nại bị ép trong cột 400 px.

**Hướng mới:**

- **Bố cục:** cột nội dung bám cạnh sidebar, rộng tối đa 1160 px. Từ 1800 px, mọi trang dùng một bề rộng 1600 px và trang Lớp học chia hai cột: đang mở ở trái, đã đóng cùng lớp ở phải. Breadcrumb và chân trang dùng cùng cột. Cột bài nộp ở trang lab dính khi cuộn. Đề bài tối đa 75ch.
- **Chữ:** thân 15 px (`--text-sm`), đề bài 17 px, tiêu đề trang 30 px, tiêu đề nhóm 22 px. Plus Jakarta Sans vẫn là font chính. Mã, định danh và mốc giờ chuyển sang JetBrains Mono (OFL-1.1, Fontsource, có subset tiếng Việt cho “ượ ữ ặ ỡ”, giấy phép ở `web/public/licenses/jetbrains-mono-OFL.txt`).
  - Lý do đổi font mono: `CSS.getPlatformFontsForNode` cho thấy Chrome đã vẽ đúng IBM Plex Mono. Nét chân slab của Plex ở cỡ 12–13 px cạnh sans hình học vẫn bị hai reviewer đọc thành Courier.
  - Aa → mono vẫn dùng IBM Plex Mono cho người thích kiểu đó.
  - Số dòng và mã trong CodeView cùng một cỡ nên thẳng baseline.
- **Trang Lớp học:**
  - Thẻ “Hạn gần nhất” là tín hiệu hạn duy nhất, đứng đầu nhóm Đang mở thay cho dòng của chính lab đó. Thẻ ghi lớp và số lab khác đóng trong 24 giờ. Các ô đếm riêng bị bỏ vì lặp tiêu đề nhóm và sidebar.
  - Mỗi pha là một khối gồm tiêu đề, số lượng, một dòng giải thích và danh sách.
  - Dòng lab có tên đậm, hạn tương đối (hổ phách khi dưới 24 giờ) và mốc giờ nhỏ. Lab đã đóng nhạt hơn, thấp hơn và chỉ còn một dòng thời gian.
  - Trang đầu gom lab của mọi lớp theo pha, rồi đến thẻ “Lớp của bạn”.
- **Trạng thái:** nhãn nền màu đặc nhạt kèm icon và chữ. Đang mở là nhãn xanh lá nhạt có icon vòng tròn. Vòng 5 thử nhãn trung tính, nhưng vòng 6 chấm 3 giây thấp hơn vì trạng thái học sinh cần nhận ra nhất lại ít màu nhất. Màu không trùng lam của “judging” và mòng két của hành động. Hổ phách là sắp hết hạn, xám nền đặc là đã đóng, hồng tím là nháp (chỉ TA thấy). Mòng két chỉ dùng cho hành động và liên kết. Verdict giữ màu ngữ nghĩa. Chữ thành công, cảnh báo và lỗi ở theme tối sáng hơn.
- **Một quy ước đếm:** “đang mở” luôn gồm cả lab sắp hết hạn, áp dụng ở sidebar, ô tóm tắt và thẻ lớp.
- **Trang lab:**
  - Dải thông tin gồm trạng thái, hạn nộp, CPU và bộ nhớ.
  - Banner hổ phách khi còn dưới 24 giờ.
  - Sau khi công bố, điểm lên đầu cột chính với số 48 px. Trước khi công bố, thẻ Điểm nằm dưới Ràng buộc ở cột chính để hai cột cân nhau.
  - Lab mở mà chưa có bài nộp có nút “Nộp bài đầu tiên” ngay trong trạng thái rỗng.
  - Lỗi dùng một mẫu (`ErrorPanel` + `ProblemAlert`):
    - tiêu đề trang ở ngoài;
    - một khối 640 px gồm icon, câu lỗi kèm slug, gợi ý và hàng nút ngay trong khối;
    - breadcrumb của lab lỗi hiện “Lớp học › Lab”.
  - Rỗng dùng `EmptyState` không còn nền hạt.
  - Đang tải lab hiện khung xương theo hình trang sau 180 ms.
  - Trang lab không còn banner sắp hết hạn: nhãn hổ phách và giờ còn lại cũng màu hổ phách ở ô Hạn nộp đã đủ. Tín hiệu mạnh duy nhất là thẻ “Hạn gần nhất” ở trang Lớp học.
  - Nút không khả dụng dùng viền gạch, nền trong suốt và icon khoá, giống nhau ở hai theme. Nút “Nộp bài” ở đầu trang luôn đặc khi lab mở. Nút trong trạng thái rỗng là “Nộp bài đầu tiên” dạng viền.
  - Từ 1800 px, cột bài nộp rộng 34rem. Nút đầu trang thẳng mép phải của lưới.
  - Hộp nộp bài ghi tên lab và hạn. Hộp khiếu nại ghi mã và số điểm trừ.
  - Hàng bài nộp dùng một bố cục cố định.
- **Màu nền:** nền trung tính ít nâu hơn, card gần trắng, sidebar tối hơn nền. Tối dùng cùng thang và không phải bản đảo màu sau cùng. `contrast-check.mjs` kiểm thêm chữ của bốn nhãn pha và chấm sidebar theo màu pha mới.

| Nguồn | Nguyên tắc lấy | Chỗ áp dụng trong LeeTKOB |
| --- | --- | --- |
| [Practical Typography](https://practicaltypography.com/summary-of-key-rules.html) (Butterick) | Chữ web 15–25 px, dòng 45–90 ký tự, giãn dòng 120–145% | Thân 15 px, đề bài 17 px ở 75ch |
| [Refactoring UI](https://www.refactoringui.com/previews/labels-are-a-last-resort) (Wathan & Schoger) | Nhãn nhỏ và nhạt hơn giá trị, giảm nhấn bằng màu và cỡ thay vì thêm chữ | Dải thông tin lab, ô tóm tắt, dòng lab |
| [NN/g, visual design principles](https://www.nngroup.com/articles/principles-visual-design/) | Tỷ lệ, phân cấp, tương phản và Gestalt: nhóm là một khối có tiêu đề | Khối nhóm thay hàng nhóm trong bảng, cột nội dung hẹp |
| [GOV.UK Tag và Task list](https://design-system.service.gov.uk/components/tag/) | Tag chỉ dùng cho trạng thái, chữ ngắn | Nhãn pha và verdict, không dùng tag cho dữ liệu khác |
| [IBM Carbon, status indicators](https://www.carbondesignsystem.com/patterns/status-indicator-pattern) · WCAG 1.4.1 | Trạng thái có icon, hình, màu và chữ, không chỉ màu | Mỗi nhãn pha có icon riêng (chấm, đồng hồ cát, khoá, bút) |
| [Atlassian Lozenge](https://atlassian.design/components/lozenge/lozenge) · [Primer Label](https://primer.style/components/label) | Trạng thái dạng nền đặc dễ nhận hơn viền mảnh, mỗi biến thể theo ý nghĩa | Badge chuyển từ viền sang nền nhạt có chữ cùng họ màu |
| [Shopify Polaris Badge](https://polaris.shopify.com/components/badge) | Chọn tone theo ý nghĩa, đặt badge sát vật thể | Hổ phách chỉ cho hạn dưới 24 giờ, nhãn ngay cạnh tên lab |
| [Material 3 tone-based surfaces](https://material.io/blog/tone-based-surface-color-m3) | Bề mặt theo vai trò, tối là thang riêng | Thang nền, sidebar, card và lớp nổi riêng cho tối |
| [Canvas To Do](https://community.canvaslms.com/docs/DOC-8345) · GitHub Classroom | Sinh viên cần danh sách việc sắp đến hạn của mọi khoá | Trang đầu gom lab đang mở của mọi lớp, xếp theo hạn |
| Linear (danh sách theo nhóm) | Nhóm có tiêu đề và số đếm, dòng gọn | Tiêu đề nhóm kèm số lượng |

Không chép asset, logo hay chữ của các nguồn trên.

**Giữ sau review.** Một số góp ý của reviewer trái với quy tắc đã chốt nên không làm theo:

- Mã trạng thái kèm nghĩa tiếng Việt, GMT+7 cạnh mốc giờ, slug lỗi và dòng phiên bản (mục 2a).
- Lỗi vào lớp vẫn báo bằng toast, vì đó là hành vi của luồng T04.
- Nền hạt và viền chuyển màu ở đăng nhập (Vỹ đã duyệt). Nền hạt trong vùng trống của app bị bỏ theo yêu cầu của lead vòng 5.
- Khoản trừ đã gỡ hiện số trừ gạch ngang, màu nhạt, kèm chip “đã gỡ”. Số dùng font chữ với số cùng độ rộng, không dùng font mono, để dấu trừ không thành gạch dài.
- Nút Nộp bài mờ kèm lý do trên lab đã đóng. Danh sách bài nộp vẫn phân trang theo API.

### Vòng 9: góp ý của Vỹ sau khi bấm thử

- **Thẻ điểm:**
  - Mã ràng buộc `C1`, `C2` thành nhãn khung đậm (`.constraint-code`) đứng trước tiêu đề ràng buộc, dùng cả ở thẻ Ràng buộc.
  - Điểm gốc và khoản trừ cỡ 18 px. Khoản trừ màu lỗi. Khoản đã gỡ gạch cả “−3” bằng vạch mảnh, chip “đã gỡ” đứng trước để số thẳng cột.
  - Thẻ Ràng buộc của sinh viên ghi mức trừ tối đa bằng chip trung tính có viền; màu đỏ chỉ dùng cho khoản đã trừ thật.
  - `DeductionBadge` dùng chung với màn TA (khiếu nại, tab đề) đổi nền xám thành nền lỗi nhạt, chữ vẫn màu điểm trừ. Chỉ đổi màu, không đổi bố cục TA.
  - Khiếu nại thụt lề với vạch trái, ghi “Khiếu nại của bạn” và “Phản hồi của …”; phản hồi nằm trong ô nền nhạt.
  - “Lịch sử điểm” là tiêu đề mục 17 px, dạng dòng thời gian có chấm. Mỗi mục ghi “Điểm” với điểm cũ nhạt → điểm mới đậm, người và giờ ở dòng riêng.
  - Liên kết bằng chứng đổi thành “Xem trong bài nộp”.
  - `ScoreReceipt` dùng chung với màn TA chấm điểm, nên màn TA thấy cùng nhãn mã và cỡ số. Cấu trúc dữ liệu và hành vi không đổi.
- **Trang lỗi toàn trang** (404, 403, lỗi tải lab, lỗi mạng, lỗi phiên) dùng `ErrorScreen`:
  - căn giữa hai chiều;
  - nền trung tính;
  - minh hoạ SVG tự vẽ: chữ số đầu và cuối của mã lỗi tô bằng màu viền (1,6–1,9:1 ở mọi theme), logo LeeTKOB “buồn” thay chữ số 0 ở giữa (giữ hai ngoặc nhọn, dấu tích thành miệng trễ). Mã không có 0 ở giữa chỉ hiện logo, kèm dòng “Lỗi …”;
  - điểm nhấn duy nhất là miệng màu mòng két;
  - một câu giải thích kèm slug của server, cùng định dạng “câu (slug)” với `ProblemAlert`;
  - nút chính (Thử lại có icon, hoặc Về Lớp học) và nút phụ (Về Lớp học hoặc Quay lại).
  - Lỗi trong khối nhỏ (danh sách lab của một lớp, bảng của TA) vẫn dùng `ProblemAlert`.
- **Bảng Giao diện** thay ba nút rời ở chân sidebar:
  - **Chủ đề:** danh sách Sáng, Tối, Giấy (kem ấm), Đêm xanh (navy), Tương phản cao, mỗi dòng có ô xem trước. Tương phản cao có chữ phụ gần đen, chip viền đặc, mục sidebar đang chọn viền 2 px và focus 3 px.
  - Mục đang chọn chỉ có viền màu nhấn, không tô nền, để hợp mọi theme.
  - Đầu bảng có nút Đặt lại và nút đóng.
  - **Phông chữ:** kèm mẫu “Aa ượ ữ ặ”.
  - **Cỡ chữ:** thêm Nhỏ, giữ Rất lớn đã có.
  - **Khoảng cách chữ.**
  - **Nền động:** lưu ở `leetkob.motion`. Khi hệ điều hành bật giảm chuyển động, công tắc khoá và ghi lý do. Từ vòng 10 có tác dụng ở mọi trang.
- **Theme tối làm lại:**
  - nền từ `#151311` lên `#211d1a`;
  - tầng nền < sidebar < card < ô nhập cách nhau tối thiểu ΔL 0,03;
  - chữ phụ `#cecac5`;
  - viền badge trạng thái sáng thêm một bậc cho đủ 3:1 trên card mới.
- **Kiểm tương phản:** `contrast-check.mjs` đọc mọi khối `[data-theme='…']` và kiểm cả năm theme.

### Vòng 10: Giấy mặc định và nền động toàn app

Theo góp ý của Vỹ sau khi bấm thử vòng 9.

- **Giấy là theme mặc định.**
  - Lần đầu mở app, máy sáng dùng Giấy; máy đặt `prefers-color-scheme: dark` dùng Tối. Giữ nhánh tối vì người đã chọn chế độ tối ở hệ điều hành thường dùng app ban đêm, và một trang kem sáng sẽ chói.
  - `public/appearance.js` và `getTheme()` dùng cùng quy tắc. Ctrl K đổi giữa Giấy và Tối.
- **Bản sắc Giấy:**
  - nền kem `#f6e7cf`, card `#fffaee`, sidebar giấy kraft `#e9d4b5`;
  - mực nâu đen `#28190f`, chữ phụ nâu `#5c4532`;
  - viền ấm `#e2ceb1` / `#b7a182`, card có mép dưới như giấy bìa;
  - nền chip info, danger, success ấm hơn;
  - tiêu đề trang (h1) dùng Fraunces khi chọn phông Sans;
  - vòng focus `#2f6d66`.
  - Vẫn đạt `contrast-check.mjs`.
- **Nền động ở mọi trang:**
  - `AppBackground` đặt lớp hạt `fixed` ở z âm sau app shell, dùng lại hiệu ứng hạt của trang đăng nhập;
  - màu, độ mờ, mật độ, cỡ và bộ lọc lấy từ token `--particle*` theo theme;
  - Giấy: ít hạt, to và mềm, mờ 1,5 px, độ mờ 45%;
  - Tối: hạt sáng một bậc, độ mờ 75%;
  - Đêm xanh: hạt như sao, độ mờ 60%;
  - trang lab bằng 60% độ mờ của theme;
  - ẩn khi in, dừng khi tab ẩn;
  - tắt (công tắc hoặc `prefers-reduced-motion`) thì không render canvas và không có vòng lặp.
  - Đo bằng Chrome headless ở 2560×1440 với Giấy có blur: khung chậm nhất 15 ms ở trang chủ và 10 ms ở trang lab, dưới ngưỡng 20 ms của 50 fps. Khi tắt không có canvas.
- **Vòng 14:** reviewer vẫn chấm nền hạt Hoàn thiện 2 và Cá tính 2. Vỹ thấy hạt gần như không nhìn thấy nên chọn mảng màu trôi (vòng 11).

### Vòng 11: nền động đổi sang mảng màu trôi

- **Thay đổi:** lớp hạt toàn app của vòng 10 được thay bằng ba mảng màu lớn, mềm, trôi chậm (kiểu cực quang) sau app shell. Card và sidebar vẫn nền đặc; header trong suốt nên mảng màu hiện qua.
- **Cách làm:**
  - chỉ CSS: gradient tỏa `radial-gradient(closest-side, …)` thay cho `filter: blur`;
  - chỉ animate `transform`, kèm `will-change: transform`;
  - mỗi mảng chạy `alternate` 18–24 giây, một vòng đầy đủ 36–48 giây, nên lặp không giật. Quãng đi 45–50vw, khoảng 120–240 px sau 6 giây ở 1366, đủ để thấy.
- **Màu:**
  - token mới `--aurora-1..3` và `--aurora-opacity`, chỉ trỏ tới màu đã có;
  - không mã màu cũ nào của năm theme bị đổi;
  - Giấy: hổ phách, vàng nhạt, đỏ gạch, 32%; bỏ mòng két vì pha với kem thành xám rêu;
  - Sáng: 18%;
  - Tối: 40%, mảng hổ phách bằng 65% (`--aurora-1-strength`) để không ngả nâu bùn sau tiêu đề;
  - Đêm xanh: xanh dương, mòng két, tím, 40%;
  - trang lab bằng 65% độ đậm, mảng 1 dịu thêm vì nằm sau tiêu đề và dải thông tin không có card.
- **Tương phản cao:** tắt hẳn (`display: none`), vì mảng màu làm giảm tương phản giữa nền và chữ phụ ở khe trang.
- **Tắt và in:** công tắc tắt hoặc `prefers-reduced-motion` thì không render lớp nền; ẩn khi in. Biến `--particle*` đã xoá.
- **Trang đăng nhập:** giữ nền hạt và viền đã được duyệt.
- **Hiệu năng:** đo Chrome headless ở 2560×1440, khung chậm nhất 6–10 ms.

[Ảnh trước và sau](../../evidence/PA05/T13/screens/README.md#redesign-122026) · Review: [vòng 1](../../evidence/PA05/T13/redesign-review-round-1.md), [vòng 2](../../evidence/PA05/T13/redesign-review-round-2.md), [vòng 3](../../evidence/PA05/T13/redesign-review-round-3.md), [vòng 4](../../evidence/PA05/T13/redesign-review-round-4.md), [vòng 5](../../evidence/PA05/T13/redesign-review-round-5.md), [vòng 6](../../evidence/PA05/T13/redesign-review-round-6.md), [vòng 7](../../evidence/PA05/T13/redesign-review-round-7.md), [vòng 8](../../evidence/PA05/T13/redesign-review-round-8.md), [vòng 9](../../evidence/PA05/T13/redesign-review-round-9.md), [vòng 10](../../evidence/PA05/T13/redesign-review-round-10.md), [vòng 11](../../evidence/PA05/T13/redesign-review-round-11.md), [vòng 12](../../evidence/PA05/T13/redesign-review-round-12.md), [vòng 13](../../evidence/PA05/T13/redesign-review-round-13.md), [vòng 14](../../evidence/PA05/T13/redesign-review-round-14.md), [vòng 15](../../evidence/PA05/T13/redesign-review-round-15.md), [vòng 16](../../evidence/PA05/T13/redesign-review-round-16.md)

### Vòng 12 — trạng thái cá nhân và TA phụ trách

Theo API #148 cho đề xuất #69, sidebar, trang Lớp học và trang lớp sinh viên dùng `GET /classes/{classId}/labs` đã có trong catalog. Lab đang mở hiện “Chưa nộp”, trạng thái hàng chấm hoặc verdict bài gần nhất. Thẻ Hạn gần nhất ghi rõ đã nộp hay chưa. Danh sách lab đã đóng hiện “Chưa công bố” hoặc điểm trên thang 10, kể cả 0. Sidebar giữ trạng thái bài nộp cho đến khi có điểm. Chấm khiếu nại ở sidebar có số lượng trong tooltip. Danh sách chính ghi số khiếu nại đang chờ ngay cạnh điểm.

Tên TA lấy từ `tas` trong danh sách lớp, giữ thứ tự API và nối bằng dấu phẩy. Sidebar rút gọn dòng tên bằng dấu ba chấm khi thiếu chỗ, tooltip giữ đủ tên. Khi trang lab nhận SSE về bài nộp, công bố hoặc điểm, hay gửi khiếu nại thành công, catalog tải lại danh sách của lớp đó. Các thay đổi gần nhau dùng chung một lượt tải. Màn TA và admin giữ cách hiển thị hiện có.

## Quyết định đã chốt

1. Tầng UI dùng React, Tailwind v4 và primitive shadcn/Radix theo ADR 0003 đang review.
2. **Nút Khiếu nại trước Publish (A1).** Giữ nút ở luồng T04 để người chấm thực hiện A1. Hộp thoại chỉ liệt kê ràng buộc của lab (FAQ-08). API trả `409 appeal-before-publish`.
3. **Bài được tính.** Dùng `counted.submissionId` từ server. Nhãn là “Đang được tính” khi `counted.final` còn false và “Được tính” khi điểm đã công bố.
4. Màu nhấn mòng két thống nhất theo Stone v2. Sidebar và breadcrumb phân biệt lớp theo tên từ API, dùng mã lớp khi chưa có tên.
5. Plus Jakarta Sans mặc định sau audit F04, với thân 400, nhãn 500, tiêu đề 600 và khoảng cách chữ tiêu đề −0,015 em. Aa xoay Plus Jakarta Sans → Source Serif 4 (tiêu đề Fraunces) → IBM Plex Mono và lưu lựa chọn. Mã, định danh, mốc giờ và số dùng `tabular-nums` luôn dùng JetBrains Mono (từ redesign 12/2026, trước đó là IBM Plex Mono). Font tự host qua Fontsource với OFL-1.1, gồm subset tiếng Việt.
6. Radix Toast với CSS tĩnh đáp ứng CSP `default-src 'self'`. Probe bản Mực ghi nhận Sonner chèn stylesheet lúc nạp.
7. TA cập nhật sau thao tác hoặc khi quay lại tab. Stream của contract dành cho sinh viên.

## Contract còn thiếu hoặc mâu thuẫn

Đối chiếu với `docs/contract/*.md` trên `develop` (`745610d`) và contract PA05 trên nhánh `docs/pa05-t01-contracts`. Chỗ nào màn hình cần mà contract không có thì tài liệu thiết kế ghi `[CHƯA CÓ TRONG CONTRACT]`.

| #   | Thiếu hoặc mâu thuẫn                                                                              | Màn hình bị ảnh hưởng                   | Cách thiết kế xử lý tạm                                                                   |
| --- | ------------------------------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1   | `SubmissionSummary` không có cờ bài được tính                                                     | Trang lab, bài nộp (FAQ-02)             | Suy ra ở client, xem quyết định 3                                                         |
| 2   | Tên field kết quả từng test trong `JudgeResult` chưa ghi rõ                                       | Chi tiết bài nộp                        | Thiết kế chỉ dùng mã test và verdict (không hiện input, output); T13.2 đối chiếu với code |
| 3   | `ReviewItem`, `Appeal`, danh sách bài nộp chỉ có `studentId`; `Appeal` không có chữ của ràng buộc | Review queue, khiếu nại, bài nộp của TA | Ghép `displayName` từ `GET /labs/{labId}/marks`, chữ ràng buộc từ lab                     |
| 4   | Danh sách lab không có số mục chờ review hay khiếu nại chờ                                        | Lớp học của TA                          | Chỉ hiện số đếm trong trang lab                                                           |
| 5   | Đã bổ sung `publishedAt` và `mine` trong #148                                                 | Lớp học của sinh viên                   | Dùng trạng thái và điểm từ danh sách lab theo thiết kế vòng 12                            |
| 6   | Không có endpoint liệt kê TA của một lớp (chỉ `taCount`)                                          | Admin: gỡ TA                            | Thiết kế ghi `[CHƯA CÓ TRONG CONTRACT]`                                                   |
| 7   | Ý "thêm sinh viên" trong Ctrl K của TA mâu thuẫn với contract chỉ cho vào lớp bằng mã mời         | Ctrl K                                  | Không có lệnh này; có "Sao chép mã mời"                                                   |
| 8   | Nộp bài sau hạn và trùng `Idempotency-Key` cùng trả `409 conflict`                                | Nộp bài                                 | Chọn câu theo ngữ cảnh (đã qua hạn hay chưa)                                              |
| 9   | `ReviewItem` không có `submittedAt`                                                               | Chi tiết mục review                     | Hiện submission ID, không hiện giờ nộp                                                    |
| 10  | `GET /auth/me` không có tên lớp trong memberships                                                 | Sidebar, Ctrl K                         | Lấy tên từ `GET /classes`                                                                 |
| 11  | Publish trả `403` cho TA lớp khác, review queue trả `404` (đã biết, chấp nhận 23/11)              | Trang lỗi                               | Cả hai hiện trang lỗi, không lộ dữ liệu                                                   |

## Nguồn và kiểm lại

- shadcn/ui (MIT), Radix UI (MIT), cmdk (MIT) cho primitive, palette và overlay. Lucide dùng ISC. Particles và Shine Border từ Magic UI (MIT), Motion (MIT) cho chuyển cảnh vào trang đăng nhập.
- Fontsource cung cấp IBM Plex Mono, Plus Jakarta Sans, Source Serif 4 và Fraunces. Giấy phép OFL-1.1 nằm trong `web/public/licenses/`.
- [Token Stone v2](../../../web/src/theme/tokens.css) là nguồn màu của web. `node docs/design/pa05-t13/contrast-check.mjs` kiểm cả hai theme và chạy trong job `quality-gate`. Ngưỡng chữ là 4.5:1, viền ô nhập, vòng focus và viền badge màu kề card là 3:1. Viền bậc 7 của card và badge trung tính dùng ngưỡng trang trí 1.6:1.
- [Component](components.md) · [UX copy](ux-copy.md) · [34 ảnh tham chiếu](screens/README.md) · [Ảnh web chạy với fixture](../../evidence/PA05/T13/screens/README.md)
