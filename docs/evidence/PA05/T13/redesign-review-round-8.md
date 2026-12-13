# Redesign T13 — reviewer vòng 8

Reviewer mới, chỉ nhận 92 đường dẫn ảnh `r8-*` và cùng rubric như vòng 7. Đoạn ràng buộc thêm một ý: nội dung bám cạnh sidebar, không canh giữa, theo quyết định sản phẩm.

Ảnh chụp bản sau vòng 7:

- một bề rộng 1600 px cho mọi trang ở 2560, nút đầu trang thẳng mép lưới;
- bỏ eyebrow lặp breadcrumb ở trang lab;
- “hôm nay/hôm qua” dùng font chữ;
- chữ 12 px quan trọng lên 14 px;
- 404 không lặp câu;
- “Thử lại” thành nút chính;
- khoản trừ đã gỡ gạch ngang kèm nhãn “đã gỡ”;
- vạch màu thẻ hạn chạy hết chiều cao;
- nút không khả dụng viền liền, nền trong suốt.

Phần dưới là nguyên văn kết quả.

---

## LeeTKOB UI review, round 8 (light + dark, 1366 + 2560)

I opened all 92 images in the list. Coordinates are x,y in 1366-wide pixels unless a width is given. 5 = ready to ship in a polished commercial product.

| Screen | Hier | Group | 3-sec | Align/rhythm | Colour | Type | Wide (2560) | Consist | Finish |
|---|---|---|---|---|---|---|---|---|---|
| dang-nhap | 4 | 4 | N/A | 4 | 4 | 4 | 3 | 4 | 3 |
| dang-ky | 4 | 4 | N/A | 4 | 4 | 4 | 3 | 4 | 3 |
| lop-hoc | 4 | 4 | 5 | 4 | 4 | 4 | 3 | 4 | 4 |
| trang-lop | 4 | 4 | 5 | 4 | 4 | 4 | 3 | 4 | 4 |
| vao-lop | 3 | 4 | N/A | 4 | 4 | 4 | 2 | 4 | 4 |
| vao-lop-loi | 3 | 3 | N/A | 4 | 3 | 4 | 2 | 3 | 3 |
| lab-dang-mo | 4 | 4 | 4 | 4 | 3 | 4 | 3 | 4 | 3 |
| lab-sap-het-han | 4 | 4 | 5 | 4 | 4 | 4 | 3 | 4 | 4 |
| lab-chua-nop | 4 | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 |
| lab-dong-chua-cong-bo | 3 | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 3 |
| lab-diem-khieu-nai (+full) | 4 | 3 | 4 | 3 | 3 | 3 | 3 | 3 | 3 |
| lab-cong-bo-khong-nop | 3 | 3 | 4 | 4 | 4 | 4 | 2 | 3 | 3 |
| hop-nop-bai | 4 | 4 | N/A | 4 | 4 | 3 | 2 | 4 | 4 |
| hop-khieu-nai | 4 | 4 | N/A | 4 | 4 | 3 | 4 | 4 | 3 |
| xem-bai | 4 | 4 | N/A | 4 | 4 | 4 | 3 | 4 | 3 |
| loi-404 | 3 | 3 | N/A | 4 | 2 | 4 | 2 | 2 | 3 |
| loi-mang | 3 | 3 | N/A | 4 | 2 | 4 | 2 | 2 | 3 |
| dang-tai | 3 | 3 | N/A | 3 | 4 | 3 | 2 | 3 | 3 |
| lop-hoc-trong | 4 | 4 | N/A | 4 | 4 | 4 | 2 | 4 | 4 |
| ta-lop-hoc (staff) | 4 | 3 | 5 | 3 | 4 | 4 | 3 | 3 | 3 |
| ta-lab (staff) | 3 | 3 | 4 | 3 | 3 | 4 | 3 | 2 | 3 |
| admin (staff) | 3 | 3 | N/A | 3 | 3 | 4 | 3 | 2 | 3 |

### dang-nhap
- **Gradient rim (484–882, 287–541):** the colour shows only on the left edge, the bottom-left and the top-right corner. It reads as an uneven glow or a rendering error, not a deliberate rim. Make the gradient even along the whole edge, or fade it smoothly around the full loop.
- **2560, both themes:** a second orange blob sits right behind the card's right edge (about 1500,650) and looks like a smudge on the card. Move it away from the card, or drop it at this width.
- **Footer line (495–871, 616), light theme:** about 12px light grey on a warm grey background, so contrast is low. Use a darker shade or 13px. The version slug in mono beside it is fine.
- **Dark theme:** the button label is dark text on light teal at regular weight, so it looks weaker than the white-on-dark-teal label in light theme. Use semibold for the label.

### dang-ky
- Same rim and blob problems as login.
- **Hint "15–128 ký tự." (508,457):** its gaps above and below are bigger than the label-to-field gap, so it floats between the two password fields. Pull it closer to its own field, about 4px below it.
- **Card top (y=192):** at 1366 the card starts only about 48px under the logo block, and the page is visibly crowded towards the top. Centre the logo plus card block vertically, as login does.

### lop-hoc (student home)
- **Header block (320–426, 90–160):** "Lớp học" plus a small grey "2 lớp" takes about 130px before any content, and "2 lớp" carries no useful information. Remove the subtitle, or replace it with "5 lab đang mở · 1 đóng trong 24 giờ".
- **Helper line "Nộp trước hạn. Bài nộp cuối cùng trước hạn được tính." (320,253):** it is repeated on the home page, the class page, and the footer of every submission card. Keep it in one place (the lab page) and remove it from the lists.
- **"Hàng đợi ưu tiên" (row at 432):** it closes in 20–21 hours, and the hero says "thêm 1 lab đóng trong 24 giờ". But in the list it differs from a 3-day lab only by amber text. Add a small "Sắp hết hạn" chip or an amber dot so it matches the sidebar and the lab-page chip.
- **Hero vs. list:** the hero card and the list card are two separate rounded cards with a 12px gap, and the hero's left amber bar stops before the 20px corner radius, so it looks pasted on. Either merge them into one container whose first row is emphasised, or clip the bar to the card's rounded corners.
- **2560:** "Lớp của bạn" sits under "Đã đóng" in the right column, with the closed labs ranked above the student's own classes. Put "Lớp của bạn" first in the right column, or move it under the open list. At 1366 the closed labs and the class cards are entirely below the fold, with no hint that they exist.
- **2560:** all text stays 14–16px, and the content stops near x=1920, leaving about 640px of empty space. Leaving it empty is acceptable given the product decision, but the open list (915px wide) has very long rows: the name sits at the left, the deadline at the far right, and nothing in between. Narrow the open column to about 760px so the eye travels less.

### trang-lop
- Same header waste ("9 lab") and repeated helper line as the home page.
- **Wide-screen grid (2560):** the closed list (1267–1919) is a separate column whose top edge does not line up with the open list. The open list starts with the 98px hero, so the closed list's first row sits next to the hero rather than next to the first open row. That is acceptable, but the closed column then ends at 505 while the open column runs to 615, and nothing anchors the space below it.
- **"Đã đóng" header (1366, 320,670):** the gap above it (about 55px) is larger than the gap from the home page's section to its card, which is fine. Check that this spacing token is the same one used everywhere (see ta-lop-hoc).

### vao-lop
- **Form card (320–768):** a 448px card with one field. At 2560 it occupies about 18% of the width and the rest of the page is empty. Add a short side note next to it (what a code looks like, what happens after joining), or make the card wider.
- **Input:** empty, with no placeholder. Add a placeholder such as "VD: AB12CD34" in mono, since the hint asks for 8 characters.

### vao-lop-loi
- **The error appears twice:** a toast (958–1342, 25–98) and an inline red line under the field (345,311). The inline line drops the server slug, so the two messages differ. Since the product owner requires the toast, remove the inline sentence and keep only the red field border, or add the slug inline and make the toast secondary.
- **2560:** the toast sits at x≈2150–2535, about 1800px from the field the student is typing in, so it is easy to miss. If the toast must stay, anchor toasts near the content (top-left of the main area) or under the header.
- **Input focus (345–743, 223–259):** the red border plus a grey outer focus halo makes a double outline. Use a single red ring.

### lab-dang-mo
- **Submission history (935–1333, 290+):** in one card, 7 rows carry 7 different chip treatments: grey with clock, blue with dot, red with icon, red RE, grey CE, orange TLE, red WA, green AC, plus a grey "Đang được tính". That is noisy, and grey CE looks the same as the neutral "Đang được tính" and "Chưa công bố" pills. Keep a colour fill only on the verdict code, and make "Đang được tính" an outline or text style so it does not compete.
- **"Xem bài" (1253–1308, each row):** plain grey text with no underline, chevron or hover cue, and it looks like a label. Make it a link (accent colour) or add a chevron and make the whole row clickable.
- **"Điểm / Chưa công bố" card (320–910, 680+):** at 1366 it is cut at the fold, showing only its header and an empty band. On an open lab this card adds nothing above the fold. Collapse it to one line ("Điểm hiện sau khi TA công bố") or move it below the constraints.
- **Meta strip, CPU/memory "1 s" / "256 MB" (835–985, 178):** the mono font with a wide gap between number and unit looks like a table rendered as text. Use a normal space and the same font as the deadline. The deadline line mixes a bold sans "còn 3 ngày", a mono date and a small "GMT+7"; that is acceptable but busy.
- **2560:** the statement wraps at about 880px (about 120 characters per line), while its card is 1020px, leaving a ragged empty band inside the card. Either cap the card width to match the text width, or keep 70–80 characters per line and use the spare width for the constraints.

### lab-sap-het-han
- Strongest lab screen: the amber "Sắp hết hạn" chip plus amber "còn 1 giờ" pass the 3-second test.
- **Header (1223–1334):** the "Nộp bài" button stays plain teal. When under 24 hours remain, consider repeating the countdown in the button ("Nộp bài · còn 1 giờ") so the action and the urgency read together.
- **Right column:** the one-row submission card leaves the column empty from y=416 at 1366 and from y=416 to 1440 at 2560.

### lab-chua-nop
- **Two submit buttons:** the primary "Nộp bài" in the header (1223,108) and the secondary "Nộp bài đầu tiên" in the empty state (1049–1219, 400). Pick one primary. Keep the header button and make the empty-state action a text link, or make the empty-state button primary and remove the duplicate emphasis.
- **"Trực tiếp" live indicator** in an empty card is unexplained noise. Hide it until there is a submission.

### lab-dong-chua-cong-bo
- **Disabled "Nộp bài" (1223–1334, 89–127):** an outline button with a lock icon looks like an active secondary button. The caption "Lab đã đóng nhận bài." is right-aligned under it like a tooltip. Reduce the button's opacity, use a dashed or no border, and put the explanation on the same line or as an inline note in the meta strip.
- **Order:** for a closed, unpublished lab, the statement (full width, first) pushes "Điểm / Chưa công bố" below the fold. The student comes back to check status, not to re-read the task. Show the status card first, as the published screens already do.
- **Sidebar (1366, 50–270, 620–650):** the "Ngăn xếp / đóng 3 ngày trước" item is cut in half by the settings bar with no fade. Add a fade or scroll shadow at the bottom of the nav scroll area.

### lab-diem-khieu-nai (+ full)
- **Three different deduction styles** in the score card:
  - C1: a struck-through "3" plus a grey "đã gỡ" pill (821–889, 528).
  - C2: a bare red "-4" in mono (870–889, 858).
  - The Ràng buộc card on other screens: a "-3" pill.

  Use one component: points pill, then a status chip next to it.
- **Each deduction block has no visual hierarchy.** It stacks, with only dashed separators: C-code (on its own line, unlike the inline layout in Ràng buộc) → rule → explanation → code line → "Xem bằng chứng" → dashed rule → appeal chip → "Đã gửi…" → student text → TA name and date → TA reply. The appeal thread looks like part of the deduction text. Indent it, or give it a tinted sub-panel with a left rule, and label the reply "Phản hồi TA".
- **Many 13–14px grey meta lines** (Đã gửi…, TA Lớp 1 ·…, dates in mono) at similar weight make the full page tiring to scan. Reduce the number of meta lines (for example, merge them into "Đã gửi 11/12 06:52 · TA trả lời 11/12 22:52").
- **"Lịch sử điểm" (341,1135):** "3 → 6 · TA Lớp 1" repeats the C1 reply text word for word. Remove the duplicate, or show only the score change.
- **Appeal action:** with both deductions already appealed, nothing says whether the student can appeal again or what "còn 5 ngày" refers to. Add "Khiếu nại tới …" next to the action location, or a sentence when there is nothing left to appeal.
- **Submission rows on this screen (1366):** the absolute date wraps the meta onto three lines (hash / date), unlike the two-line rows elsewhere. Shorten the date (09/12 00:52) or let the row grow consistently.
- **Sidebar (1366, y=113–130):** an orphan "còn 3 ngày" sliver at the top, because the auto-scroll stops mid-item. Scroll to item boundaries, or add a top fade.
- **Dark theme:** green "Đã công bố", red WA and grey "đã gỡ" chips have low contrast (coloured text on dark tinted background). Raise the chip background lightness or the text lightness.

### lab-cong-bo-khong-nop
- **The giant "0 / 10" (825–889, 360–405)** gets the same 44px hero treatment as a real score. For "did not submit" it feels punitive and is the loudest element. Make the sentence the headline and show 0/10 at normal size.
- **Right column:** "Bài nộp của tôi / Chưa có bài nộp" (935–1333, 243–419) repeats the same fact as the score card and has no explanation or action on a closed lab. Remove the card on this state, or merge it into the score card.
- **"Hiện ràng buộc" (773–876, 733):** inset about 33px from the card edge, while other header actions sit about 20px in. Align it to the same right padding.
- **2560:** two columns of short cards, with the page empty below y≈730.

### hop-nop-bai
- **Context line (324,98):** "Đếm từ · hạn" in sans, then a bold mono date, then "GMT+7". The lab name has no weight, so the dialog title "Nộp bài" says nothing about which lab. Put the lab name in the title ("Nộp bài · Đếm từ") and the deadline as a subtitle.
- **Privacy paragraph:** three sentences of 14px grey before the input. Shorten it to one line plus a "Chi tiết" disclosure.
- **"Dán mã / Tải tệp .cpp" radio cards:** 50px tall, half-width each, for a binary choice. A segmented control would cut about 30px.
- **Textarea (324–1042, 277–638):** no placeholder and no monospace hint. Use a monospace font and the placeholder "// dán mã C++ ở đây".
- **2560:** the dialog is about 1020px wide. The paragraph wraps at about 720px inside a 975px form, and the textarea is 975×360. Cap the dialog at about 760px.
- **1366:** the dialog starts at y=20 and fills nearly the full height. Acceptable, but no room is left for an error state.

### hop-khieu-nai
- **"C1 · -3 Không dùng…" (468,281):** mono bold "C1 · -3" with wide spacing, then a grey description that wraps, leaving "std::set." alone on its own line. Use the same deduction pill as the score card, followed by the rule in normal text.
- **No appeal deadline and no character guidance** in the dialog. Add "Hạn khiếu nại: 18/12 00:52 GMT+7" and a counter or limit.
- **"Huỷ" (704–765):** filled grey, about as heavy as the primary button. Make it a ghost or text button.

### xem-bai
- **Code viewer (325–1042):** a thin lighter strip sits left of the line-number gutter (x≈325–330, light theme), a visible seam. Make the gutter start flush with the border.
- **No syntax highlighting,** so a long C++ file reads as one grey block. Add at least keyword and string colours.
- **Footer** has only "Đóng". Add "Sao chép mã" next to the hash copy icon at footer level, or remove the footer and rely on the X.
- **Status row (324–829, 98):** a 16px mono hash plus date is heavier than the status chip, which is the actual information. Swap the weights.

### loi-404
- **The whole box is pink-filled (320–869, 166–257),** with a neutral pill button inside it. For a full-page error, a filled alert box is too heavy and looks like a form validation message. Use a neutral empty-state block (icon, sentence, slug, button) with red limited to the icon.
- **Inconsistent with the other error screens** (see the summary fixes).

### loi-mang
- **A primary teal "Thử lại" inside a pink box** (361–430, 213–243): teal on pink clashes in both themes. Same fix as loi-404.
- **Message:** the title says "Không tải được lab" and the body says "Máy chủ đang gặp lỗi (internal)" for what this screen labels a network error. Fine if that is what the API returns, but check that the network case gets a network sentence.

### dang-tai
- **Literal H1 "Đang tải lab" (320,108),** then about 110px of nothing, then skeleton cards. The meta strip (status, deadline, CPU, memory) and the header button have no skeleton, so the page jumps when data arrives. Skeleton the title, the meta row and the button area too, and drop the literal "Đang tải" heading or make it visually hidden.
- **Skeleton blocks:** too faint in light theme (#ECE9E5 on #FDFCFA). Slightly darker blocks would be more legible.

### lop-hoc-trong
- **The empty-state card (320–896)** is fine at 1366. At 2560 it is a small box in an empty dark or light field. Add one line about where to get a code, plus a secondary "Hỏi TA của lớp", or put the join form inline here so the student does not need a second page.
- **Sidebar:** the "LỚP HỌC" header with only "Vào lớp" under it looks broken. Drop the section header when there are no classes.

### ta-lop-hoc (staff; checked only for visual breakage)
- **"Sắp mở" header (320,632) at 1366:** sits about 17px under the open card, against about 45px for every other section. This is a spacing bug. At 2560 it is correct, so it is width-specific.

### ta-lab (staff)
- **The meta row differs from the student lab:** no uppercase labels, the mono date bold above "còn 3 ngày". Visually inconsistent, but out of scope for re-layout.
- **The "0 / 0" progress bar (517–677, 311)** is drawn as a full grey bar, which reads as 100%. Show an empty track for 0/0.
- **The forbidden error box is nested inside the queue card**, between the filters and the footnote, so it looks like a row.

### admin (staff)
- **"Thử lại" sits outside and below the full-width error box (320,315),** while on loi-mang it is inside. Another error-pattern variant (see the summary fixes).

### Top 5 fixes, in order
1. **Use one error component everywhere.** Right now there are four patterns: 404 (pink box, button inside), network (pink box, teal primary inside), admin (pink box, button outside), and join (inline message plus toast). Use a neutral block (icon, one sentence, slug in mono, actions) for page errors. Keep only the toast and the field border for the join error, and place toasts near the content at 2560.
2. **Make the score and appeal card scannable.** Use one deduction component (points pill plus status chip) in the score card, the Ràng buộc card and the appeal dialog. Show each appeal as an indented sub-thread with "Phản hồi TA". Cut the duplicated history line, and reduce the 13px grey meta lines.
3. **Calm the submission history.** Colour only the verdict code, make "Đang được tính" / "Được tính" an outline, and visually separate grey CE from the neutral pills. Make "Xem bài" look clickable (accent link or whole-row hit area with chevron). Keep row meta on one line at every width.
4. **Closed-lab states:**
   - Show the status or score card first on closed-unpublished labs.
   - Make the disabled "Nộp bài" look disabled, with the explanation inline.
   - Remove the redundant "Chưa có bài nộp" card and shrink the punitive "0/10" on did-not-submit.
   - On open labs with no submission, keep a single submit CTA.
5. **Wide screens and layout-shift polish:**
   - Cap the statement and dialog widths (about 75 characters per line; submit dialog about 760px).
   - Reorder the 2560 home right column ("Lớp của bạn" first).
   - Skeleton the lab header and meta strip, and drop the visible "Đang tải lab" H1.
   - Fix the sidebar's clipped and orphan items with scroll fades.
   - Fix the ta-lop-hoc section-spacing bug at 1366.
