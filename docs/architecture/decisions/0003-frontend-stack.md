# 0003 — Stack frontend `web/`

- **Trạng thái:** đề xuất, chờ review của @vinny2707 trên PR PA05-T01.
- **Người ghi:** @tranquocvy (PA05-T01, [Issue #65](https://github.com/2609-AWAD-23-3/leetkob/issues/65)).
- **Người làm:** @tranquocvy (nền và màn hình student, PA05-T04), @vinny2707 (màn hình TA và admin, PA05-T05).
- **Ngày:** 03/12/2026.

## Bối cảnh

- PA05 tiêu chí 2 chấm walkthrough 6 bước trên deployment; PA06 demo 11 feature trên giao diện thật: mỗi account trong cửa sổ riêng, reload vẫn còn dữ liệu, Network tab có request tới API.
- API hiện là Fastify, route nằm ở gốc (`/auth/login`, `/labs/...`), auth bằng Bearer token phiên (`docs/contract/auth.md`). Chưa có frontend.
- Hai người làm song song (T04, T05) trong khoảng một tuần; cả nhóm đã quen TypeScript.

## Phương án đã xem xét

| Phương án | Đánh giá |
| --- | --- |
| **React + Vite + TypeScript, SPA tĩnh** | **Chọn.** Build ra file tĩnh, Caddy phục vụ cùng origin với API: không CORS, không thêm process Node. React escape text mặc định, an toàn cho `reason` của model. Vite đi kèm Vitest để test component |
| Next.js | SSR và server riêng là thừa với app sau đăng nhập; thêm một runtime trên VM chật RAM |
| HTML + JS thuần do Fastify phục vụ | Không cần build, nhưng 3 role với nhiều màn hình, form và stream SSE sẽ khó giữ đồng bộ khi hai người cùng làm |
| Vue/Svelte | Không có lợi thế rõ so với React với nhóm này |

**Lớp giao diện** (cân nhắc lại 03/12 sau khi Vỹ xem prototype đầu tiên):

| Phương án | Đánh giá |
| --- | --- |
| **Tailwind CSS v4 + shadcn/ui (Radix) + Lucide** | **Chọn.** Component shadcn được chép vào repo (`web/src/ui/`), nhóm sở hữu và sửa được, không phải dependency đóng. Radix lo bàn phím, focus và ARIA cho Dialog, AlertDialog, Tooltip, Select, Tabs. Theme sáng/tối bằng biến CSS `:root`/`.dark` trong một file, nối vào Tailwind qua `@theme`. Có sẵn `cmdk` cho tìm kiếm ⌘K; toast dùng Radix Toast |
| CSS thường, tự viết mọi component | Ít dependency, nhưng prototype đầu tiên ra giao diện nhạt; tự làm accessibility cho dialog, menu, select tốn công và dễ sót |
| Thư viện UI đóng gói (MUI, Ant Design, Chakra) | Nhanh nhưng nhìn "mặc định", khó theme theo nhận diện riêng, bundle lớn |

## Quyết định

- **Thư mục và build:** `web/` là package riêng (`web/package.json`), React 19, React Router, Vite, TypeScript strict. `npm run build` ra `web/dist/`.
- **Giao diện:** Tailwind CSS v4, component shadcn/ui (Radix) chép vào `web/src/ui/`, icon `lucide-react`, `cmdk` cho tìm kiếm ⌘K, Radix Toast cho toast (`sonner` chèn `<style>` lúc chạy và vi phạm CSP `default-src 'self'`, đo ở PA05-T13). Màu, font, cỡ chữ, khoảng cách, bo góc là biến CSS trong một file (`:root` cho sáng, `.dark` cho tối); trang không dùng mã màu trực tiếp. Theme sáng/tối theo hệ thống, có nút đổi và nhớ lựa chọn; demo máy chiếu dùng sáng. Font tự host (OFL), không tải từ domain khác.
- **Cùng origin, không đổi URL của API:** Caddy phục vụ `web/dist` ở `/app/*` (fallback `/app/index.html` cho route của SPA) và chuyển `/` tới `/app/`; mọi đường dẫn khác vẫn tới container `api` như hiện tại. URL của API trong `PA3.md`, `PA4.md`, Swagger `/docs/` và script held-out không đổi. Phương án `/api/*` cho API và SPA ở gốc được cân nhắc nhưng làm gãy mọi URL đã công bố trong lúc PA04 còn đang chấm.
- **Phiên:** token lưu ở `localStorage` để reload và mở tab mới vẫn đăng nhập. Mỗi account demo dùng một cửa sổ riêng (profile hoặc ẩn danh) vì `localStorage` chia sẻ theo origin. Chống XSS: không dùng `dangerouslySetInnerHTML`, Caddy gửi `Content-Security-Policy: default-src 'self'` cho trang web. Phương án cookie `HttpOnly` an toàn hơn trước XSS nhưng phải đổi auth của API và thêm chống CSRF; không làm trong PA05.
- **Gọi API:** một module `web/src/api/` duy nhất, mọi lỗi RFC 9457 hiện `title` và slug `type` cho người dùng, để recording thấy error có tên (A1, A2).
- **Phân quyền:** ẩn nút theo role chỉ là UX; mọi kiểm tra nằm ở server (PA06 B1–B4, T05 checklist).
- **Version:** footer mọi trang đọc `GET /version` ([contract](../../contract/realtime-and-version.md#2-version)).
- **Test và CI:** Vitest + Testing Library (jsdom) cho component và module API của `web/`, vì cần DOM giả; backend giữ test runner hiện có (`scripts/test.mjs`); job `quality-gate` thêm `web` lint, typecheck, test và build.

## Hệ quả và giới hạn

- Image deploy cần thêm bước build `web/` và Caddy cần mount `web/dist` read-only và thêm route `/app/*`; `encode` của Caddy không áp dụng cho stream SSE ([ADR 0002](0002-realtime-sse-listen-notify.md)). T07 cập nhật runbook.
- `localStorage` không chống được XSS lấy token; giảm rủi ro bằng CSP và không render HTML từ dữ liệu người dùng hay model.
