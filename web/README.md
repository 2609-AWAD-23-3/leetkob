# LeeTKOB Web

SPA React ở `/app/`. PA05-T13.2 cung cấp khung trang, phiên và bộ component. T04 nối luồng sinh viên từ đăng ký, vào lớp tới nộp bài, chấm trực tiếp, xem điểm và khiếu nại. T02 cung cấp API lớp và mã mời, T03 cung cấp API điểm và khiếu nại, T05 ghép các luồng TA và admin, T07 cung cấp `GET /version`.

## Chạy thử

Dùng Node.js 24.x (từ 24.22.1), npm 11.x. Chạy từ `web/` với `npm.cmd` nếu PowerShell yêu cầu.

```sh
npm ci --ignore-scripts
npm run build
npm run preview
```

Mở <http://127.0.0.1:4173/app/>. Dev dùng `npm run dev` và cổng 5173. Dev và preview chuyển API cùng origin ở gốc đến `http://127.0.0.1:3000`. Dùng backend theo README của repo hoặc chạy `node tests/preview-api.mjs` từ một terminal riêng. Fixture chỉ nghe trên loopback và có tài khoản `sinhvien.a`, `ta.lop1`, `admin` cùng mật khẩu giả `fixture-password`.

- Lab mẫu ở `/app/labs/dem-tu`. Các ID `empty`, `loading`, `error`, `expired` dùng để xem rỗng, đang tải, lỗi và 401. Fixture có thể chuyển phiên bản bằng `/fixture/version/unknown` và `/fixture/version/known` trên cổng 3000.
- Gallery ở `/app/_ui` trên dev, có ví dụ bảng, quyết định TA và lab có điểm. Bản kiểm `npm run preview:csp` mở app và gallery trên cổng 4174 với CSP `default-src 'self'`. Thử Ctrl K, đổi font/theme, hộp xác nhận và toast. Bản production chỉ đăng ký route người dùng.
- Kiểm ở `web/` bằng `npm run lint`, `npm run typecheck`, `npm test` và `npm run build`. Chạy `npm run format-check` từ gốc repo.

### Thử luồng sinh viên T04

- Đăng ký tại `/app/register`, đăng nhập và mở “Vào lớp”. Fixture nhận `ABCD2345` hoặc `EFGH6789`. Chọn lớp rồi chọn lab.
- Ở lab “Đếm từ”, nộp code qua ô dán hoặc tệp `.cpp` và giữ nguyên trang. Fixture tự chuyển `queued` → `judging` → `judged`. Mở “Xem bài” để xem verdict từng test.
- Để hiện điểm, gửi `POST /fixture/labs/dem-tu/publish` tới fixture ở cổng 3000. Fixture trả khoản trừ C1 cho bài có `std::map` và C2 cho bài có `std::unordered_map`. Gửi khiếu nại từ khoản trừ, lấy ID từ phản hồi POST trong Network rồi gửi `POST /fixture/appeals/<id>/accepted` hoặc `…/rejected`. Trang tự tải lại điểm và trạng thái khiếu nại.
- Để thử hết hạn, gọi `POST /fixture/labs/dem-tu/expire-appeals` sau Publish rồi gửi khiếu nại cho một khoản trừ chưa khiếu nại. Các đường dẫn `/fixture/*` chỉ có ở fixture loopback. Backend thật phục vụ vào lớp qua T02 và điểm, khiếu nại qua T03. [Ảnh walkthrough](../docs/evidence/PA05/T04/screens/README.md)

Khi deploy, phục vụ file tĩnh tại `/app/`, fallback route SPA về `/app/index.html` và giữ đường dẫn API ở gốc.

## Kiến trúc

| Thư mục           | Trách nhiệm                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------- |
| `src/app/`        | Entry, phiên, route config theo role, sidebar, thanh trên, phiên bản và registry Ctrl K. |
| `src/theme/`      | Token Stone v2, font và provider tuỳ chọn hiển thị.                                      |
| `src/ui/`         | Primitive dùng chung theo shadcn/Radix và Magic UI.                                      |
| `src/components/` | Thành phần hiển thị nhận props, bảng, nhãn trạng thái, điểm, toast và xác nhận.          |
| `src/api/`        | Client HTTP duy nhất, DTO, tải tài nguyên và catalog lớp/lab dùng chung.                 |
| `src/features/`   | Trang và dữ liệu riêng của đăng nhập, lớp, lab, lỗi, gallery dev.                        |
| `src/lib/`        | Tiện ích thuần như định dạng số, giờ và `cn()`.                                          |

Router lấy trang, quyền hiển thị và mục menu từ `src/app/route-config.tsx`. Thêm một feature rồi đăng ký một mục route và metadata menu tại đây. Frontend kiểm role khi điều hướng. API kiểm quyền và phạm vi dữ liệu. `api/catalog.tsx` đọc lớp và lab qua client chung để sidebar, palette và trang lớp dùng cùng dữ liệu. Tách việc tải dữ liệu ở feature khỏi component hiển thị. `ConfirmDialog` nhận `getProblem={asProblem}` để hiển thị lỗi API của thao tác.

`ui/` chỉ dùng primitive và tiện ích. `components/` có thể dùng thành phần cùng lớp, `ui/`, `theme/`, `lib/` và kiểu API. Các feature chia sẻ qua API, component hoặc tiện ích. `tests/design-system.test.tsx` kiểm chiều import. `useAppearance()`, `useSession()`, `useToast()` và `usePaletteItems()` nối các provider tương ứng.

Ctrl K hoặc ⌘K tìm trong lớp, lab và dữ liệu đã tải. Đăng ký mục T04/T05 bằng `usePaletteItems(items)` từ `@/app/command-palette`, dưới shell. Mỗi mục gồm `id`, `group`, `label`, `to` tương đối với basename, và có thể có `meta`, `keywords`, `icon`. Giữ mảng ổn định theo dữ liệu và chỉ đăng ký mục người dùng được phép đọc. Registry gỡ mục khi trang rời cây React.

Khi chưa biết tài nguyên có dữ liệu, dùng `Loading` dưới tiêu đề ổn định. Chỉ báo hiện sau 180 ms và bỏ qua các lần tải nhanh. Khi biết dữ liệu rỗng, dựng ngay `EmptyState`. `Table` giữ các hàng đã có khi tải thêm.

Nút đang xử lý giữ màu biến thể và hiện spinner. Nút giữ chỗ dùng `UnavailableAction` dưới `PageHeader` để có mô tả khi focus bằng bàn phím.

## Quy tắc UI và UX

Áp dụng cho các màn T05 và T10 theo [plan PA05 mục 2a](https://github.com/2609-AWAD-23-3/leetkob/blob/docs/pa05-t01-contracts/docs/plans/PA05.md#2a-người-chốt-nền-móng-và-quy-tắc-chung).

- Viết ít chữ. Mỗi trang có một tiêu đề ngắn, nút dùng động từ như “Nộp bài”. Đặt duy nhất một hành động chính ở góc phải [PageHeader](src/components/layout.tsx).
- Dùng liên kết và nút để đi qua các bước từ trang đầu của role trong khoảng tối đa ba lần bấm. Người dùng chọn lớp, lab hoặc bài nộp trên giao diện và có thể sao chép ID khi cần tra cứu. [IdChip](src/components/status.tsx)
- Hiện lỗi tại nơi xảy ra với một câu tiếng Việt và slug do server trả về. Giữ lỗi trên trang hoặc trong hộp thoại để người dùng đọc và xử lý. Dành toast cho phản hồi thành công. [ProblemAlert](src/components/problem-alert.tsx)
- Yêu cầu xác nhận trước khi Publish, quyết định khiếu nại hoặc chỉnh điểm. [ConfirmDialog](src/components/confirm-dialog.tsx)
- Tự cập nhật trạng thái chấm, điểm sau Publish và kết quả khiếu nại. Sau khi reload, giữ phiên và URL hiện tại, rồi tải lại dữ liệu của trang. [Phiên](src/app/session.tsx) · [LiveStatus](src/components/status.tsx)
- Dùng nhãn tiếng Việt. Giữ nguyên `AC`, `WA`, `TLE`, `MLE`, `RE`, `CE`, `pass`, `violation`, `unsure` và “Publish”. Mã trạng thái chấm đi kèm nghĩa tiếng Việt. [Badge](src/components/badges.tsx)
- Hiện giờ `Asia/Ho_Chi_Minh` kèm `GMT+7`. Hạn nộp dùng `DeadlineHint` để hiện giờ tới phút và dòng tương đối cập nhật mỗi phút. Giờ công bố và hạn khiếu nại dùng `Timestamp precision="minute"`. Giữ giây ở giờ nộp bài. [DeadlineHint và Timestamp](src/components/status.tsx)
- Render văn bản của người dùng và model dưới dạng text. [CodeView](src/components/code-view.tsx) · [Reading](src/components/layout.tsx)
- Phân biệt đang tải, rỗng và lỗi từ hook chung. Giữ tiêu đề và khung trang ổn định. Dùng chỉ báo tải có trễ và hiện trạng thái trống khi API xác nhận. [useResource](src/api/use-resource.ts) · [Loading](src/components/status.tsx) · [EmptyState](src/components/layout.tsx)
- Kiểm quyền và điều kiện nghiệp vụ ở server, kể cả yêu cầu gửi trực tiếp. Ẩn nút hoặc giới hạn route chỉ phục vụ trải nghiệm người dùng. [Route config](src/app/route-config.tsx)
- Lấy màu, font, cỡ chữ và khoảng cách từ token. Dùng lại biến thể của bộ component để các màn có cùng cách hiển thị. [Token Stone v2](src/theme/tokens.css)

## Thêm trang mới

1. Tạo `src/features/<ten>/`. Dùng [trang lab](src/features/lab/lab.tsx) làm mẫu cho container lấy dữ liệu, xử lý trạng thái và ghép nội dung.
2. Khai báo DTO theo contract và dùng client [api](src/api/index.ts) với [useResource](src/api/use-resource.ts) để tải. Ghép từ [components](src/components/) và [ui](src/ui/). Đặt một hành động chính vào `PageHeader.action`.
3. Thêm `path`, `page` và `roles` trong [route-config.tsx](src/app/route-config.tsx). Tải trang bằng `lazy` để shell chỉ tải feature khi cần. Thêm `menu` khi trang cần hiện ở sidebar và `breadcrumb` khi trang cần nhãn riêng trên thanh trên. Nếu thiếu `breadcrumb`, shell dùng nhãn `menu` khi có.
4. Nếu trang có dữ liệu cần tìm nhanh, dùng [usePaletteItems](src/app/command-palette.tsx) để đăng ký mục đã tải, với ID ổn định và đường dẫn trong SPA.
5. Viết test cho quyền route, tải/rỗng/lỗi và hành động chính. Kiểm đường đi bằng chuột và bàn phím ở 1366×768. [Test app](tests/app.test.tsx)

Giữ import một chiều. Feature gọi `api/` và ghép `components/`, `ui/`. Các feature chia sẻ qua API, component hoặc `lib/`. Component dùng UI, tiện ích, theme và kiểu API. Primitive chỉ dùng tiện ích và các primitive khác. [Test ranh giới import](tests/design-system.test.tsx)

## Chỉnh màu và chữ

`src/theme/tokens.css` chứa bảng màu B Stone v2 riêng cho sáng và tối. Token `--c-*` là bảng màu, token ngữ nghĩa chỉ vai trò hiển thị, và các variant dùng token ngữ nghĩa qua CSS hoặc Tailwind. Bố cục bộ C dùng chung màu nhấn mòng két cho lớp và lab. [Bộ component](../docs/design/pa05-t13/components.md)

- Chỉnh chữ phụ qua `--c-muted-foreground`. Sáng dùng `#5e5a55`, tối dùng `#bebab4`.
- Nhãn pha lab dùng `--phase-open`, `--phase-closing`, `--phase-closed` và `--phase-draft`, mỗi token có `-foreground` tương ứng. Lam là đang mở, hổ phách là sắp hết hạn, xám là đã đóng, tím là nháp. Mòng két `--primary` chỉ dành cho hành động và liên kết.
- Cột nội dung rộng tối đa `--content-width` (1160 px) qua `.page-shell` và `.content-row`. Thân chữ `text-sm` là 15 px. Tiêu đề nhóm dùng `--section-title-size`, số trong ô tóm tắt dùng `--stat-size`.
- Chỉnh số trừ qua `--c-deduction` (sáng `#b42a27`, tối `#d27e74`). `--deduction` dùng trong ràng buộc và hoá đơn. Nút nguy hiểm dùng `--destructive`.
- Dùng `--border` cho đường phân cách, `--border-strong` cho viền card, nhãn trung tính và lớp nổi, `--input` cho viền ô nhập, `--border-hover` khi rê chuột và `--ring` khi focus. `--sidebar-group` dùng cho khung nút Hiển thị và ô Tìm kiếm.
- `--surface-raised` và `--surface-raised-hover` dùng cho lớp nổi và mục bên trong. `--surface-hover` và `--surface-active` tách trạng thái rê chuột và đang dùng. `--selected-bg` và `--selected-border` đánh dấu hàng bảng được chọn. `--secondary-hover` dùng cho nút phụ. Bóng theo theme qua `--shadow-card` và `--shadow-overlay`.
- Badge màu dùng `--success-border`, `--danger-border`, `--warning-border`, `--info-border` ở bậc 8. Radio quyết định đang chọn dùng `--success-solid` hoặc `--danger-solid` và foreground tương ứng. `--warning-solid` sẵn cho cảnh báo cần nền đặc. Badge “Chưa quyết định” luôn có chữ, icon và viền đứt.
- Đổi độ đậm thân và nhãn tại `--font-weight-body` và `--font-weight-label`. Plus Jakarta Sans mặc định và Serif dùng thân 400, nhãn 500. Khối `data-font='mono'` giữ thân 500, nhãn 600. Tiêu đề dùng 600, và `--title-optical-tracking` đặt khoảng cách chữ tiêu đề trang Sans ở −0,015 em.
- Đổi cỡ chữ toàn giao diện qua `--text-size` trong các khối `data-text-size`. Vừa, Lớn và Rất lớn lần lượt là 100%, 112,5% và 125%. Thang chữ dùng `rem`.
- Chỉnh `--text-letter-spacing` và `--text-word-spacing` trong các khối `data-text-spacing`. Khoảng cách ký tự mặc định theo font, mức Rộng thêm `0.035em`, mức Rất rộng thêm `0.07em`. Code view và ô dán mã giữ khoảng cách chuẩn của JetBrains Mono.
- Chỉnh chiều cao quang học bằng `--font-adjust-body` (x-height, mặc định 0.516) và `--font-adjust-heading` (cap-height, mặc định 0.698). `font-size-adjust` dùng hai tỷ lệ này khi `data-font` đổi họ chữ, kể cả Fraunces cho tiêu đề Serif. Mã và định danh giữ số đo của font mono.
- Chỉnh cỡ theo vai trò bằng `--title-size`, `--panel-title-size`, `--section-title-size`, `--table-label-size`, `--table-body-size` và `--reading-size`. Cả ba font dùng cùng thang cỡ. [Ảnh và số đo](../docs/evidence/PA05/T13/screens/README.md#chuẩn-hoá-cỡ-chữ-ba-font)
- Chạy `node ../docs/design/pa05-t13/contrast-check.mjs` sau khi đổi màu.

## Theme, font và CSP

Nút **Giao diện** ở chân sidebar mở một bảng gồm:

- **Chủ đề:** Giấy (mặc định), Sáng, Tối, Đêm xanh hoặc Tương phản cao, mỗi lựa chọn có ô xem trước.
- **Phông chữ:** Sans, Serif hoặc Mono, kèm mẫu chữ có dấu.
- **Cỡ chữ:** Nhỏ, Vừa, Lớn hoặc Rất lớn.
- **Khoảng cách chữ.**
- **Nền động:** bật hoặc tắt mảng màu trôi sau nền mọi trang của app, và nền hạt ở trang đăng nhập.

Lần đầu mở app, máy sáng dùng Giấy, máy đặt `prefers-color-scheme: dark` dùng Tối. Nền động mặc định tắt khi hệ thống bật `prefers-reduced-motion`.

Nền động của app (`AppBackground` trong `src/components/backgrounds.tsx`) là ba mảng màu lớn, mềm, trôi chậm (kiểu cực quang) trong lớp `fixed` ở z âm sau app shell:

- card và sidebar nền đặc che lên; header trong suốt nên mảng màu hiện qua;
- chỉ animate `transform` bằng CSS (`.aurora*` và `@keyframes aurora-1..3` trong `src/index.css`), không có vòng lặp JS;
- mỗi mảng đi tới rồi quay lại (`alternate`), một vòng 36–48 giây, nên lặp không giật;
- màu và độ đậm là token `--aurora-1..3`, `--aurora-opacity` và `--aurora-1-strength` trong `src/theme/tokens.css`, chỉ trỏ tới màu đã có của theme;
- trang lab dùng 65% độ đậm vì là trang đọc dài;
- Tương phản cao tắt hẳn vì mảng màu làm giảm tương phản của nền;
- ẩn khi in;
- tắt công tắc hoặc hệ thống giảm chuyển động thì không render lớp nền.

Trang đăng nhập và đăng ký giữ nền hạt riêng.

Tuỳ chọn lưu ở `leetkob.theme`, `leetkob.font`, `leetkob.textSize`, `leetkob.textSpacing` và `leetkob.motion`.

Theme gắn trên `<html>` bằng `data-theme`:

- Tối và Đêm xanh bật thêm lớp `dark`, dựng trên thang tối.
- Giấy và Tương phản cao dựng trên thang sáng.
- Mỗi theme chỉ đổi thang trung tính `--c-neutral-*` và vài token nền trong `src/theme/tokens.css`, nên màn TA cũng đổi theo token.

File tĩnh `public/appearance.js` đặt các thuộc tính này trước React. Ctrl K vẫn đổi nhanh giữa sáng và tối, và xoay vòng phông chữ. Code, ô dán mã, định danh, mốc giờ và số dùng `tabular-nums` luôn dùng JetBrains Mono. Font được tự host qua Fontsource, có subset tiếng Việt và giấy phép OFL-1.1 tại `public/licenses/`. Thiết lập giảm chuyển động của hệ thống tắt hiệu ứng nền và micro-interaction.

Mở **Hiển thị** cạnh nút sáng/tối và Aa ở chân sidebar, hoặc tìm “Cỡ chữ” và “Khoảng cách chữ” qua Ctrl K. Dùng phím mũi tên và Enter để chọn. Hai tuỳ chọn lưu tại `leetkob.textSize` và `leetkob.textSpacing`. `public/appearance.js` đặt `data-text-size` và `data-text-spacing` trên `<html>` trước React. [Ảnh ba mức](../docs/evidence/PA05/T13/screens/README.md#tuỳ-chọn-cỡ-và-khoảng-cách-chữ)

Radix Toast và CSS tĩnh hỗ trợ CSP. Alias của `react-style-singleton` dùng module local để Radix scroll lock dùng CSS tĩnh. Vite phát font thành tệp riêng với `assetsInlineLimit: 0`. Mã, đề bài và lý do của model được render dạng text. Giữ câu lỗi theo [UX copy](../docs/design/pa05-t13/ux-copy.md) và dùng `Timestamp` cho thời gian theo GMT+7. Xem [ảnh đối chiếu và kiểm CSP](../docs/evidence/PA05/T13/screens/README.md).
