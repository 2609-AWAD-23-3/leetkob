# Redesign T13 — reviewer vòng 5

Reviewer mới, chỉ nhận 92 đường dẫn ảnh `r5-*` và cùng rubric, không nhận code hay review trước. Ảnh chụp bản sau vòng 4:

- cột nội dung bám sidebar;
- trang Lớp học hai cột từ 1800 px;
- một thẻ “Hạn gần nhất” thay các ô đếm;
- Điểm ở cột chính;
- JetBrains Mono;
- bỏ nền hạt trong app;
- khung lỗi chung;
- khung xương khi tải lab.

Thanh mờ cuối sidebar và lề cho cảnh báo trong bảng được sửa sau khi chụp. Phần dưới là nguyên văn kết quả.

---

I opened all 92 screenshots (2 themes × 2 widths × 23 screens). Nothing is visually broken. The main problems are wasted width at 2560, repeated information, an unexplained purple, three different error layouts, and a few clipped or unfinished details.

## Scores

| Screen | Hier. | Group | 3-sec | Align | Colour | Type | 2560 | Consist. | Finish |
|---|---|---|---|---|---|---|---|---|---|
| dang-nhap | 4 | 4 | N/A | 4 | 4 | 4 | 3 | 4 | 3 |
| dang-ky | 4 | 4 | N/A | 4 | 4 | 4 | 3 | 4 | 3 |
| lop-hoc | 4 | 3 | 4 | 4 | 3 | 4 | 2 | 3 | 3 |
| trang-lop | 4 | 4 | 4 | 4 | 3 | 4 | 2 | 4 | 4 |
| vao-lop | 3 | 4 | N/A | 4 | 4 | 4 | 2 | 3 | 3 |
| vao-lop-loi | 3 | 3 | N/A | 4 | 3 | 4 | 1 | 3 | 2 |
| lab-dang-mo | 4 | 4 | 4 | 4 | 3 | 4 | 2 | 4 | 3 |
| lab-sap-het-han | 3 | 3 | 5 | 4 | 3 | 4 | 2 | 3 | 3 |
| lab-chua-nop | 3 | 4 | 4 | 4 | 3 | 4 | 2 | 3 | 3 |
| lab-dong-chua-cong-bo | 4 | 4 | 4 | 4 | 4 | 4 | 2 | 4 | 3 |
| lab-diem-khieu-nai (+full) | 3 | 3 | 4 | 3 | 3 | 3 | 2 | 3 | 3 |
| lab-cong-bo-khong-nop | 4 | 4 | 4 | 4 | 4 | 4 | 2 | 4 | 3 |
| hop-nop-bai | 3 | 4 | N/A | 4 | 4 | 4 | 3 | 4 | 3 |
| hop-khieu-nai | 3 | 3 | N/A | 4 | 4 | 4 | 3 | 4 | 3 |
| xem-bai | 3 | 3 | N/A | 4 | 3 | 4 | 3 | 4 | 3 |
| loi-404 | 3 | 4 | N/A | 4 | 4 | 4 | 2 | 2 | 4 |
| loi-mang | 2 | 2 | N/A | 3 | 2 | 4 | 2 | 2 | 2 |
| dang-tai | 2 | 3 | N/A | 3 | 4 | 3 | 2 | 3 | 2 |
| lop-hoc-trong | 4 | 4 | N/A | 4 | 4 | 4 | 2 | 3 | 4 |
| ta-lop-hoc (staff) | 4 | 4 | 4 | 4 | 3 | 4 | 3 | 4 | 4 |
| ta-lab (staff) | 3 | 3 | 3 | 3 | 3 | 4 | 3 | 2 | 2 |
| admin (staff) | 3 | 3 | N/A | 3 | 3 | 4 | 2 | 2 | 2 |

## Problems by screen

**dang-nhap / dang-ky**
- **Card rim:** the gradient rim draws only on the left edge and part of the bottom edge (green to orange), and fades out on the right and top. In both themes it looks like a rendering bug, not a deliberate rim. Make it a full, even ring, or a clear left-to-right sweep around the whole border.
- **Clipped subtitle (light 1366 dang-ky):** "Tạo tài khoản sinh viên" seems to lose part of its last letter ("viêr"). Dark 1366 and both 2560 shots render it fully, so check for a particle drawing over it or a container cutting off the text.
- **Dark primary button:** light teal with dark, regular-weight text. Next to the light theme's deep teal it looks washed out, almost disabled. Make the label semibold and the teal a bit deeper.
- **2560:** the 400px card floats in a very large field. This is acceptable for an approved background, but the footer line ("Mỗi tài khoản…") is tiny and pale at that size.

**lop-hoc (student home)**
- **Hero subline:** "CTDL & GT · Nhóm 2 (CS163) · 5 lab đang mở · thêm 1 lab đóng trong 24 giờ". The "5" counts labs across all classes, but it sits right after one class name, so it reads as "this class has 5", while the sidebar says 4 for that class. Split it into two parts: the class of the nearest lab, then a separate summary such as "5 lab đang mở ở 2 lớp".
- **Duplicate row:** the nearest lab appears in the hero and again as the first "Đang mở" row, in the same amber. Either drop it from the list or make the hero act as that row.
- **Sidebar:** it repeats the whole open-lab list with countdowns, which competes with the main content. The group label "Đang mở" (about 12px, grey) reads like a data row, not a header. Make group labels uppercase, smaller, with letter spacing, or remove the per-lab rows from the sidebar on the home page.
- **Sidebar dots:** amber for urgent and **purple/lavender** for every other open lab. Purple appears nowhere else as a meaning. Use a neutral dot for open labs and keep amber for urgent ones.
- **2560:** content stops at about x=1960, which leaves a ~600px dead strip on the right. The hero spans 1640px, so the title and "còn 1 giờ" sit about 1400px apart and the eye has to travel. Center the content column or cap the hero at about 900px.
- **Row heights:** "Đã đóng" rows are about 73px and "Đang mở" rows about 85px. On trang-lop the closed rows are a different height again. Pick one row height per list type.
- **"Lớp của bạn":** these cards repeat the sidebar counts. The links "Xem tất cả (9)" and "(2)" are in the accent colour, competing with the "Vào lớp" button.

**trang-lop**
- Same hero-plus-first-row duplicate and same 2560 dead strip as lop-hoc.
- The closed list ("Điểm hiện trong lab sau khi TA công bố") is well done. Its rows (about 47px) are much denser than the open rows (about 78px). This is defensible, but it should be a rule shared with the home page, not a one-off.

**vao-lop / vao-lop-loi**
- **Narrow card:** the 448px card is left-aligned, with an empty canvas at 1366 and 2560. It is also a different width from the empty-state card (576px) and the error card (640px). Pick one narrow-card width.
- **Error not shown at the field:** the toast is a fixed constraint, but the input gets no error border or icon. At 2560 the toast sits about 1800px from the field. Add a red border and an `aria-invalid` state to the input alongside the toast.
- **Toast text wraps:** the server slug "(invite-code-invalid)" drops to its own line and looks broken. Widen the toast or put the slug on a secondary line in a smaller monospace font.

**lab-dang-mo**
- **"Đang mở" pill:** it is indigo/purple, very saturated in dark mode. "Open" is the normal state and should be the quietest. Use a neutral pill, or a teal tint without the accent saturation.
- **Submission rows:**
  - "Xem bài" is plain grey text at the far right, with no hover cue or chevron. Make it look like a link, or make the whole row clickable.
  - Each row stacks a badge line and a hash/time line in tiny monospace, and the time column is low contrast.
  - "Đang được tính" sits right next to "queued · chờ chấm" with similar weight. Make "counted" a small marker such as a left bar or icon instead of a second pill.
- **Small labels:** "trừ trên thang 10" (about 11px) at the top right of the Ràng buộc card is barely visible, and its baseline does not line up with the card title.
- **Meta row:** CPU "1 s" and Bộ nhớ "256 MB" get the same visual weight as the deadline. Lower them to secondary text.
- **Statement at 2560:** the text wraps at about 880px inside a 1175px card, which leaves an empty band inside the card. Either narrow the card or let the line length grow to about 75 characters (it is close to that already).

**lab-sap-het-han**
- **Deadline said three times:** status pill "Sắp hết hạn", meta "còn 1 giờ", then a full-width amber banner "còn 1 giờ để nộp bài · hạn … GMT+7". Keep the banner and lighten the meta, or drop the banner.
- **Rule said three times:** "Bài nộp cuối cùng trước hạn được tính." appears in the banner, in the submissions card footer, and (on the home page) as the list subtitle. Say it once.
- At 2560 the banner stretches 1640px for one short line.

**lab-chua-nop**
- **Two primary buttons:** the header "Nộp bài" and the "Nộp bài đầu tiên" button in the empty state are both filled teal. Make one of them secondary, or hide the header button while the empty state shows its own.

**lab-dong-chua-cong-bo**
- **Sidebar clipped (1366):** the selected and following items ("Ngăn xếp / đóng 3 ngày trước") are cut in half behind the theme/font bar, with no fade or scroll shadow. Add a bottom fade and auto-scroll the active item into view. The same clipping shows on lab-diem-khieu-nai and lab-cong-bo-khong-nop.
- **Disabled button:** the disabled "Nộp bài" with "Lab đã đóng nhận bài." beneath is correct. That caption is right-aligned and floats loose under the button. Tie it visually to the button, for example as a tooltip-style caption under it.

**lab-diem-khieu-nai (+full)**
- **"Published" said three times:** the "Đã công bố" badge, then "Công bố lúc …", then the heading "Điểm đã công bố". Keep the badge plus the timestamp and drop the heading.
- **Removed deduction:** "0 (gỡ -3)" at the top right of C1 is cryptic. Show the -3 struck through with "đã gỡ" next to it.
- **Remaining deduction:** "-4" for C2 is red monospace with no "điểm". It reads as a code, not as points.
- **Status chips:** "Đã chấp nhận" (green) and "Đã gỡ khoản trừ" (grey) say the same thing twice. "Chờ quyết định" has a dashed amber border that no other chip uses.
- **Hard to scan:** each deduction stacks about 8 lines (code, rule, reason, code line, link, chip, timestamp, student text, TA line, TA text) with dashed dividers between them. Indent the appeal thread under the deduction it belongs to, or put it in a tinted box.
- **Score history:** "Lịch sử điểm" with "3 → 6" is small body text. The change should be a visible figure.
- **Full page:** the right column is empty from y≈530 to 1640. "Ràng buộc" collapsed at the bottom shows "Hiện ràng buộc" about 13px further left than the other cards' right-aligned elements.

**lab-cong-bo-khong-nop**
- The 0/10 block is clear. "Chưa có bài nộp / Bạn không nộp bài trước hạn." repeats "Bạn không nộp bài cho lab này" from the score card. Collapse the submissions card into one line.

**hop-nop-bai**
- **No context:** the dialog title is just "Nộp bài", with no lab name or deadline. Students with several tabs open can submit to the wrong lab. Add "Đếm từ · hạn 16/12 02:52 GMT+7".
- **Submit on empty:** "Nộp bài" looks enabled while the textarea is empty. Disable it until there is content.
- The two-line privacy paragraph sits above the choice, so it is read before the task. Move it below the code field, in smaller text.
- The empty textarea has no monospace placeholder hint, for example "// dán mã C++ ở đây".

**hop-khieu-nai**
- **Missing deduction detail:** the dialog shows only the rule text. Add the code and points ("C1 · -3"), plus the flagged line, so the student can write a reason without closing the dialog.
- At 1366 the page behind is scrolled and blurred mid-content, so it is unclear which deduction is being appealed.

**xem-bai**
- **Bare code view:** no syntax highlighting, no lab name, and no verdict or test detail beyond the status pill. "Đóng" is the only footer action.
- **Cut-off code (1366):** the code area ends mid-line at line 25 with no fade, so it is not clear it scrolls.
- The hash, date and pill sit on one baseline but at three different sizes.

**loi-404**
- Fine on its own. It uses a different pattern from loi-mang and admin: plain card text, slug as "HTTP 404 · not-found", and no red.

**loi-mang**
- **Breadcrumb mismatch:** the breadcrumb says "Lớp học" while the title says "Không tải được lab".
- **Nested boxes:** a red error box sits inside a white card. "Thử lại" is indented under the icon inside the red box, while "Về Lớp học" sits outside it at a different left edge (x=394 vs 353). Use one error block: icon, sentence plus slug, then both buttons in one row.

**dang-tai**
- **Skeleton does not match the page:** there is no title or meta-row skeleton, and the cards start at y≈198 while the real page starts at 262, so the layout jumps on load.
- The skeletons are flat panels with no inner lines and no shimmer, nearly invisible in light mode.
- The breadcrumb shows "Lớp học" instead of the class.

**lop-hoc-trong**
- Good. The 576px card is left-aligned in an empty page; at 2560 it looks lost. Center it, or add a short "how to get a code" illustration or steps.

**Staff screens (only checked for breakage)**
- **ta-lab:**
  - The "Đã quyết định 0 / 0" bar is drawn as a full grey bar, so it reads as 100%. Draw an empty track instead.
  - The forbidden banner runs edge to edge inside the card with its own rounded border, so two borders touch.
  - The header layout (inline pill plus "Hạn nộp" plus date) differs from the student lab header's labelled meta grid.
- **admin:** a full-width red banner for "not-found" on a list page, with "Thử lại" detached below it. This contradicts the "retry next to error" pattern on loi-mang.
- **ta-lop-hoc:** the "Sắp mở" sidebar item has no time line, unlike its siblings. At 2560 the single class card leaves a half-empty column.

## Top 5 fixes, in order

1. **Fix the 2560 layout.** Center the content column, or use the right ~600px (for example a sticky submissions/deadline rail on lab pages). Cap the hero, banner and statement widths so related items, like the title and its countdown, are not 1400px apart.
2. **Remove repeated information.** On the home and class pages, the hero lab is repeated as the first row. On lab-sap-het-han the deadline appears three times. "Bài nộp cuối cùng trước hạn được tính" appears three times. On the score card, "published" appears three times. Each fact should appear once, where it is used.
3. **Remove the purple and clarify colour roles.** The "Đang mở" pill and sidebar dots should become neutral. Amber means "due within 24h", red/green mean verdicts, and teal means actions only. Also make the dark-theme primary button deeper, with a semibold label.
4. **Use one error component and one loading skeleton.** 404, loi-mang, admin, ta-lab and the join-class field each handle errors differently. Use one layout: icon, Vietnamese sentence plus slug, retry and back buttons in one row, the same card width, and an error state on the input. Make the skeleton match the real lab layout (header, meta row, two columns) and fix the "Lớp học" breadcrumbs on the error and loading pages.
5. **Finish the details.**
   - Sidebar items clipped behind the bottom bar: add a fade and scroll the active item into view.
   - Login rim drawn on only some edges.
   - Toast slug wrapping.
   - Two primary buttons on lab-chua-nop.
   - Dialogs missing context: lab name and deadline in hop-nop-bai, code and points in hop-khieu-nai.
   - Cryptic "0 (gỡ -3)" and the dashed "Chờ quyết định" chip.
   - The 0/0 progress bar drawn full.
