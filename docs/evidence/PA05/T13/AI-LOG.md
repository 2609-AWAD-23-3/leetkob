# AI log — PA05-T13

## 2026-12-03 — T13.1: thiết kế và prototype UI/UX trước khi viết React

Tool: Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), chạy như worker do Orca giao (lead là một phiên Claude khác, Vỹ duyệt UI/UX).
Asked for: Làm PA05-T13.1 theo Issue [#112](https://github.com/2609-AWAD-23-3/leetkob/issues/112): thiết kế giao diện ba vai trò trên canvas, không viết React; mức 1 (token, component, khung trang, đăng nhập, 403, 404, trang lab mẫu của sinh viên), mức 2 (nộp bài real-time, verdict từng test, điểm và khiếu nại; review queue, Publish, khiếu nại của TA), mức 3 (vào lớp, tạo lab, bảng điểm và chỉnh điểm, admin); viết `tokens.css` dạng shadcn, `components.md`, `ux-copy.md`, README có bảng WCAG. Không commit, không push, không sửa `src/`, `tests/`, contract hay plan.
Kept:

- Mỗi trang đúng một nút chính ở góc phải page header; lỗi là ProblemAlert một câu tiếng Việt + slug, đứng yên trên trang, không chỉ là toast (góp ý của lead trên hướng A, giữ qua mọi vòng).
- Dữ liệu mẫu chỉ dùng field có trong contract; chỗ màn hình cần mà contract không có thì ghi `[CHƯA CÓ TRONG CONTRACT]` trên artboard và liệt kê 11 mục trong README.
- Trước Publish trang sinh viên không có khoản trừ, `unsure` hay mẫu 10% (FAQ-08); nút Publish không bị khoá ở client, server trả `409 pending-reviews` (AGENTS: API phải từ chối).
- Bảng WCAG tính bằng script (`contrast-check.mjs`) thay vì ước lượng: 3 màu lớp × sáng, tối, `fail=0`.
  Changed:
- Thêm `docs/design/pa05-t13/` (`README.md`, `tokens.css`, `components.css`, `components.md`, `ux-copy.md`, `contrast-check.mjs`) và file log này. Không đụng file nào khác của repo.
- Canvas claude.ai có 53 artboard ở 5 page (Sinh viên, TA, Admin, Chung, Nền tảng) + page Lưu trữ cho các hướng cũ; bản cuối `1796290098-aa84`.
- Đổi hướng ba lần theo lead và Vỹ: hướng A (tối giản) → shadcn + phong cách ghi chú kỹ thuật, 3 biến thể → V2 "Cân bằng" + đề bài serif → bảng màu "Mực" (bỏ tím theo Vỹ).
  Rejected:
- Hướng A và B bị lead bỏ vì "quá an toàn, nhạt, không có cá tính"; V1, V3, bảng màu Cobalt, Thép, bảng màu có tím bị bỏ (lý do trong README).
- Bản đầu của token trượt contrast ở nhiều chỗ: `WA` và `violation` chỉ khác độ sáng 1.21:1; chữ màu lam-lục và cam trên `primary-soft` dưới 4.5:1; `pass`, `violation`, `unsure` ở theme tối quá gần nhau. Đã làm `violation` sẫm hơn (#7a1640, tối #a3416d), giảm `primary-soft` còn 10% và thêm `--primary-text`, sửa `--muted-foreground` và `--input`, rồi chạy lại script tới khi `fail=0`.
- Script contrast bản đầu tính sai giá trị suy ra vì biến CSS kế thừa đã được tính ở `:root`; phải khai lại `--ring`, `--primary-soft`, ... trong khối `:root, .dark, [data-accent]` và sửa script đọc khối đó (có một lần sửa bằng `sed` làm script lỗi `light is not defined`).
- Một số artboard bản đầu có `<button>` sao chép nằm trong `<a>` của cả hàng; tách lại thành hàng `<li>` với link ở ô giờ, và thêm kiểm tra HTML tự động (lồng `a`/`button`, thẻ chưa đóng) trước khi đăng.
- Khi chụp thử bằng Chrome headless, dấu chồng tiếng Việt vỡ ("tiê ́ng"). Nguyên nhân: đường dẫn font của bản xem thử sai nên trình duyệt rơi về Georgia, và Georgia trên Windows vẽ lệch dấu. Sửa đường dẫn, bỏ Georgia khỏi chuỗi font dự phòng của `--font-serif` và `--font-display`.
- JetBrains Mono gộp `->` thành mũi tên và `==` thành ký hiệu trong CodeView, sai với mã sinh viên gõ; tắt ligature cho mọi chữ mono.
- Dữ liệu mẫu tự mâu thuẫn: hộp chỉnh điểm ghi điểm hiện tại 7 trong khi bảng điểm phía sau ghi 3; Ctrl K có phím tắt "Ctrl Shift L" không có trong yêu cầu; Ctrl K của TA hiện kết quả không khớp chữ đã gõ. Đã sửa cả ba.
- README bản đầu ghi lý do bỏ hướng B và các bảng màu theo trí nhớ và bị sai (mô tả B là "serif toàn trang"); đối chiếu lại với các tin đã gửi lead trong phiên rồi sửa.
- Phát hiện muộn: ADR 0003 trên nhánh `docs/pa05-t01-contracts` ghi "Không thêm thư viện UI lớn; CSS thường", mâu thuẫn với stack shadcn + Tailwind lead chỉ định. Ghi thành quyết định chờ Vỹ, không tự sửa ADR.
  By hand: Lead chọn hướng, tạm dừng mức 1 giữa chừng (worker dừng ngay, không đăng thêm), duyệt màu lớp, cài skill `ui-ux-pro-max`. Vỹ chọn V2, đề bài serif và yêu cầu bỏ tím. Assistant viết token, CSS, script sinh artboard, script contrast, chụp bản xem thử để soát, và viết tài liệu. Font tải từ `github.com/google/fonts`, chỉ để trong scratchpad, chưa vào repo.
  Checks: `node docs/design/pa05-t13/contrast-check.mjs docs/design/pa05-t13/tokens.css` exit 0, `fail=0` (Node v24.14.0, thấp hơn mức tối thiểu 24.22.1 của backend; script không dùng tính năng mới). `git diff --no-index --check` trên 7 file mới: không lỗi khoảng trắng, tất cả xuống dòng LF. `npm run format-check` exit 1 trong worktree này, nhưng cả 17 file bị báo đều nằm ở `.claude/skills/ui-ux-pro-max/` (skill lead cài, bị loại bằng `.git/info/exclude`, không commit); không file mới nào của T13 bị báo vì `.prettierignore` loại `docs/`. Lint chỉ quét `src`, `tests`, `scripts`. Không chạy build hay test vì T13.1 không đổi code.

## 2026-12-03 — T13.2: dựng nền web và trang lab mẫu

Tool: OpenAI Codex CLI 0.172.0, model gpt-6.2-sol, reasoning effort medium.
Asked for: Dựng nền `web/` theo thiết kế T13.1 cho Issue #112, thêm trang lab mẫu, luồng phiên và role, palette, trạng thái lỗi, test, CI và evidence trình duyệt trên nhánh `feat/pa05-t13-base-ui`. Để diff local cho lead review.
Kept:

- Dùng đúng giá trị token T13.1 và chữ lỗi theo slug. Nhãn meta tiếng Việt dùng sans theo điều chỉnh của lead.
- Giữ API ở gốc, Bearer, DTO và quyền phía server. Tên lớp dùng `GET /classes` khi sẵn có, fallback mã lớp từ memberships theo mục 10 của thiết kế.
- Để bài nộp, điểm và luồng TA/admin ở khung giữ chỗ theo task. Palette có điểm đăng ký mục cho T04/T05.
  Changed:
- Thêm package React 19 + Vite + TypeScript strict, Tailwind, component local theo shadcn/Radix, cmdk, font tự host kèm OFL và route dev `/app/_ui`.
- Thêm kiểm tra web vào job `quality-gate`, fixture API loopback và bản preview riêng để kiểm CSP của các component.
- Chụp và đối chiếu các trang ở 1366×768. Ghi các khác biệt về dữ liệu giữ chỗ, palette TA và gallery trong [báo cáo ảnh](screens/README.md).
  Rejected:
- Probe Sonner 2.0.8 phát 2 sự kiện vi phạm CSP khi import. Chuyển sang Radix Toast và CSS tĩnh. Dialog dùng backdrop tĩnh để tránh stylesheet chèn lúc chạy của scroll lock.
- Typecheck ban đầu phát hiện kiểu sự kiện của Slot và keyword cmdk không khớp. Sửa kiểu event của cả handler bubble/capture và xử lý keyword vắng mặt.
- Kiểm phím mũi tên trên browser phát hiện Radix RadioGroup có thể đưa focus sang thẻ khác sau keyup mà chưa chọn. Xử lý chọn ngay khi nhận phím và kiểm lại trên browser thật.
- Khi trang đăng nhập được tải lại sau 401, trình duyệt mất thông báo hết phiên lưu trong bộ nhớ dù đích quay lại vẫn có trong history. Lưu cờ hết phiên riêng cho tab trong `sessionStorage` và kiểm trường hợp có thêm sự kiện xoá token.
- Prettier xuống dòng một số biểu thức token làm parser của script contrast T13.1 đọc bản đã format bị lỗi. Đối chiếu nội dung token theo ký tự bỏ khoảng trắng và chạy contrast trên bản nguồn thiết kế.
  By hand: Lead chốt stack, bố cục và giới hạn T13.2 qua brief. Assistant viết code và test, chạy kiểm tra local, dùng trình duyệt Orca với API giả và đối chiếu ảnh. Không có walkthrough với backend thật hoặc phê duyệt từ reviewer trong lần chạy này.
  Checks: Base SHA `745610d7cca892fb09f3420628e27d616f264a88`. Node 24.22.1, npm 11.21.0. Cài sạch root và web exit 0, sau khi dừng Vite giữ file native trên Windows. Root lint, format-check, type-check, test exit 0 (653 pass, 3 skip). Web lint, typecheck, test và build exit 0 (29 test). `git diff --check` exit 0. Contrast bản nguồn T13.1 exit 0 (`fail=0`). Browser preview gửi CSP `default-src 'self'`. Palette không phát sinh vi phạm, fixture gallery hiển thị toast và AlertDialog với 0 vi phạm quan sát được. Npm audit báo 1 lỗ hổng critical trong dependency root có sẵn. Không triển khai CI từ xa.

## 2026-12-03 — T13.1b: prototype vòng 2, làm lại phần nhìn bằng code chạy thật

Tool: Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), chạy như worker do Orca giao.
Asked for: Vỹ thấy bản T13.2 chạy thật "quá xấu" (màu, nút, bố cục). Lead yêu cầu làm lại phần nhìn bằng prototype chạy thật trong `prototype/` (React 19, Vite, TypeScript, Tailwind v4, shadcn/ui, Magic UI, Motion), không commit, không sửa `web/` hay `docs/` ngoài entry này. Yêu cầu: sidebar trái thu gọn được, theme tối có sắc (không đen thuần), ba bộ nhận diện khác hẳn nhau đổi bằng thanh prototype, nền động ở đăng nhập và vùng trống, giữ Ctrl K, Aa, sáng/tối; bốn màn (đăng nhập, lab sinh viên có nộp bài và trạng thái chấm chạy bằng timer giả, review queue có Publish và lỗi `pending-reviews`, chi tiết review item); tự phê bình ít nhất 2 vòng bằng ảnh chụp; kiểm tương phản; chạy dev ở 127.0.0.1:5180.
Kept:

- Khung bằng component có sẵn: shadcn `sidebar` (inset/sidebar/floating theo bộ), `command`, `dialog`, `alert-dialog`, `table`, `tabs`, `radio-group`; Magic UI `animated-grid-pattern`, `dot-pattern`, `ripple`, `particles`, `border-beam`, `shine-border`, `shimmer-button`, `number-ticker`; Motion cho chuyển trạng thái chấm, hàng mới, chip dòng bằng chứng. Nguồn và giấy phép ghi trong `prototype/NOTES.md`.
- Quy tắc UX của brief cũ: một nút chính mỗi màn ở góc phải tiêu đề, lỗi là một câu + slug đứng yên trên trang, xác nhận trước Publish, nút Publish không bị ẩn hay khoá ở client.
- Màu viết bằng hex trong một file CSS (`:root[data-theme]`, `.dark`) để script tương phản đọc được, như vòng 1.
  Changed:
- Tạo `prototype/` (không theo dõi bằng git, thêm vào `.git/info/exclude`), 66 ảnh 1366×768 ở `prototype/screens/` (3 bộ × sáng/tối × 11 trạng thái), `prototype/NOTES.md`, `prototype/contrast-report.md`. Dev server chạy trong một terminal Orca giữ mở.
- Đề xuất bộ A · Lam (lý do trong `NOTES.md`); B · Graphite và C · Ấm để Vỹ so sánh.
  Rejected:
- `retro-grid` của Magic UI: chèn thẻ `<style>` lúc chạy, trái CSP. Gỡ.
- Lần chạy đầu của script tương phản trượt 7 cặp (viền ô nhập ở cả 6 tổ hợp dưới 3:1, mép sáng gradient nút của C 4.44:1). Sửa token rồi chạy lại tới `fail=0`.
- Chụp ảnh bằng Chrome headless với virtual time làm animation Motion kẹt giữa chừng (badge `queued` và `judging` chồng nhau). Thêm chế độ `shot=1` bỏ animation; lần đầu chế độ này làm Chrome treo vì các animation `repeat: Infinity` chạy vòng lặp tức thời, phải tách "không chạy vòng lặp JS" khỏi "giảm chuyển động thật". Lần sau nữa thấy chế độ chụp làm mất hết nền động nên lại sửa để nền CSS và canvas vẫn hiện.
- Ctrl K trắng trang: `CommandDialog` của shadcn bản mới không tự bọc `<Command>`, `cmdk` báo lỗi `subscribe`. Bọc lại.
- Mẫu code C++ của Sinh viên B: `'\n'` trong template literal thành xuống dòng thật; sửa escape.
- Tôi viết trong `NOTES.md` rằng A có tương phản cao nhất; đối chiếu lại với `contrast-report.md` thì B cao hơn (đơn sắc), đã sửa câu đó.
- Bản build chạy dưới CSP `default-src 'self'` có 3 vi phạm: font nhỏ bị nhúng thành `data:` URI; `react-remove-scroll` (Radix Dialog) chèn `<style>` qua `react-style-singleton`; `AnimatePresence mode="popLayout"` chèn `<style>`. Sửa bằng `assetsInlineLimit: 0`, alias `react-style-singleton` sang một module không chèn style (CSS khoá cuộn viết tĩnh), và `mode="wait"`. `web/` cũng dùng Radix Dialog nên có thể gặp vi phạm thứ hai; chưa kiểm `web/` vì ngoài phạm vi.
  By hand: Vỹ và lead đặt yêu cầu. Assistant chọn bộ màu, font, component, viết code, chụp và tự soát ảnh, chạy kiểm tra. Chưa ai ngoài assistant xem prototype tại thời điểm ghi log.
  Checks: `npm run typecheck` và `npm run build` trong `prototype/` exit 0 (cảnh báo bundle 632 KB). `node scripts/contrast.mjs` exit 0, `fail=0` cho 3 bộ × sáng/tối. Kiểm CSP bằng `node scripts/csp-serve.mjs` và Chrome headless trên 4 màn có dialog và Ctrl K: 0 vi phạm, 0 lỗi JS. Root `npm run format-check` exit 0 sau khi chạy Prettier của repo trên `prototype/`. Node v24.14.0 (thấp hơn mức 24.22.1 của backend). Không chạy test vì prototype không có test.

## 2026-12-03 — T13.1c: chốt bộ C, sáng dịu, IBM Plex Mono, tách AC khỏi màu nhấn

Tool: Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), chạy như worker do Orca giao.
Asked for: Vỹ chốt bộ C. Lead yêu cầu sửa trong `prototype/`, không thêm màn: mở C mặc định; làm theme sáng của C dịu và tách tầng rõ (nền bớt sáng và bớt vàng, card không trắng tinh, viền thấy được, ô nhập ≥ 3:1); IBM Plex Mono là font mặc định cho toàn giao diện, nút Aa đổi font toàn bộ chữ bằng biến CSS ở gốc, kiểm đủ dấu tiếng Việt; tách AC/pass khỏi màu nhấn mòng két và cho thẻ pass/violation đang chọn dùng màu của chính nó; ghi nguyên tắc kiến trúc vào `prototype/NOTES.md`.
Kept:

- Bố cục, các màn, nền động và component của vòng 2. A và B còn trong code, thanh Prototype đặt C lên đầu và mặc định C.
- Cách kiểm cũ: `scripts/contrast.mjs`, chụp Chrome headless 1366×768, kiểm CSP bản build qua `scripts/csp-serve.mjs`.
  Changed:
- Token C sáng: nền `#fbf7f1 → #ebe7e1`, card `#fffdf9 → #f7f5f1`, sidebar `#f5efe6 → #e0dbd3`, viền `#ebe2d5 → #cbc3b7` (bỏ pha 70% trong suốt), ô nhập `#9a8b78 → #8a7e70`, màu nhấn `#0d6e66 → #275f5a`, bóng card mờ 28 px → `0 1px 0`; đầu bảng tô `--muted`, hàng hover dùng `--accent`. AC/pass của C: sáng `#17713e → #34700f`, tối `#5fd394 → #a3d45e`; màu nhấn tối `#5fd4c3 → #57b8aa`. Bảng đầy đủ trong `NOTES.md`.
- Font: `data-font="mono|sans|serif"` trên `<html>`, mặc định mono; `font-mono` chỉ còn ở code view, ô dán mã và định danh. Mono rộng hơn nên bảng dùng 13px, cột Ràng buộc của queue xuống 2 dòng thay vì cắt, tiêu đề 26px.
- Script tương phản thêm hàng hover, nút phụ, thẻ pass/violation đang chọn, khoảng cách sắc AC/màu nhấn (≥ 50°) và dòng tầng sáng. Script chụp mặc định chỉ chụp C, thêm ảnh Aa Sans và Serif.
  Rejected:
- Lần chạy tương phản đầu sau khi đổi màu trượt 3 cặp: badge AC `#3a7614` 4.35:1, badge lỗi `#c4232f` 4.41:1, thẻ pass đang chọn 4.46:1 trên nền tint mới. Đổi sang `#34700f`, `#b51f2b` (chỉ bộ C) rồi chạy lại.
- Dùng `truncate` 13px cho cột Ràng buộc vẫn cắt câu khi mono; ô bảng của shadcn có `whitespace-nowrap` nên `line-clamp-2` lúc đầu không có tác dụng, phải thêm `whitespace-normal`.
- Một lệnh kiểm glyph viết sai heredoc làm Python mở chế độ tương tác và treo; dừng tác vụ, viết lại thành file script trong scratchpad.
  By hand: Vỹ chốt bộ và nêu góp ý, lead viết yêu cầu. Assistant chọn giá trị màu, sửa code, chụp và soát ảnh. Chưa ai ngoài assistant xem bản này tại thời điểm ghi log.
  Checks: IBM Plex Mono 5.3.0 (`@fontsource/ibm-plex-mono`, OFL-1.1): kiểm cmap bằng fontTools 4.69.1 trên subset latin, latin-ext, vietnamese, đủ 130/130 ký tự tiếng Việt kiểm ở 400/500/600/700. `npx tsc --noEmit` và `npm run build` trong `prototype/` exit 0. `node scripts/contrast.mjs` exit 0, `fail=0` cho 3 bộ × sáng/tối (C sáng: chữ 12.91:1 trên nền, viền ô nhập 3.64:1, nút chính 7.32:1). CSP bản build trên 6 màn (có dialog, Ctrl K, Aa Sans và Serif, theme tối): 0 vi phạm, 0 lỗi JS. Root `npm run format-check` exit 0. Chụp lại 34 ảnh C ở `prototype/screens/`. Node v24.14.0.

## 2026-12-03 — T13.2: triển khai bộ C vào web

Tool: OpenAI Codex CLI, model gpt-6.2-sol, reasoning effort high.
Asked for: Thay giao diện Mực bằng bộ C vòng 3 cho PA05-T13.2 (Issue #112), giữ bản local để lead review. Đối chiếu thiết kế đã chốt và contract trên nhánh T01.

Kept:

- Client HTTP duy nhất với Bearer, lỗi RFC 9457, phiên `localStorage`, luồng 401 quay lại trang đang xem, quyền theo role, Ctrl K và chỗ đăng ký mục của T04/T05. Giữ proxy cùng origin, CSP, fixture và các bước web trong `quality-gate`.
- Phạm vi T13 với trang lab lấy DTO qua `GET /labs/{labId}`. Cột bài nộp/điểm hiện trạng thái trống. TA/admin có khung theo vai trò. Showcase quyết định, hoá đơn, dialog và toast nằm trong gallery dev.

Changed:

- Dựng sidebar nổi thu gọn, breadcrumb, đăng nhập và lab hai cột theo mẫu C. Theme và font đổi bằng thuộc tính trên `<html>`. Dùng IBM Plex Mono mặc định và giữ mono cho mã, ô dán mã và định danh. Token ngữ nghĩa nối bảng màu C với variant CVA. Dùng mòng két chung cho các lớp.
- Chuyển nguồn thiết kế sang C, chép 34 ảnh prototype nguyên vẹn, chụp 44 ảnh web tương ứng và thêm hướng dẫn chỉnh token. Bổ sung test component, sidebar, Aa, lỗi phiên bản và chiều import.

- Sau góp ý của Vỹ, tách kiểu Button chưa khả dụng khỏi đang xử lý. Các nút giữ chỗ ở `/app/ta-accounts`, `/app/join` và lab hiện lý do qua `aria-describedby` và vẫn nhận focus.
- Dùng chỉ báo `Loading` sau 180 ms, giữ shell và tiêu đề, dựng `EmptyState` trực tiếp khi đã rõ dữ liệu rỗng. Mono đổi thân sang 500 và nhãn sang 600 bằng `--font-weight-body` và `--font-weight-label`. Chrome xác nhận đã tải WOFF2 tiếng Việt 500 và bảng vừa khung.

- Bổ sung quy tắc UI và UX của PA05 mục 2a và hướng dẫn thêm trang vào README. Chuẩn hoá ba font bằng `font-size-adjust` với x-height thân 0,516 và cap-height tiêu đề 0,698, theo mốc IBM Plex Mono. Dùng token cỡ chung cho tiêu đề trang, tiêu đề card, đề bài và bảng.

- Thêm ba mức cỡ chữ và ba mức khoảng cách vào menu Hiển thị cạnh Aa và sáng/tối, có lệnh chọn trong Ctrl K. Token điều khiển cả hai qua `data-text-size` và `data-text-spacing`. Lựa chọn lưu và đặt trước React. Badge trung tính ở tối đổi chữ từ `#a7afc0` sang `#e5d0b9` và tỷ lệ nền/viền từ 12%/28% sang 18%/76%.

Rejected:

- Typecheck lần đầu phát hiện import vòng từ `components/layout` và test còn phụ thuộc props Mực. Sửa đường dẫn và cập nhật kỳ vọng đã đổi. TypeScript 7 trong lockfile cung cấp CLI, thiếu API parser cũ mà bản đầu của test ranh giới dùng. Dùng phép đọc import tĩnh.
- Test ban đầu chụp nhầm phần tử main của trạng thái đang tải phiên. Login ban đầu ẩn trong frame đầu và Radix có thể chỉ di chuyển focus khi nhả phím mũi tên sớm. Sửa điều kiện chờ khi test, giữ form nhìn thấy khi vào trang và dùng chung cách xử lý phím của RadioGroup.
- Đối chiếu Chrome cho thấy CSS Fontsource theo từng subset thiếu `unicode-range`. Đề bài xuống dòng khác mẫu do glyph Latin rơi về font dự phòng. Sửa bằng entry theo weight có dải Unicode, chỉnh lại nhịp form và chiều rộng shell, rồi chụp lại.
- Một lần `npm ci` web gặp EPERM khi tiến trình Vite còn giữ native module trên Windows. Dừng đúng preview của lượt chạy và cài lại thành công. Các lần chạy script ảnh đầu vướng locator trùng heading và lịch sử của ca 401, sau đó tách heading cấp 1 và vào trang đầu trước khi đăng nhập TA.

- Chrome cho thấy `disabled:bg-muted` chỉ đổi `background-color`. `background-image` gradient của `.btn-primary` vẫn phủ lên và `opacity: 0.6` làm nhạt chữ. Bỏ variant trang trí khỏi nút chưa khả dụng và giữ variant đang xử lý.
- Bản đầu của phép đo header đòi chiều rộng riêng của ô tiêu đề đứng yên khi metadata xuất hiện. Đã đo lại hộp header cùng toạ độ và chiều cao của chữ tiêu đề. Các giá trị này giữ nguyên sau khi API trả dữ liệu.
- Lượt trước để preview chạy làm `npm ci` của lead gặp EPERM. Lượt này build production vào thư mục cache riêng và dừng đúng tiến trình preview ở cổng 4184 sau kiểm.

- Kiểm chiều ngang bằng Chrome tìm thấy bảng review gallery Mono đã tràn 15 px trước chỉnh. Chỉ đổi cỡ hàng còn tràn 3 px. Giảm padding ngang bảng compact tại component chung để vừa 637 px ở cả ba font.

- Typecheck bắt lỗi suy luận bộ giá trị lưu thành riêng `normal`. Sửa kiểu đọc theo các lựa chọn hợp lệ. Chrome thấy Tailwind preflight còn áp letter-spacing kế thừa vào textarea dán mã ở mức Rất rộng. Tăng độ ưu tiên của selector `.code-text` và kiểm lại khoảng cách chuẩn trong ô dán mã và CodeView.

By hand: Vỹ đã chốt mẫu C và lead giao phạm vi. Assistant chuyển giao diện, cập nhật test, kiểm trên Chrome và ghi evidence. Dữ liệu trình duyệt từ fixture loopback. Giữ công việc ở local để lead kiểm.
Checks: Node 24.22.1, npm 11.9.0 trong lượt kiểm cuối. Cài sạch bằng `npm ci --ignore-scripts` ở root và web đều exit 0. Root `npm run lint`, `npm run format-check`, `npm run type-check`, `npm test` đều exit 0 (653 pass, 3 skip). Web `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` đều exit 0 (36 pass). `npm run preview:csp` build và khởi động ở 4174. Chạy lại bản build với `vite build --config tests/csp-preview.config.ts` exit 0, kiểm Chrome exit 0 trên 44 trạng thái với 0 vi phạm CSP, 0 lỗi JS. Preview production chạy ở 4173, kiểm lab có phiên, giảm chuyển động và route `_ui` chỉ dành cho dev đều exit 0. `node docs/design/pa05-t13/contrast-check.mjs` exit 0 (`fail=0`). `git diff --check` exit 0. Vite cảnh báo chunk JS production khoảng 605 kB trước nén. Npm báo một lỗ hổng critical có sẵn trong dependency root. CI từ xa và backend thật chưa được chạy.

Kiểm lại sau góp ý, root lint, format-check, type-check, test exit 0 (653 pass, 3 skip). Web lint, typecheck, test và build exit 0 (42 pass). Build CSP và Chrome exit 0 trên 44 trạng thái, 0 vi phạm CSP và 0 lỗi JS. Kiểm tương phản exit 0 (`fail=0`) và `git diff --check` exit 0. [Ảnh trước/sau và ba font](screens/README.md#đối-chiếu-trước-và-sau-góp-ý).

Kiểm lượt chuẩn hoá chữ: body x-height Mono/Sans/Serif từ 8,256 / 8,576 / 7,600 px về 8,256 / 8,254 / 8,255 px. Cap-height h1 từ 18,148 / 22,350 / 21,000 px về 18,148 / 18,141 / 18,144 px. Root lint, format-check, type-check, test exit 0 (653 pass, 3 skip). Web lint, typecheck, test và build exit 0 (42 pass). CSP build và Chrome exit 0 với 0 vi phạm trên 44 trạng thái. Contrast `fail=0` và `git diff --check` exit 0. [12 ảnh trước/sau và bảng số đo](screens/README.md#chuẩn-hoá-cỡ-chữ-ba-font). Preview riêng 4186 đã dừng.

Kiểm lượt Hiển thị: root lint, format-check, type-check, test và web lint, typecheck, test, build exit 0 (root 653 pass, 3 skip, web 43 pass). CSP build và Chrome exit 0, 44 trạng thái có 0 vi phạm và 0 lỗi JS. Ba font ở mức lớn nhất và rộng nhất vừa khung 1366×768. Contrast exit 0 (`fail=0`), viền badge trung tính đạt 4,17:1 trên nền badge. `git diff --check` exit 0. [Ảnh và số đo](screens/README.md#tuỳ-chọn-cỡ-và-khoảng-cách-chữ). Đã dừng preview riêng ở 4187.

### Bàn giao local

Nhánh `feat/pa05-t13-base-ui`, `HEAD` và `origin/develop` ở `745610d7cca892fb09f3420628e27d616f264a88`. `git status --porcelain`

```text
 M .github/workflows/ci.yml
 M .gitignore
?? docs/design/
?? docs/evidence/PA05/
?? web/
```

```text
web/src/
├── api/          client, DTO, problem, hook tải, catalog lớp/lab
├── app/          entry, shell/sidebar, session, route config, Ctrl K, version
├── components/   badge, code, trạng thái, điểm, xác nhận, toast, bảng và layout
├── features/
│   ├── auth/
│   ├── classes/
│   ├── errors/
│   ├── lab/
│   └── ui-preview/
├── lib/          format giờ/số, clsx, tiêu đề trang và adapter CSP
├── theme/        provider, font và tokens.css
├── ui/           primitive Radix/shadcn và hiệu ứng Magic UI
└── index.css
```

Route và mục menu khai báo trong `web/src/app/route-config.tsx`. Feature tải qua API và truyền props xuống components. Provider session, theme/font, toast và palette dùng hook. Test import giữ `ui/` độc lập với app, feature, API và component. Component chỉ dùng giá trị hiển thị và kiểu API. Feature không import feature khác.

Để chỉnh chữ phụ, sửa `--c-muted-foreground` ở khối sáng hoặc tối trong `web/src/theme/tokens.css`. Để làm đỏ trừ điểm sáng hơn ở tối, sửa `--c-deduction` trong `:root.dark`. `--deduction` lấy giá trị đó. Đây là nguồn token dùng cho web và phép kiểm tương phản.

Từ `web/`, chạy `node tests/preview-api.mjs` ở một terminal và `npm run build` rồi `npm run preview` ở terminal khác. Lab mẫu tại `http://127.0.0.1:4173/app/labs/dem-tu`. Gallery `http://127.0.0.1:5173/app/_ui` dùng `npm run dev`. Bản CSP có gallery tại `http://127.0.0.1:4174/app/_ui`.

[Ảnh và ghi chú sai khác](screens/README.md) ghép bản thật với C vòng 3. Khác biệt đáng chú ý là phiên bản từ API, cột dữ liệu trống và chưa có trạng thái LiveStatus tại lab, điểm trừ có màu riêng, và Ctrl K đang mở trên lab sinh viên với dữ liệu đã tải. Các luồng thao tác TA, nộp bài, stream và điểm thuộc T04/T05. Lead review diff local trước khi công bố.

**Sửa theo review của Vượng trên [PR #115](https://github.com/2609-AWAD-23-3/leetkob/pull/115), base `42d5d03`.**

- Đối chiếu auth, labs, submissions, review-queue, publish, classes, marks-appeals và realtime-and-version. `web/src/api/paths.ts` khai báo tám tiền tố `admin`, `appeals`, `auth`, `classes`, `labs`, `review-items`, `submissions` và `version` dùng chung cho `request()` và proxy Vite. `web/tests/api.test.ts` kiểm GET khiếu nại, POST quyết định có Bearer và so cả hai proxy với client trên đường dẫn đúng hoặc lệch tiền tố.
- `web/src/features/classes/classes.tsx` hiện lỗi danh sách lớp trên trang chi tiết admin. `ClassNamesAlert` dùng chung thông báo và nút thử lại với shell. `web/tests/app.test.tsx` kiểm lỗi 503 chỉ hiện một lần và tải lại được đúng lớp. `StudentPanels` trong `features/lab/lab.tsx` dùng EmptyState, có TODO(T04) và bỏ số “0 bài” giả. Test lab xác nhận số giữ chỗ không xuất hiện.
- `app/route-config.tsx` và `app/app.tsx` tách lớp, lab và gallery thành các chunk tải theo route. `app-shell.tsx` giữ shell trong lúc tải trang qua `Loading`. Particles, ShineBorder và hiệu ứng Motion tải riêng ở `components/backgrounds.tsx` và `features/auth/`. Chrome giữ phản hồi chunk lab để kiểm chỉ báo tải, sidebar và nội dung sau khi tải. Kiểm thêm việc tải các hiệu ứng ở đăng nhập và bỏ qua chúng khi bật reduced motion.
- Bỏ bản token trùng trong tài liệu. `docs/design/pa05-t13/contrast-check.mjs` đọc nguồn ở `web/src/theme/tokens.css`. `.github/workflows/ci.yml` chạy contrast trong `quality-gate`.
- Import trực tiếp config Vite trong test đầu thất bại vì môi trường jsdom cho URL của module khác scheme `file`. Test đã dùng `loadConfigFromFile` của Vite để kiểm chính config dev và preview. Thử tách cả form đăng nhập làm test chuyển hướng 401 hết thời gian chờ. Form trở lại chunk đầu, còn Motion tải riêng sau khi form hiện. Kỳ vọng và thời gian chờ của test giữ nguyên.

Vite đo chunk JS đầu production từ **609,43 kB xuống 458,05 kB** trước gzip và từ **196,59 kB xuống 146,71 kB** sau gzip. Chunk lớn nhất ở build CSP có gallery là 479,51 kB. Cả hai build hết cảnh báo 500 kB. Chrome ghi 0 vi phạm CSP và 0 lỗi JS trên 44 trạng thái. Fixture và preview do lượt kiểm mở đã dừng.

Root `npm run lint`, `npm run format-check`, `npm run type-check` và `npm test` exit 0 ở lượt xác nhận cuối (653 pass, 3 skip). Lượt `npm test` đầu exit 1 do tiến trình con của test che thông tin xác thực trong log báo `ETIMEDOUT`. Lượt chạy lại qua mà không sửa test backend. Web `npm run lint`, `npm run typecheck`, `npm test` (46/46) và `npm run build` đều exit 0. Build/preview với cấu hình CSP và probe Chrome exit 0. Kiểm contrast exit 0 với `fail=0`. `git diff --check` exit 0.

**Sửa theo review UX của Phúc, base `efb2d9e`.** Đăng xuất chủ động chờ POST xong rồi về `/login` và bỏ trạng thái `from`. Hết phiên do 401 và mở URL khi chưa đăng nhập vẫn giữ đường dẫn, query và fragment. Chrome tái hiện lỗi trước sửa và xác nhận sau sửa có đúng một POST Bearer, HTTP 204, 0 request bị hủy và admin về `/app/`. Trường hợp 401 rồi đăng nhập bằng role thiếu quyền vẫn hiện 403 tại URL đã lưu. Nút “Hiển thị” hiện chữ cạnh icon khi sidebar mở và giữ tên truy cập khi thu gọn. Chrome kiểm đủ sáu tổ hợp mở/thu gọn ở 1366×768 với ba font, cỡ Rất lớn và khoảng cách Rất rộng. Ba nút hiển thị cùng hàng khi sidebar mở. Trang đầu TA/Admin do T05 xử lý. [Review trên PR #115](https://github.com/2609-AWAD-23-3/leetkob/pull/115#pullrequestreview-6184835876)

Root lint, type-check và test (653 pass, 3 skip), web lint, typecheck, test (50/50), build, contrast (`fail=0`) và `git diff --check` exit 0. Lệnh format-check nguyên bản exit 1 do ba tệp trong `prototype/` ngoài Git. `npm run format-check -- '!prototype/**'` kiểm phần còn lại với exit 0. Probe Chrome CSP ghi 0 vi phạm trên 44 trạng thái. Test 401 hết thời gian ở lượt web đầu, sau đó qua ở lượt chạy riêng và lượt tuần tự với cùng timeout. Fixture và preview riêng của lượt kiểm đã dừng.

**Áp B Stone v2 đã được Vỹ duyệt, base `3b6afe4`.** Đối chiếu đúng 130 token nguồn mỗi theme trong `web/src/theme/tokens.css`. CSS dùng các token ngữ nghĩa cho sidebar, hover/active, card, lớp nổi, ô nhập và hàng bảng. `SubmissionResultBadge` gộp trạng thái judged khi có verdict. `DecisionBadge` dùng chữ, icon và viền bậc 8. `DecisionCard` dùng nhóm radio với nền đặc khi đã chọn. Gallery có thêm mẫu lab và hộp nộp bài để đối chiếu trước khi lead đồng bộ T04.

Chrome phát hiện hover ghi đè viền focus của textarea, và utility viền trong suốt của Button ghi đè kiểu ghost mở menu. Đã sửa thứ tự các trạng thái và kiểm lại màu thực tế. Animation hàng bảng chỉ chuyển vị trí nhẹ nên màu hover và hàng chọn giữ đúng. Script contrast kiểm viền badge màu và viền ô nhập ở ngưỡng 3:1, chữ nút đặc ở 4.5:1. Chênh lệch hue xanh lá và mòng két của palette sáng là hơn 40 độ, nên ngưỡng hue nội bộ được cập nhật theo palette duyệt. Các ngưỡng tương phản dùng cùng tiêu chuẩn với bảng đã duyệt.

Root lint và type-check exit 0. Root test lần đầu exit 1 do test submit upload có lỗi “Abort was not observed”. Chạy lại nguyên lệnh exit 0 với 653 pass, 3 skip. Lệnh format-check nguyên bản exit 1 do sáu tệp `prototype/` ngoài Git. `npm run format-check -- '!prototype/**'` exit 0. Web lint, typecheck, test (50/50), build, contrast (`fail=0`) và `git diff --check` exit 0. Chunk JS đầu production 458,39 kB, gzip 146,84 kB. Chrome kiểm 44 trạng thái hồi quy cộng 10 ảnh Stone v2 với 0 vi phạm CSP. Fixture và preview riêng đã dừng. [So ảnh sáng và tối](screens/README.md#b-stone-v2)

## 2026-12-04 — Sửa theo review thứ hai của Vượng (#115, draft #120)

Ghi bổ sung ngày 08/12 từ commit `ea7e916`, review và log Orca; entry này bị thiếu khi merge.

Tool: OpenAI Codex CLI (`gpt-6.2-sol`) làm worker qua Orca; lead là Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), review và commit.
Asked for: Sửa năm góp ý Vượng nêu khi dựng thử trang TA ở draft #120: breadcrumb, prop optional, CodeView, `DeductionBadge`, nhãn của `IdChip`.
Kept: Route tự khai báo `breadcrumb` và so khớp bằng `matchPath`; dòng được chọn thắng nền evidence trong CodeView, dấu evidence giữ bằng vạch trái; `DeductionBadge` dùng chung; `IdChip` nhận `label`; thêm 3 cặp màu vào `contrast-check.mjs` (commit `ea7e916`).
Changed: Prop optional của component dùng chung khai `| undefined` để trang bật `exactOptionalPropertyTypes` dùng được, không bật cờ đó cho cả project.
Rejected: `Breadcrumbs` do assistant viết ở T13.2 rơi về nhãn "Lỗi" cho mọi route không có `menu`, nên trang TA mới của T05 hiện breadcrumb "Lỗi". Test của T13 chỉ có các route sẵn có nên không bắt được; Vượng phát hiện khi ghép trang thật ở #120. Bản sửa không còn nhãn dự phòng "Lỗi": route không khai nhãn thì không hiện mục đó, và có test cho route chỉ khai `breadcrumb`.
By hand: Lead review diff và commit; Vượng review và approve.
Checks: Web lint, typecheck, test, build và contrast-check exit 0; root `npm run format-check` exit 0.

## 2026-12-09 — Logo `<✓>`, favicon và ảnh cho GitHub

Tool: Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), phiên lead.
Asked for: Vỹ thấy logo ba vạch cũ giống icon "căn lề trái" chung chung, muốn logo riêng cho web, tab trình duyệt và GitHub.
Kept: Hình tròn gradient của `.brand-mark`; phương án B `<✓>` (ngoặc nhọn của code và dấu tick của bài chấm đạt), Vỹ chọn trên canvas so sánh có cỡ 128, 32 và 16 px.
Changed: `BrandMark` vẽ `<✓>` bằng SVG nội tuyến (màu nét qua class `stroke-(--brand-ink)`, không dùng thuộc tính `var()`); thêm `favicon.svg` nét dày 2,2 thay vì 1,5, `favicon-32.png`, `apple-touch-icon.png` và khai trong `web/index.html`; thêm `docs/brand/` (SVG biểu tượng, logo sáng và tối, PNG 512, ảnh xem trước 1280×640) và logo đầu README.
Rejected: Phương án A (chữ K từ `|` và `<`) Vỹ thấy chưa sáng tạo; B2 (ngoặc và tick liền một nét) Vỹ thấy xấu. Assistant ghi B gốc "mất tick ở 16 px" chỉ dựa vào ước lượng kích thước; ảnh chụp thật của Vỹ cho thấy vẫn đọc được, nên sửa nhận xét và giữ B gốc. Ảnh xem trước bản đầu xuống dòng để lại một chữ "điểm." ở dòng cuối; nới bề rộng chữ rồi xuất lại.
By hand: Vỹ chọn hướng và phương án cuối. Assistant vẽ SVG, xuất PNG bằng Chrome headless với font Plus Jakarta Sans của web, chụp trang đăng nhập local để kiểm.
Checks: Web lint, typecheck, test 59/59, build exit 0; bản build trỏ favicon tới `/app/favicon.svg` đúng base của Vite; contrast-check exit 0; Prettier đạt trên các file đổi.

## 2026-12-11 — Làm mới README với logo và stack

Tool: Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), phiên lead.
Asked for: Vỹ muốn README mới dùng logo `<✓>`, có hàng badge stack dưới logo theo kiểu README của các repo lớn, và link tới `/app`.
Kept: Logo sáng và tối bằng `<picture>`; badge CI của `develop`; 14 badge stack lấy theo `package.json`, `web/package.json`, `deploy/compose.yml` và ADR 0004; bảng tính năng, sơ đồ mermaid, bắt đầu nhanh, bảng tài liệu và nhóm.
Changed: Ba phần dài của README cũ (checker và held-out, thử API local, model và chi phí) chuyển nguyên văn sang `docs/guides/`, sửa lại đường dẫn tương đối. README cũ vẫn xem được trong lịch sử Git và các tag `pa2`–`pa4`.
Rejected: Ghi "Grafana" chung chung; ADR 0004 và `ops/grafana/README.md` cho thấy nhóm dùng Grafana Cloud qua OTLP, không tự host, nên badge và sơ đồ ghi Grafana Cloud.
By hand: Vỹ đưa yêu cầu và chọn giữ link `/app` dù deployment chưa chạy bản PA05.
Checks: Script kiểm mọi đường dẫn tương đối trong README và `docs/guides/` đều tồn tại; tải cả 14 badge shields.io và kiểm mỗi badge có logo; `npm run format-check` và `git diff --check` exit 0.

## 2026-12-11 — Màn auth, toast và nút Vào lớp

Tool: OpenAI Codex CLI (`gpt-6.2-sol`) làm worker qua Orca; lead là Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), review và commit.
Asked for: Hoàn thiện góp ý ở issue #112 về lỗi đăng nhập, bố cục đăng ký, phản hồi đăng xuất, vị trí nút Vào lớp và hai biến thể toast ở góc trên phải.
Kept: Radix Toast dùng chung, tự đóng sau 4 giây và có nút đóng, màu từ token Stone v2. Giữ đường quay về sau hết phiên, chuyển tới lớp sau join và chuyển về đăng nhập sau đăng ký thành công.
Changed: Đăng nhập và đăng ký dùng chung layout, card, trường có icon và `login-motion.ts`. Đăng ký thêm xác nhận mật khẩu, giữ gợi ý 15–128 ký tự. Lỗi ô trống hoặc không khớp hiện dưới ô. Lỗi server của đăng nhập, đăng ký và vào lớp dùng chung câu tiếng Việt và slug trên toast. Nút Vào lớp chuyển xuống dưới ô mã. Toast đăng xuất hiện khi về trang đăng nhập.
Rejected: Lint phát hiện còn import `waitFor` sau khi tôi đổi test sang tìm lỗi trong vùng toast. Tôi bỏ import nhưng chưa định dạng lại cụm import, nên Prettier phát hiện thêm một file test lệch và tôi chạy lại Prettier. Lượt ảnh đầu dùng cổng fixture cố định đang bị tiến trình local khác chiếm. Kiểm ảnh thấy tên ở sidebar lệch dữ liệu fixture. Tôi thay cả bộ ảnh bằng ảnh chụp sau khi mở fixture trên cổng động và xác nhận proxy trả đúng danh sách lớp của tiến trình mới.
By hand: Vỹ chỉ ra toast đăng nhập nằm trong card và màn đăng ký chưa đồng bộ khi thử deployment; lead đi thêm một vòng `/app`, mở lại #112 và giao việc. Lead xem lại ảnh và chạy lại web lint, typecheck, test (85/85). Codex thao tác bằng trình duyệt Orca trên fixture loopback, nhập sai thông tin đăng nhập, thử mật khẩu xác nhận khác, gửi đăng ký trùng, nhấn Enter với mã lớp sai và đăng xuất. Codex kiểm kích thước 12 PNG và dừng tab cùng các tiến trình đã mở.
Checks: Web `npm run lint`, `npm run typecheck`, `npm test` (85/85), `npm run build -- --outDir node_modules/.cache/leetkob-t13-auth` và `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0`) exit 0. Root `git diff --check` exit 0. `npm run format-check` exit 1 do sáu file `prototype/` ngoài Git. Chạy lại `npm run format-check -- '!prototype/**'` exit 0. Xem [ảnh theo trạng thái](README.md#11122026--đăng-nhập-đăng-ký-đăng-xuất-và-vào-lớp).

## 2026-12-11 — Batch 1, màu nền và phân tầng

Tool: OpenAI Codex CLI (`gpt-6.2-sol`) làm worker qua Orca; lead là Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), review và commit.
Asked for: Áp dụng audit #112 phần phân tầng bộ C, cập nhật thang trung tính, viền bậc 8, ô nhập và vòng focus. Lưu báo cáo, bộ ảnh mô phỏng và bằng chứng trước/sau.
Kept: Component, font và bố cục hiện tại. Các vai trò màu vẫn qua token ngữ nghĩa, màu trạng thái giữ sắc độ. Lưu sáu mock-up và ba ảnh tối hiện trạng của audit.
Changed: Dùng nền kem sáng và ca cao tối. Điều chỉnh nhẹ sidebar và header bảng sáng để qua ΔL 0,03. Nâng viền badge tối, cập nhật viền ô nhập và vòng focus, và thêm kiểm tra thứ tự cùng chênh lệch sáng tối thiểu bằng OKLCH L. Bảng màu vẫn là nguồn duy nhất trong `tokens.css`.
Rejected: Sau lượt đổi nền đầu, check tương phản bắt viền chân sidebar sáng còn 1,54:1 và chữ số trừ trên chip tối còn 4,33:1. Chỉnh hai token để đạt 1,61:1 và 4,55:1. Kiểm ảnh cũng bắt lần đầu chụp chỉ rộng 1351 px vì thanh cuộn. Ẩn thanh cuộn trong trình chụp và đo lại 12 ảnh 1366×768.
By hand: Codex chụp cùng ba màn ở hai theme trước và sau bằng fixture audit local, đối chiếu ảnh và kiểm liên kết. Thử cố ý cho nền và sidebar tối trùng nhau để xác nhận cổng ΔL báo trượt. Dừng fixture và Vite riêng sau khi chụp.
Checks: Web `npm run lint`, `npm run typecheck`, `npm test` (85/85), `npm run build -- --outDir node_modules/.cache/leetkob-t13-ui` và `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0`) exit 0. Root `npx prettier --check` trên các file đổi và `git diff --check` exit 0. Xem [ảnh trước/sau](README.md#11122026--batch-1-màu-nền-và-phân-tầng).

## 2026-12-11 — Batch 2, font mặc định

Tool: OpenAI Codex CLI (`gpt-6.2-sol`) làm worker qua Orca; lead là Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), review và commit.
Asked for: Áp dụng quyết định của Vỹ cho audit F04, đổi font mặc định và giữ sở thích đã lưu. Cập nhật PA05 §2a và quyết định 5 của tài liệu thiết kế.
Kept: Ba lựa chọn font, chiều cao quang học, hai tuỳ chọn cỡ và khoảng cách chữ, cùng bảng màu bộ C.
Changed: Bootstrap, React và token dùng Plus Jakarta Sans làm mặc định. Thân 400, nhãn 500, tiêu đề 600. Aa xoay Sans → Serif → Mono và giữ lựa chọn khi tải lại. Mã, ID, giờ và số có `tabular-nums` dùng IBM Plex Mono.
Rejected: Vitest phát hiện URL đọc script khởi tạo trong 5 ca mới trỏ sai thành `C:\appearance.js`. Tôi đổi sang đọc từ thư mục làm việc của web, theo cách test design-system tìm `src`. Lệnh chụp thử dùng cờ đường dẫn mà Orca không hỗ trợ. Tôi lấy đường dẫn Orca trả về rồi sao chép ảnh vào repo.
By hand: Codex dùng Orca chụp ba màn ở hai theme trước và sau trên cùng fixture local, đo kích thước 12 PNG và kiểm độ đậm, tracking và font qua computed style. Kiểm vòng Aa trong bộ component và IBM Plex Mono cho ID, giờ, điểm trên lab đã công bố. Đóng tab và hai tiến trình local sau khi kiểm.
Checks: Web `npm run lint`, `npm run typecheck`, `npm test` (90/90), `npm run build -- --outDir node_modules/.cache/leetkob-t13-ui` và `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0`) exit 0. Chunk chính 485,32 kB. Root `npx prettier --check` trên các file đổi và `git diff --check` exit 0. Xem [ảnh trước/sau](README.md#11122026--batch-2-font-mặc-định).

## 2026-12-11 — Batch 3, badge và mốc giờ

Tool: OpenAI Codex CLI (`gpt-6.2-sol`) làm worker qua Orca; lead là Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), review và commit.
Asked for: Làm badge pha lab, hạn nộp tương đối, mốc tới phút, nhãn bài được tính và nghĩa tiếng Việt cho trạng thái chấm theo audit F05, F06 và F21–F23.
Kept: Contract API và điều kiện nộp bài, mã trạng thái kỹ thuật, verdict từng test, ISO UTC ở `datetime` và giây ở thời điểm nộp bài.
Changed: Lab mở dùng badge mòng két, lab còn tối đa 24 giờ dùng hổ phách và lab đã đóng dùng xám. Badge và dòng hạn dùng một đồng hồ cập nhật mỗi phút. Hạn nộp, giờ công bố và hạn khiếu nại hiện tới phút. Bài được tính dùng hai nhãn theo `counted.final`. Trạng thái chấm có nghĩa tiếng Việt, và vai trò sinh viên giữ `student` trong tooltip. Bổ sung phép đo tương phản badge mở.
Rejected: Vitest phát hiện tôi bỏ sót hai kỳ vọng cũ dùng trạng thái thô và hạn nộp có giây. Test mốc công bố mới cũng tìm thấy hai phần tử vì fixture đặt giờ công bố trùng hạn nộp. Tôi cập nhật các kỳ vọng theo nội dung đã duyệt và đặt giờ công bố sau hạn để kiểm riêng từng mốc. Lượt mở fixture đầu gọi proxy trước khi Vite sẵn sàng, nên tôi kiểm lại dữ liệu qua proxy sau khi Vite lên rồi mới chụp.
By hand: Codex chụp bốn màn ở hai theme trước và sau, đối chiếu 16 PNG ở 1366×768 và kiểm trực tiếp độ chính xác của giờ nộp, giờ công bố và hạn khiếu nại trong DOM. Đóng tab và hai tiến trình local sau khi kiểm.
Checks: Web `npm run lint`, `npm run typecheck`, `npm test` (92/92), `npm run build -- --outDir node_modules/.cache/leetkob-t13-ui` và `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0`) exit 0. Chunk chính 490,74 kB. Root `npx prettier --check` trên các file đổi và `git diff --check` exit 0. Xem [ảnh trước/sau](README.md#11122026--batch-3-badge-và-mốc-giờ).

## 2026-12-11 — Batch 4, hộp thoại và CodeView

Tool: OpenAI Codex CLI (`gpt-6.2-sol`) làm worker qua Orca; lead là Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), review và commit.
Asked for: Sửa F09 để hộp Chi tiết bài nộp giữ tiêu đề, verdict và nút Đóng khi cuộn, thêm nút X, giữ dòng mã dài trên một dòng và tự tìm dòng bằng chứng.
Kept: Radix quản lý focus, kiểu nút và màu theo token, luồng tải chi tiết khi mở, trạng thái pending của các form và ngữ nghĩa line selection trong CodeView.
Changed: Tách vùng cuộn dọc khỏi tiêu đề và footer, ghim metadata chấm bài trên vùng cuộn. Modal có nút X mang nhãn “Đóng hộp thoại”. CodeView giới hạn cuộn ngang trong vùng mã và chỉ tự cuộn tới evidence khi mở bằng “Xem bằng chứng”.
Rejected: Lượt chụp đầu dùng bộ chọn `:has-text()` trong lệnh chờ của Orca và bị timeout. Tôi dùng tên nút từ cây accessibility để mở đúng hộp.
By hand: Codex chụp bốn trạng thái ở hai theme trước và sau trên cùng bản sao fixture audit, có 38 dòng chú thích bổ sung cho ca bằng chứng. Đo 16 PNG 1366×768. Kiểm trong trình duyệt rằng tiêu đề, verdict và nút đóng giữ vị trí khi thân cuộn, mã cuộn ngang mà trang đứng yên, dòng 45 được đưa vào tầm nhìn và nút X trả focus về nút mở. Đóng tab và hai tiến trình local sau khi kiểm.
Checks: Web `npm run lint`, `npm run typecheck`, `npm test` (94/94), `npm run build -- --outDir node_modules/.cache/leetkob-t13-ui` và `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0`) exit 0. Chunk chính 490,74 kB. Root `npx prettier --check` trên các file đổi và `git diff --check` exit 0. Xem [ảnh trước/sau](README.md#11122026--batch-4-hộp-thoại-và-codeview).

## 2026-12-11 — Batch 5, sidebar lớp và lab

Tool: OpenAI Codex CLI (`gpt-6.2-sol`) làm worker qua Orca; lead là Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), review và commit.
Asked for: Áp dụng các đề xuất F03, F10 và các dòng không cần API ở mục 5 của audit.
Kept: Nguồn lớp và lab đã tải, điều hướng theo vai trò, nút tìm kiếm, cài đặt hiển thị và cơ chế thu gọn sidebar.
Changed: Sidebar mở rộng 272 px, có nhãn nhóm Lớp học và tóm tắt số lab theo trạng thái. Lab đang mở xếp theo hạn, có chấm màu và dòng đếm ngược. Nhóm đã đóng gập mặc định và mở sẵn khi xem một lab đã đóng. Tối đa ba lab hiện trong nhóm, gồm lab hiện tại nếu nằm ngoài ba lab gần nhất. Giữ tên đầy đủ trong tooltip, có chữ viết tắt khi thu gọn.
Rejected: Typecheck bắt lỗi vì mảng tên lớp trong test chưa là tuple. Hai ca Vitest trượt vì test mới bỏ qua basename `/app` và test tìm kiếm tìm tiêu đề Lớp học mà chưa chỉ định cấp 1. Tôi sửa phạm vi truy vấn và giữ các kỳ vọng về điều hướng.
By hand: Codex chụp 12 PNG 1366×768 trong hai theme trên cùng fixture local. Kiểm tên tối đa hai dòng, tooltip bằng bàn phím, lab đang xem trong nhóm đóng, liên kết Xem tất cả và số request chi tiết lab trên trang đầu bằng 0. Đóng tab và hai tiến trình local sau khi kiểm.
Checks: Web `npm run lint`, `npm run typecheck`, `npm test` (96/96), `npm run build -- --outDir node_modules/.cache/leetkob-t13-ui` và `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0`) exit 0. Chunk chính 494,13 kB. Root `npx prettier --check` trên các file đổi và `git diff --check` exit 0. Xem [ảnh trước/sau](README.md#11122026--batch-5-sidebar-lớp-và-lab).

## 2026-12-11 — Batch 6, trang Lớp học và trang lớp

Tool: OpenAI Codex CLI (`gpt-6.2-sol`) làm worker qua Orca; lead là Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), review và commit.
Asked for: Chia nhóm lab theo pha và hạn, mở danh sách đầy đủ từ trang lớp, bỏ tiêu đề lặp và căn các cột giữa lớp theo F05–F07, F14 và F19.
Kept: Dữ liệu lớp từ catalog, component badge và thời hạn, các trạng thái lỗi và rỗng, quyền của sinh viên và màn quản lý lớp riêng của TA và admin.
Changed: Mỗi bảng dùng nhóm hàng có nhãn và một bộ tiêu đề cột. Trang đầu ưu tiên lab đang mở theo hạn tăng dần và xem trước ba lab đóng gần nhất. “Xem tất cả (N)” dẫn tới trang lớp khi còn lab đã đóng ngoài bản xem trước. Trang lớp sinh viên hiện đầy đủ hai nhóm với tên lớp ở tiêu đề trang. Các bảng dùng cột chung qua `colgroup`. Cập nhật test sidebar để đi qua trang lớp khi mở một lab cũ.
Rejected: Test mới lấy vùng `main` lúc ứng dụng còn tải phiên. Testing Library báo không tìm được bảng trong vùng đó sau khi ứng dụng thay vùng tải bằng trang chính. Tôi chờ tiêu đề cấp 1 trước khi giới hạn truy vấn.
By hand: Codex chụp 12 PNG trước và sau tại 1366×768 trên cùng fixture và hai theme. Đo ba cột sau sửa lần lượt 581, 176 và 256 px ở cả hai lớp. Kiểm “Xem tất cả (5)” dẫn tới đúng trang lớp và hiện đủ năm lab đóng. Đóng tab và hai tiến trình local sau khi kiểm.
Checks: Web `npm run lint`, `npm run typecheck`, `npm test` (97/97), `npm run build -- --outDir node_modules/.cache/leetkob-t13-ui` và `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0`) exit 0. Chunk chính 494,15 kB. Root `npx prettier --check` trên các file đổi và `git diff --check` exit 0. Xem [ảnh trước/sau](README.md#11122026--batch-6-trang-lớp-học-và-trang-lớp).

## 2026-12-11 — Batch 7, trang lab sinh viên

Tool: OpenAI Codex CLI (`gpt-6.2-sol`) làm worker qua Orca; lead là Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), review và commit.
Asked for: Áp dụng F02, F11, F12, F15, F18 và F20 để ưu tiên điểm đã công bố, đọc bài nộp nhanh hơn và thấy bằng chứng cạnh khoản trừ.
Kept: Dữ liệu thật từ API hiện tại, luồng nhận sự kiện công bố, quyền hiển thị bằng chứng sau Publish, mốc giờ nộp giữ giây, và bố cục mặc định của ScoreReceipt ở màn TA.
Changed: Sau Publish, điểm lên đầu cột phải, hạn khiếu nại có thêm thời gian còn lại, còn ràng buộc có thể mở lại ở cột trái. Lab không có bài nộp giải thích số điểm server trả. Hàng bài nộp ưu tiên verdict, rút gọn mốc gần đây, để ID ở hàng dưới và biến “Xem bài” thành nút ghost. Nhãn CPU và Bộ nhớ xuất hiện trên trang. Khoản trừ hiện mã bằng chứng và phần khiếu nại gọn hơn.
Rejected: Orca ngắt lượt chụp trước khi đủ ảnh gốc. Codex chạy lại toàn bộ hai lượt bằng Chrome headless từ audit để giữ cùng trình duyệt và fixture. Vitest toàn bộ và lượt tuần tự cùng chạm timeout 5 giây ở ca TA tạo lab. Lượt chạy riêng ca đó không tìm thấy nút “Tạo lab” kịp thời.
By hand: Codex đối chiếu 24 PNG 1366×768 trong hai theme. Đầu dòng điểm của lab Ngăn xếp chuyển từ y≈1286 lên y≈291. Kiểm thêm lab đã đóng, lab công bố khi không nộp, khiếu nại được chấp nhận và bị từ chối. Đóng tab thử, kiểm cổng 4330–4332 và xoá script chụp tạm.
Checks: Web `npm run lint`, `npm run typecheck`, `npm run build -- --outDir node_modules/.cache/leetkob-t13-ui` và `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0`) exit 0. Chunk chính 494,51 kB. `npm test` và `npm test -- --maxWorkers=1` exit 1 với 98/99 test đạt, đều trượt ca TA đã nêu. Chạy `npm test -- tests/ta-admin.test.tsx` trên bản sao sạch của base `4fd2ca3` cũng tái hiện đúng timeout đó, cùng một lỗi chờ tiêu đề ở ca multipart. Root `npx prettier --check` trên các file đổi và `git diff --check` exit 0. Xem [ảnh trước/sau](README.md#11122026--batch-7-trang-lab-sinh-viên).

## 2026-12-11 — Batch 8, lỗi và đang tải

Tool: OpenAI Codex CLI (`gpt-6.2-sol`) làm worker qua Orca; lead là Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), review và commit.
Asked for: Sửa F16 và F17 để breadcrumb 403 dùng nhãn phù hợp với quyền, lab có tiêu đề theo trạng thái và nút “Thử lại” ở ngay chỗ xảy ra lỗi.
Kept: Kiểm tra quyền của route, tiêu đề lab lấy từ catalog nếu đã biết trong lúc tải, chỉ báo tải có độ trễ, slug của API và liên kết quay về Lớp học.
Changed: Breadcrumb của route bị chặn dùng tiêu đề 403. Tab trình duyệt lấy tiêu đề cụ thể của trang lỗi. Lab chưa biết tên hiện “Đang tải lab” trong lúc tải và breadcrumb chỉ hiện liên kết Lớp học. Lab có tiêu đề riêng cho 403, 404 và lỗi tải khác. Thêm vùng hành động vào `ProblemAlert` để hiện “Thử lại” bên dưới thông báo.
By hand: Codex chụp 16 PNG 1366×768 trước và sau ở hai theme trên cùng fixture audit, base `4eacb0a`. Bấm “Thử lại” trong cả hai theme và kiểm trình duyệt gửi thêm yêu cầu chi tiết lab. CSP ghi 0 vi phạm trên 403, 404, 503 và đang tải. Đóng Chrome, fixture và preview cổng 4330–4332.
Checks: Web `npm run lint`, `npm run typecheck`, `npm run build -- --outDir node_modules/.cache/leetkob-t13-ui` và `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0`) exit 0. Chunk chính 494,69 kB. `npm test` exit 1 với 102/103 test đạt do timeout 5 giây của ca “TA tạo lab: đổi giờ Việt Nam sang UTC…” trong `tests/ta-admin.test.tsx`. `npm test -- --testTimeout=15000` exit 0, đạt 103/103. Root `npx prettier --check` trên các file văn bản đổi và `git diff --check` exit 0. Xem [ảnh trước/sau](README.md#11122026--batch-8-lỗi-và-đang-tải).

## 2026-12-11 — API cho sidebar và trang chủ sinh viên

- OpenAI Codex triển khai phần API của T02/T03 trên nền `a2d325f43cf197b536f4658470ee15eee52857f5`, theo [phản hồi của Vỹ](https://github.com/2609-AWAD-23-3/leetkob/issues/69#issuecomment-7616263211).
- Dùng `GET /classes/{classId}/labs` để trả `publishedAt` và `mine` của chính sinh viên. Mỗi lớp dùng một truy vấn PostgreSQL cho danh sách lab và phần tóm tắt. Dữ liệu lớp trả danh sách TA gồm ID và tên hiển thị. Contract và OpenAPI cập nhật cùng mã nguồn.
- Lượt test đầu bắt assertion tích hợp web cũ thiếu trường `tas`. Đã cập nhật assertion theo contract và kiểm tra thêm thời điểm Publish, bài được tính, điểm và số khiếu nại qua API thật.
- `npm test` exit 0 với 739 test đạt, 4 suite PostgreSQL chạy riêng. Web có 81 test đạt. Lint, type-check, format-check và `git diff --check` đều exit 0. Các test dùng fixture local và kết quả chấm giả lập.
- `node scripts/test-db.mjs` exit 0 với 169 test trên PostgreSQL 17 local, gồm đối chiếu bài được tính và điểm trước Publish, sau Publish, sau khiếu nại và sau chỉnh điểm.
- Ngày 12/12, cập nhật nhánh theo `develop` tại `80d3f6541d56cc86549e6cbba161aa1d97389e05` sau khi merge PR #147. Giải conflict để API tổng hợp của T13 dùng cùng cách tính điểm với T05 và giữ các thao tác gia hạn. `npm test` exit 0 với 744 test đạt và 4 suite PostgreSQL được bỏ qua mặc định. Sáu test PostgreSQL tập trung đạt. Web lint, build và 108 test web, root lint, type-check, format-check và `git diff --check` đều exit 0.

## 2026-12-12 — Kiểm thử bộ lọc bài nộp theo sinh viên

OpenAI Codex bổ sung ca hồi quy theo [review của Vỹ](https://github.com/2609-AWAD-23-3/leetkob/pull/148#pullrequestreview-6303697177) trên nền `b10224aeda5d13174511d1606e59709a180bd5da`. Fixture đầu bị hai store từ chối vì bài AC thiếu verdict cho các ràng buộc. Đã bổ sung hai verdict `pass` và dùng clock cố định để sinh viên thứ hai nộp sau và vẫn ở trạng thái chờ chấm.

Sau khi build, chạy `node --test --test-name-pattern='class lab summaries keep the latest attempt scoped' tests/unit/mark-store.test.mjs tests/integration/postgres-store.test.mjs` với PostgreSQL 17 local. Hai store đều pass. Bỏ tạm riêng `s.student_id = $2` ở truy vấn `latest` trong bản build PostgreSQL làm test exit 1. Sinh viên thứ nhất nhận nhầm `queued` và verdict `null` thay cho `judged` và `AC`. Khôi phục bản build và chạy lại đạt 2/2.

Lint, type-check, format-check và `git diff --check` exit 0. `npm test` đạt 745 test và bỏ qua 4 suite PostgreSQL theo mặc định. Chạy riêng nhóm `postgres marks` đạt 14/14.

## 2026-12-12 — Redesign 12/2026, tám vòng reviewer chỉ xem ảnh

Tool: Claude Code, model Claude Opus 5.5 (`claude-opus-5-5`), làm worker qua Orca. Mỗi vòng một subagent reviewer mới, chỉ nhận 92 ảnh và rubric, không nhận code, ý định hay review trước. Lead điều phối qua Orca.
Asked for: Làm lại giao diện sinh viên cho chỉn chu, dễ đọc lâu và bớt màu mè. Lặp tới khi mọi tiêu chí của mọi màn đạt từ 4 trở lên, hoặc giải thích bằng văn bản. Không đổi API, contract, route hay hành vi. Font mới phải OFL, có tiếng Việt và tự host.
Kept: Component shadcn/Radix, route, lời gọi API, toast lỗi vào lớp, nền hạt và viền chuyển màu ở đăng nhập, nút Nộp bài không khả dụng có lý do ở lab đã đóng. Màn của Vượng không bố cục lại.
Changed:
- Token nền, chữ và nhãn pha.
- JetBrains Mono cho mã và mốc giờ.
- Trang Lớp học:
  - nhóm theo pha;
  - thẻ “Hạn gần nhất” đứng đầu nhóm Đang mở;
  - hai cột từ 1800 px.
- Trang lab:
  - dải thông tin `dl`;
  - điểm đã công bố lên cột chính;
  - cột bài nộp dính khi cuộn;
  - “Nộp bài đầu tiên” trong trạng thái rỗng.
- Lỗi dùng chung `ErrorPanel` + `ProblemAlert` có nút bên trong.
- Khung xương khi tải lab.
- Sidebar có vệt mờ ở đáy và tự cuộn tới lab đang xem.
- Hộp nộp bài có tên lab và hạn. Hộp khiếu nại có mã và số điểm trừ.
- Chi tiết ở [README thiết kế](../../../design/pa05-t13/README.md#redesign-122026-chỉn-chu-dễ-đọc-lâu-không-màu-mè).
Rejected:
- Cột 1160 px canh giữa: lead yêu cầu bám sidebar.
- Bốn ô đếm: lặp tiêu đề nhóm và sidebar.
- Banner sắp hết hạn ở trang lab: lặp nhãn và ô Hạn nộp.
- Nhãn Đang mở trung tính ở vòng 5: vòng 6 chấm 3 giây thấp hơn, nên đổi sang xanh lá nhạt.
- Viền gạch cho nút không khả dụng ở vòng 6: vòng 7 đọc thành vùng thả tệp.
- Không tô màu cú pháp, không canh giữa form một thẻ, không đổi viền đăng nhập. Lý do: ngoài phạm vi, trái quyết định bám sidebar, hoặc đã được Vỹ duyệt.
By hand:
- Ảnh chụp bắt được một lỗi thật. `cn()` dùng tailwind-merge mặc định coi `text-stat` và `text-phase-closing-foreground` là cùng nhóm `text-*`, nên bỏ mất cỡ chữ của số đếm. Đã sửa bằng `extendTailwindMerge` khai báo các cỡ chữ riêng.
- Test bắt lỗi thứ hai. Sidebar dùng `scrollIntoView` để hiện lab đang xem, nhưng lệnh này kéo cả trang, nên ca “student nộp bài…” trượt. Đã đổi sang chỉ cuộn vùng `nav` của sidebar.
- CDP `CSS.getPlatformFontsForNode` cho thấy reviewer vòng 3 nói sai về font Courier: Chrome đã vẽ IBM Plex Mono. Font mono vẫn được đổi vì nét chân slab.
Test đổi kỳ vọng, đều do cấu trúc hoặc chữ đổi có chủ đích:
- nhãn badge đặc;
- vùng “Hạn gần nhất” thay “Tóm tắt”;
- breadcrumb 404 có “Không tìm thấy”;
- trạng thái rỗng nằm trong card;
- nút không khả dụng nền trong suốt.
Điểm theo vòng ở các file `redesign-review-round-1..8.md`. Vòng 8:
- các màn lab đạt 4–5 ở hầu hết tiêu chí;
- còn 2 ở mục rộng 2560 của form một thẻ, lỗi, đang tải và lab công bố không nộp;
- còn 2 ở màu và nhất quán của 404 và lỗi mạng.
Checks: Web `npm run lint`, `npm run typecheck`, `npm run build` và `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0`) exit 0. `npx vitest run --testTimeout=15000` đạt 103/103. Root `npx prettier --check` trên các file đổi và `git diff --check` exit 0. Ảnh chụp bằng Chrome headless trên fixture loopback 4321/4325, không dùng tài khoản thật. Xem [ảnh trước/sau](screens/README.md#redesign-122026).

## 2026-12-12 — Vòng 9, thẻ hạn gần nhất và hộp bài nộp

Tool: OpenAI Codex CLI làm worker qua Orca theo góp ý của Vỹ khi thử bản local.
Rejected: TypeScript bắt lỗi vì truy vấn theo role có thêm tùy chọn `exact`, trong khi tên dạng chuỗi đã khớp chính xác. Vitest cũng phát hiện lần đầu tôi đổi cấu trúc cuộn của mọi `CodeView` và hai test danh sách vẫn đọc toàn bộ chữ trong link. Tôi giữ cấu trúc cuộn cũ cho `CodeView` không có header và kiểm thứ tự link bằng tên trợ năng.
By hand: Codex bấm góc thẻ, dùng Tab để hiện viền focus, rồi cuộn giữa bài nộp dài ở 1366×768 trên fixture sáng và tối. Header và vùng mã có cùng mép trái/phải, sát nhau ở viền dưới 1 px, với hai thanh cuộn trong khung. [Thẻ khi nhận focus](screens/r9-han-gan-nhat-sau-sang.png) · [Hộp đã cuộn ở theme tối](screens/r9-hop-code-sau-toi.png).

## 2026-12-12 — Vòng 9, thẻ điểm, trang lỗi, bảng Giao diện và theme tối

Tool: Claude Code (Opus) làm worker qua Orca, mục 3–5 của task vòng 9. Mỗi vòng dùng một subagent reviewer mới, chỉ nhận ảnh và rubric.
Asked for: sửa theo góp ý của Vỹ sau khi bấm thử bản local.
- Thẻ điểm và khiếu nại đọc khó.
- Trang lỗi có khối đỏ, lệch trái.
- Sidebar có ba nút hiển thị rời nhau.
- Theme tối quá đen, lớp không rõ.
Mục 1–2 là của Codex, ghi ở entry riêng.
Kept:
- **`ScoreReceipt`:**
  - mã `C1`/`C2` dạng chip;
  - điểm gốc và khoản trừ 18 px, khoản trừ màu lỗi;
  - khoản đã gỡ gạch cả “−3”, chip “đã gỡ” đứng trước.
- **Thẻ Điểm (`marks-panel`):**
  - luồng khiếu nại thụt lề, ghi “Khiếu nại của bạn” / “Phản hồi của …”;
  - “Lịch sử điểm” là tiêu đề mục, dạng dòng thời gian;
  - liên kết “Xem trong bài nộp”.
- **`ErrorScreen` mới:**
  - minh hoạ SVG tự vẽ, logo buồn thay chữ số 0;
  - một câu kèm slug, nút chính và nút phụ;
  - dùng ở 404, 403, lỗi mạng và máy chủ, lỗi lab, lớp không tồn tại.
  - `ProblemAlert` của bảng TA giữ nguyên, chỉ thêm `problemHint`.
- **Bảng Giao diện thay ba nút ở sidebar:**
  - năm chủ đề;
  - phông Sans/Serif/Mono có mẫu tiếng Việt;
  - cỡ Nhỏ/Vừa/Lớn/Rất lớn, khoảng cách chữ;
  - công tắc nền động;
  - Đặt lại.
  - Lưu ở localStorage. Lần đầu theo `prefers-color-scheme` và `prefers-reduced-motion`.
- **Theme:**
  - theme tối làm lại;
  - thêm Giấy, Đêm xanh, Tương phản cao;
  - `contrast-check.mjs` kiểm cả năm theme.
Changed:
- **`ScoreReceipt` dùng chung với màn chấm của TA:** màn TA cũng nhận chip mã ràng buộc, cỡ số 18 px và cách hiện khoản đã gỡ.
- **`DeductionBadge` (khiếu nại TA, tab đề TA):** đổi từ nền xám sang nền lỗi nhạt.
- Chỉ đổi kiểu chữ, màu và nhãn; không đổi bố cục TA.
Rejected:
- Vòng 9, 10, 11 và 12 chấm lần lượt (xem `redesign-review-round-9.md` đến `round-12.md`).
- Thẻ Ràng buộc dùng chip đỏ ở vòng 10: vòng 11 đọc thành điểm đã bị trừ, nên đổi sang chip trung tính. `DeductionBadge` giữ màu đỏ vì test thiết kế và màn TA dùng nó cho khoản trừ thật.
- Lưới 3+2 rồi lưới 5 cột cho chủ đề: chữ “Tương phản cao” xuống dòng và ô quá chật, nên đổi sang danh sách.
- Thay số trong minh hoạ bằng chữ viền: viền glyph tự chồng tạo nét thừa bên trong.
- Các góp ý ngoài phạm vi mục 3–5 không làm:
  - hộp code (của Codex);
  - thẻ hạn gần nhất;
  - hàng bài nộp;
  - sidebar cuộn;
  - breadcrumb “Lab” khi lỗi.
By hand:
- **Màu theme:** tự sinh bằng OKLCH rồi chỉnh tới khi contrast-check `fail=0`. Các mức chỉnh:
  - card tối và Đêm xanh lên một bậc;
  - viền nhấn và success của theme tối lên một bậc;
  - màu chip “Chưa công bố” của theme tối lên neutral-5.
- **Lỗi của chính công cụ chụp:** ảnh bảng Giao diện cho thấy trang bị cuộn. Nguyên nhân là `scrollIntoView({block:'center'})` trong script chụp, không phải app. Đã sửa script; vẫn chặn focus tự cuộn khi mở bảng.
- **Số trong điểm:** `tabular-nums` của app ánh xạ sang font mono nên “−3” thành “—3”. Đã thêm lớp `.score-number` dùng sans với số đều cột.
- **Lệnh thay chuỗi không khớp sau Prettier:** cỡ tên người khiếu nại ở vòng 11 không đổi. Reviewer vòng 12 chỉ ra; đã sửa sau vòng 12.
Test đổi kỳ vọng, đều do cấu trúc hoặc chữ đổi có chủ đích (`web/tests/app.test.tsx`):
- ca “theme và Aa” thay bằng ca bảng Giao diện: chọn Tối/Serif, dựng lại app, rồi Đêm xanh, Giấy, Sans và tắt nền động;
- sidebar có nút “Giao diện” thay “Hiển thị”;
- ca cỡ chữ mở bảng bằng Enter, chọn bằng Space;
- appearance giả của Ctrl K thêm trường mới.
Điểm vòng 12, vòng cuối:
- **Đạt ≥3,5 ở mọi tiêu chí:**
  - trang chủ;
  - lab đang mở;
  - theme Sáng, Tối, Đêm xanh.
- **Trang lỗi:** 4 ở mọi tiêu chí, trừ Nhất quán 3 (icon nút; đã sửa sau vòng 12).
- **Thẻ điểm:** Cỡ chữ 3 và Nhất quán 3, vì ngày mono nằm trong câu và tên người khiếu nại khác cỡ (đã sửa phần tên).
- **Bảng Giao diện:** 3,5.
- **Theme Giấy và Tương phản cao:** Cá tính 3, Màu 3,5.
Checks:
- Trong `web/`, exit 0:
  - `npm run lint`;
  - `npm run typecheck`;
  - `npm run build`;
  - `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0` cho light, dark, paper, navy, contrast).
- `npx vitest run --testTimeout=15000` đạt 104/104.
- Ảnh chụp bằng Chrome headless trên fixture loopback 4321/4325, không dùng tài khoản thật. [Ảnh vòng 9](screens/README.md#vòng-9-thẻ-điểm-trang-lỗi-bảng-giao-diện-và-theme-mới).

## 2026-12-12 — Vòng 10, tooltip verdict và thanh cuộn

Tool: OpenAI Codex CLI làm worker qua Orca theo góp ý của Vỹ khi thử bản local.
Rejected: Lượt Vitest đầu kỳ vọng Tooltip biến mất tức thì khi rời chuột, dù Radix giữ vùng di chuyển sang tooltip. Tôi chuyển ca đó sang kiểm đóng bằng Escape, vẫn kiểm mở bằng hover và Tab. Lượt chụp đầu đo trang dài trước khi danh sách lab hiện. Tôi chờ danh sách rồi mới so kích thước.
By hand: Codex kiểm sáu verdict trong contract, thử rê AC và Tab tới t1 trong hộp bài nộp. Đo ở 1366×768 trên cả năm theme với fixture loopback. Mép trang và vùng trong sidebar giữ nguyên khi trang đổi độ dài, nhóm “Đã đóng” đóng mở và hộp bài nộp mở. Con trượt của theme Tương phản cao đạt tối thiểu 9,90:1 trên các nền đã đo. Chrome dùng con trượt 8 px; nhánh CSS Firefox chưa kiểm trên trình duyệt thật. [Ảnh vòng 10](screens/README.md#vòng-10--tooltip-verdict-và-thanh-cuộn).

## 2026-12-12 — Vòng 10, Giấy mặc định và nền động toàn app

Tool: Claude Code (Opus) làm worker qua Orca theo góp ý của Vỹ sau khi bấm thử vòng 9:

- Giấy là theme mặc định và cần bản sắc riêng;
- nút “Nền động” phải có tác dụng ở mọi trang.

Mỗi vòng dùng một subagent reviewer mới, chỉ nhận ảnh và rubric. Phần tooltip verdict và thanh cuộn của Codex ghi ở entry riêng.

Kept:

- **Lần đầu mở app:** máy sáng dùng Giấy, máy tối dùng Tối, ở cả `getTheme()` và `public/appearance.js`. Ctrl K đổi giữa Giấy và Tối.
- **Token Giấy:** kem, mực nâu đen, sidebar kraft, viền ấm, mép card như giấy bìa, chip ấm. Tiêu đề trang Fraunces khi chọn Sans.
- **`AppBackground`:**
  - lớp hạt `fixed` ở z âm sau app shell, dùng lại `Particles` của trang đăng nhập;
  - thông số theo token `--particle*` của từng theme;
  - trang lab mờ hơn, ẩn khi in;
  - `Particles` dừng vòng lặp khi tab ẩn;
  - tắt thì không mount canvas.
- **Bảng Giao diện:** mô tả công tắc thành “Hạt chuyển động mờ sau nền mọi trang.”

Rejected:

- **Luôn dùng Giấy, kể cả máy tối:** người đặt chế độ tối thường dùng app ban đêm, trang kem sáng sẽ chói. Giữ nhánh Tối.
- **Hạt nâu 1–2 px ở Giấy (vòng 13):** reviewer đọc thành chấm bụi trên giấy, Màu và Nhất quán 2. Vòng 14 đổi sang ít hạt, to và mềm hơn.
- **Đặt kiểu nền hạt trong `index.css`:** file đang do Codex sửa. Kiểu được viết bằng class Tailwind trong component và token trong `tokens.css`.
- **Đổi kỳ vọng màu của `DeductionBadge` cho khớp góp ý:** không làm, badge vẫn đỏ cho khoản trừ thật.

By hand:

- **Đo khung hình** bằng Chrome headless ở 2560×1440, theme Giấy có blur:
  - khung chậm nhất 15 ms ở trang chủ, 10 ms ở trang lab;
  - tắt nền động thì 0 canvas.
- **Vòng focus của Giấy:** contrast-check bắt vòng focus Giấy trượt 3:1 (2,82) sau khi sidebar đậm hơn. Đã đổi `--c-ring` của Giấy.
- **Test nền động:** test đầu tiên kiểm `requestAnimationFrame` không được gọi lần nào nhưng thư viện UI xin một khung hình lẻ. Đã đổi sang kiểm số lần gọi không tăng khi tắt và tăng khi bật.
- **Kiểm test có bắt lỗi thật:** đã thử xoá điều kiện `!reduced`; test trượt.

Test thêm (`web/tests/app.test.tsx`), không đổi kỳ vọng cũ:

- lần đầu mở app chọn Giấy (máy sáng) hoặc Tối (máy tối), trước và sau khi React chạy;
- nền động: bật có canvas và vòng lặp; tắt không có canvas và không lặp khung hình.

Điểm vòng 14, vòng cuối:

- **Theme Giấy:** 4 ở mọi tiêu chí, trừ Nhất quán 3.
- **Trang chủ:** 4, Hoàn thiện 3.
- **404:** 4–5.
- **Đêm xanh có hạt:** 4, Cá tính 3.
- **Tối có hạt:** 3–4.
- **Nền hạt:** Hoàn thiện 2, Cá tính 2. Ảnh tĩnh vẫn đọc thành chấm. Reviewer đề xuất vân giấy tĩnh hoặc tắt mặc định ở Giấy; cần Vỹ chọn.
- **Lab và thẻ điểm:** 3–4, phần lớn do hàng bài nộp, chip verdict và khoản trừ, nằm ngoài phần này.

Checks:

- Trong `web/`, exit 0:
  - `npm run lint`;
  - `npm run typecheck`;
  - `npm run build`;
  - `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0`).
- `npx vitest run --testTimeout=15000` đạt 108/108.
- Ảnh chụp trên fixture loopback 4321/4325. [Ảnh vòng 10](screens/README.md#vòng-10-giấy-mặc-định-và-nền-động-toàn-app).

## 2026-12-12 — Vòng 11, nền động đổi sang mảng màu trôi

Tool: Claude Code (Opus) làm worker qua Orca. Vỹ thấy nền hạt toàn app của vòng 10 gần như không nhìn thấy, nên chọn “mảng màu trôi” kiểu cực quang. Mỗi vòng review dùng một subagent mới, chỉ nhận ảnh và rubric.

Kept:

- **`AppBackground`:** ba mảng `radial-gradient` lớn, chỉ animate `transform` bằng CSS (`alternate`, cả vòng 36–48 giây).
- **Token mới:** `--aurora-1..3`, `--aurora-opacity`, `--aurora-1-strength`, chỉ trỏ tới màu đã có. `--particle*` đã xoá.
- **Tương phản cao:** tắt hẳn.
- **Trang lab:** 65% độ đậm.
- **Tắt, giảm chuyển động, in:** tắt công tắc hoặc `prefers-reduced-motion` thì không render; ẩn khi in.
- **Trang đăng nhập:** giữ nền hạt.

Rejected:

- **`filter: blur` trên mảng màu:** tốn GPU ở 2560; dùng gradient tỏa mềm thay.
- **Mòng két trên Giấy:** vòng 15 đọc thành vệt xám rêu, đổi sang vàng nhạt.
- **Quãng đi 22–32vw của vòng 15:** reviewer không thấy chuyển động.
- **Làm header nền đặc theo vòng 16:** ngoài phạm vi, chưa được review. Đã sửa mô tả cho đúng là header trong suốt.

By hand:

- **Đo bằng CDP:** vòng 15 mỗi mảng chỉ dời 60–80 px trong 6 giây, animation vẫn `running`. Đã tăng quãng đi lên 120–240 px.
- **Khung hình:** đo Chrome headless ở 2560×1440, khung chậm nhất 6–10 ms.
- **Test bắt lỗi thật:** đã thử xoá điều kiện giảm chuyển động; hai test trượt.

Test (`web/tests/app.test.tsx`):

- ca nền động bật/tắt viết lại cho lớp aurora: bật có ba mảng, tắt không render;
- thêm ca hệ thống giảm chuyển động thì không render dù đã lưu bật.

Điểm vòng 16, vòng cuối, “nhìn thấy được nhưng không phân tâm”:

- Giấy 3, Tối 4, Đêm xanh 3–4. Dễ đọc 4–5.
- **Còn mở:**
  - mảng sát mép cửa sổ;
  - header trong suốt;
  - Giấy vẫn nhạt;
  - Tối pha nâu với mòng két;
  - chip đếm của Đêm xanh lẫn vào mảng sáng.

Checks:

- Trong `web/`, exit 0:
  - `npm run lint`;
  - `npm run typecheck`;
  - `npm run build`;
  - `node ../docs/design/pa05-t13/contrast-check.mjs` (`fail=0`).
- `npx vitest run --testTimeout=15000` đạt 109/109.
- Prettier trên file đổi và `git diff --check` exit 0.

## 2026-12-13 — Vòng 12, trạng thái lab cá nhân và TA phụ trách

Tool: OpenAI Codex CLI làm worker qua Orca. Nguồn là API #148 theo đề xuất của Vỹ trên #69, đối chiếu hợp đồng labs, classes và OpenAPI.
Changed: Catalog truyền `mine`, `publishedAt` và `tas` tới các màn sinh viên. Sidebar gộp verdict hoặc điểm và khiếu nại vào tooltip của dòng lab. Trang đầu và trang lớp hiện chip cạnh tên lab, điểm 0 vẫn hiện. Cả fixture preview và fixture audit đều trả trạng thái theo người gọi.
Rejected: Ảnh đầu chỉ có chấm ở cạnh điểm trong danh sách chính, cần rê chuột mới biết ý nghĩa. Tôi thêm số khiếu nại đang chờ ngay cạnh điểm và giữ chấm gọn trong sidebar. Lần đo request qua Vite dev đếm hai lượt do StrictMode. Tôi đo lại bằng bản production.
By hand: Codex xem trang đầu, sidebar và trang lớp ở Giấy và Tối, 1366×768. Khi mở trang đầu và chuyển sang lớp, Chrome ghi một request danh sách lab cho mỗi lớp và không gọi API theo từng lab. Kiểm fixture bằng sinh viên A, sinh viên B và TA. [Ảnh và điểm tự review](screens/README.md#vòng-12--trạng-thái-lab-và-ta-phụ-trách).
Checks: Lint, typecheck, build, Prettier, contrast (`fail=0`) và `git diff --check` exit 0. Vite cảnh báo chunk chính 510,56 kB, sau gzip 161,90 kB. `npx vitest run --testTimeout=15000` exit 1 với 114/115 test đạt. Ca đã biết “TA xác nhận gia hạn theo giờ Việt Nam” không tìm thấy nút “Gia hạn” khi chạy local. Diff của file test TA chỉ bổ sung `tas` cho fixture kiểu `ClassInfo`. Các server kiểm thử đã dừng.

## 2026-12-13 — Đồng bộ trạng thái lab ở sidebar

Tool: OpenAI Codex CLI làm worker qua Orca theo [review của Phúc trên PR #149](https://github.com/2609-AWAD-23-3/leetkob/pull/149#pullrequestreview-6314726120).
Changed: SSE `submission`, `published`, `mark` và khiếu nại thành công báo catalog tải lại danh sách đúng lớp. Catalog gom các tín hiệu đến trong 150 ms vào một lượt tải và giữ danh sách cũ đến khi có phản hồi. Snapshot đầu không tải thêm catalog.
Rejected: Typecheck phát hiện ca kết nối lại vẫn gọi chữ ký cũ của `useHistory`. Tôi cập nhật cách gọi và giữ nguyên các kỳ vọng về backoff và 401.
By hand: Trước bản sửa, test gom sự kiện thiếu lần tải danh sách và test Publish không thấy điểm trong sidebar. Sau khi nối lại catalog, Vitest xác nhận sidebar lên AC, trang Lớp học dùng kết quả đã làm mới, và sidebar hiện số khiếu nại sau khi gửi thành công. Lint, typecheck, build, Prettier và `git diff --check` exit 0. Build cảnh báo chunk chính 510,95 kB. `npx vitest run --testTimeout=15000` exit 1 với 115/116 test đạt. Chỉ ca gia hạn TA đã biết còn lỗi local.

## 2026-12-13 — Phục hồi trạng thái lab sau khi lỡ SSE

Tool: OpenAI Codex CLI làm worker qua Orca, theo [review vòng 2 của Phúc trên PR #149](https://github.com/2609-AWAD-23-3/leetkob/pull/149#pullrequestreview-6317568870).
Changed: Snapshot phục hồi báo tải lại danh sách đúng lớp qua cơ chế gom 150 ms, kể cả khi listener của server phục hồi trên stream đang mở. Trang Lớp học và trang lớp giữ danh sách đang hiện trong lúc tải nền khi mở trang hoặc khi tab hiện lại.
Rejected: Tải ngay khi vừa nhận danh sách. Lượt kiểm tra khi quay về sớm chờ hết cửa sổ 3 giây và dùng lượt tải đã chạy nếu SSE hoặc thao tác thử lại đã khởi động một request mới.
By hand: Codex chạy 5 ca hồi quy với test mới trên mã gốc `4ddf2ad`, kết quả 5 ca đỏ (exit 1). Trên bản sửa, `npx vitest run --testTimeout=15000` đạt 121/121 cả khi để mặc định và khi đặt `TZ=Asia/Ho_Chi_Minh` (exit 0). Dùng Node `24.22.1`. `npm run lint`, `npm run typecheck`, `npm run build` trong `web/`, Prettier trên các file web đổi và `git diff --check` exit 0. Build cảnh báo chunk chính 511,43 kB. `npm run format-check` ở repo root exit 1 do sáu file `prototype/` ngoài phạm vi.

## 2026-12-13 — Giữ danh sách lab khi cập nhật nền lỗi

Tool: OpenAI Codex CLI làm worker qua Orca theo [mục P3 trong review của Phúc trên PR #149](https://github.com/2609-AWAD-23-3/leetkob/pull/149#pullrequestreview-6318303457), trên mã gốc `d87dea4`.
Changed: Catalog giữ danh sách gần nhất khi tải nền hoặc thử lại gặp lỗi. Trang Lớp học và trang lớp hiện thông báo gọn có tên lớp và nút **Thử lại** gọi `retryLabs`. Lượt tải thành công cập nhật danh sách và bỏ thông báo. Lỗi ở lượt đầu vẫn hiện khung lỗi.
Rejected: Hai test mới ban đầu lấy vùng `main` trước khi phiên đăng nhập tải xong. Codex sửa setup để chờ tiêu đề **Lớp học** rồi mới kiểm nội dung.
By hand: Trên mã gốc, ca 503 khi tab hiện lại trượt vì mất link lab trong sidebar, còn ca lỗi lần đầu đạt (exit 1 chung). Sau bản sửa, ca hồi quy kiểm danh sách ở cả hai nơi và đếm đúng ba request gồm lượt đầu, lượt tải nền và lượt thử lại. Với Node `24.22.1`, `npx vitest run --testTimeout=15000` đạt 123/123 ở cả hai lượt mặc định và `TZ=Asia/Ho_Chi_Minh` (exit 0). Lint, typecheck, build trong `web/`, Prettier trên các file web đổi và `git diff --check` exit 0. Build cảnh báo chunk chính 511,52 kB. `npm run format-check` ở repo root exit 1 do sáu file `prototype/` ngoài phạm vi.

## 2026-12-14 — Trạng thái hạn nộp nhất quán sau deadline

Tool: OpenAI Codex (`gpt-6.3-astra`, effort xhigh) làm worker qua Orca; lead Claude Code (`claude-opus-5-5`) review diff, xem ảnh và commit.
Asked for: sửa lỗi lượt walkthrough 2 ghi nhận: sau hạn, tab TA hiện "Đã đóng" nhưng dòng đếm vẫn ghi "còn dưới 1 phút"; review cũng thấy nút nộp của sinh viên có thể vẫn bật.
Changed:
- Nhãn, dòng gợi ý và nút nộp dùng chung `effectiveLabPhase`.
- Đồng hồ phút tự đánh thức đúng mốc hạn và khi quay lại tab.
- Sinh viên đọc lại lab khi chạm hạn.
- Sidebar và danh sách lớp không còn hiện thời gian còn lại khi lab đã đóng.
Rejected: chỉ sửa màn chi tiết. Test tái hiện cùng lỗi ở sidebar và danh sách lớp khi server đóng trước đồng hồ máy.
Checks:
- 4 test Vitest với fake timer (`TZ=Asia/Ho_Chi_Minh`) đỏ trên mã gốc, xanh sau khi sửa.
- Web 149 test pass.
- Ảnh fixture local sau hạn: TA và sinh viên đều hiện "Đã đóng" và "vừa đóng", nút "Nộp bài" bị khoá. Ảnh để ngoài repo.
