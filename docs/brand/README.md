# Logo LeeTKOB

Biểu tượng `<✓>`: cặp ngoặc nhọn của code và dấu tick của bài được chấm đạt, trên hình tròn gradient vàng và xanh của bảng màu web (`--c-gold`, `--c-glow`, `--c-glow-2` trong `web/src/theme/tokens.css`). Hình học tự vẽ, không lấy từ bộ icon hay logo nào. Chốt ngày 09/12/2026 ([PA05-T13](../plans/PA05.md#t13--chốt-giao-diện-gốc-và-quy-tắc-ux)).

| File | Dùng cho |
| --- | --- |
| [leetkob-mark.svg](leetkob-mark.svg) | Biểu tượng tròn, mọi cỡ từ 32 px trở lên |
| [leetkob-mark-512.png](leetkob-mark-512.png) | Avatar (GitHub, chat nhóm), slide |
| [leetkob-logo.svg](leetkob-logo.svg) | Biểu tượng và chữ trên nền sáng (README, tài liệu) |
| [leetkob-logo-dark.svg](leetkob-logo-dark.svg) | Biểu tượng và chữ trên nền tối |
| [leetkob-social-preview.png](leetkob-social-preview.png) | Ảnh xem trước khi chia sẻ link repo (GitHub Settings › Social preview, 1280×640) |
| [`web/public/favicon.svg`](../../web/public/favicon.svg) | Tab trình duyệt; nét dày hơn để còn đọc được ở 16 px |
| [`web/public/favicon-32.png`](../../web/public/favicon-32.png) | Favicon dự phòng cho trình duyệt không đọc SVG |
| [`web/public/apple-touch-icon.png`](../../web/public/apple-touch-icon.png) | Biểu tượng khi thêm vào màn hình chính trên iOS, 180×180, nền vuông |

Trong app, `BrandMark` (`web/src/components/brand.tsx`) vẽ cùng nét này bằng SVG nội tuyến, nền tròn lấy từ class `.brand-mark`. Chữ "LeeTKOB" trong SVG dùng Plus Jakarta Sans, máy không có font thì rơi về font sans của hệ thống. Ảnh PNG được xuất từ SVG bằng Chrome headless với font Plus Jakarta Sans của web.

Quy tắc: không đổi màu, xoay hay kéo méo biểu tượng; chừa khoảng trống quanh biểu tượng ít nhất bằng 1/4 đường kính; dưới 24 px thì dùng `favicon.svg`.
