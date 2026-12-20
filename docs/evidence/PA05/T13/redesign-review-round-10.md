# Redesign T13 — reviewer vòng 10

Reviewer mới chỉ nhận 35 ảnh và rubric, không nhận code hay review trước.

Ảnh chụp bản sau vòng 9:

- **Tương phản cao:** chữ phụ gần đen, chip viền đặc, mục đang chọn và focus đậm.
- **Minh hoạ lỗi:** số tô đặc, không còn viền chữ; câu lỗi cùng định dạng với ProblemAlert; nút Thử lại có icon.
- **Thẻ điểm:** luồng khiếu nại thụt lề, có nhãn “Khiếu nại của bạn” / “Phản hồi của …”; lịch sử điểm có dòng người và giờ riêng.
- **Bảng Giao diện:** “Chủ đề”, nút Mặc định và nút đóng, núm công tắc trắng, viền và bóng đậm hơn.
- **Theme tối và Đêm xanh:** card sáng hơn một bậc.

Phần dưới là nguyên văn kết quả.

---

## Design review: LeeTKOB redesign, round 10

I opened all 35 screenshots in the list: 5 themes, 7 screens, 1366 and 2560 wide. Overall the redesign is calm, consistent and close to shippable. No screen is broken. What remains is finish: small alignment slips, a few unclear labels, and selected-state colours that don't match two of the themes.

| Row | 1 Hierarchy | 2 Grouping | 3 Align/rhythm | 4 Colour | 5 Type | 6 Consistency | 7 Finish | 8 Character |
|---|---|---|---|---|---|---|---|---|
| lop-hoc | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 3 |
| lab-dang-mo | 4 | 4 | 3 | 4 | 4 | 3 | 4 | 3 |
| xem-bai-cuon | 3 | 4 | 3 | 4 | 4 | 3 | 3 | 3 |
| lab-diem-khieu-nai (+full) | 4 | 3 | 3 | 4 | 4 | 3 | 3 | 3 |
| loi-404 | 4 | 4 | 4 | 4 | 4 | 4 | 3 | 4 |
| loi-mang | 4 | 4 | 4 | 4 | 4 | 3 | 3 | 4 |
| bang-giao-dien | 4 | 4 | 3 | 3 | 4 | 3 | 4 | 4 |
| theme-sang | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 3 |
| theme-toi | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 |
| theme-paper | 4 | 3 | 4 | 3 | 4 | 3 | 4 | 4 |
| theme-navy | 4 | 4 | 4 | 3 | 4 | 3 | 4 | 4 |
| theme-contrast | 4 | 4 | 4 | 3 | 4 | 3 | 4 | 3 |

### lop-hoc (student home)
- **"2 lớp" under the page title (all themes):** this caption is a weak, lonely line that leaves a 70px gap before "Đang mở". Fold it into the title row ("Lớp học · 2 lớp") or replace it with something useful, such as "5 lab đang mở, 1 sắp hết hạn".
- **"Hạn gần nhất" card:** the 4px amber bar sits inside a 16px-radius card, so its ends taper into crescents at the corners. Either clip the bar to the radius cleanly or make it a full-height inset bar that stops 8px short of the top and bottom edges.
- **Deadline wording:** the card's big "còn 1 giờ" and the next row's "còn 21 giờ" use the same amber, which is good. Below them, "còn 3 ngày" and the rest are plain bold black, so 21 hours and 3 days look about as urgent as each other. Keep amber up to 24h, then a neutral weight. That part is fine; the real fix is a dot or bar on rows due within 48h so the list scans faster.
- **Sidebar "Đã đóng (5)" row:** its chevron (x≈58) and label (x≈75) don't line up with the lab rows above, whose dots are at x≈53 and text at x≈65. Put the chevron on the dot column and the label on the text column.
- **2560 wide:** content stops at about 1920px, leaving roughly 600px of empty canvas on the right. Anchoring next to the sidebar is a product decision, but the "Đã đóng" column is only 3 rows, so the right side reads as unfinished. Either allow a third column ("Lớp của bạn") at 2560, or cap the width at about 1600px so the empty area reads as margin rather than a gap.
- **Sidebar text size:** lab titles in the sidebar are about 13px and wrap onto two lines. For long sessions, bump to 14px or truncate to one line with a tooltip.

### lab-dang-mo (lab open for submissions)
- **"Bài nộp của tôi" rows:** "Xem bài" is bold plain text with no affordance, centred against a two-line block, so it looks like a label. Make it a ghost button or a chevron link, and consider making the whole row clickable.
- **Chips in the first row:** "queued · chờ chấm" and "Đang được tính" are both grey pills of the same weight, so the second (counted) reads like another judge status. Give the "counted" marker its own form, such as an outlined pill with a check icon or a small text tag after the hash. On the graded page the same idea is worded "Được tính"; use one wording.
- **Metadata strip:** "1 s" and "256 MB" are spaced like "1  s", with the unit drifting away from the number. Use a thin space and put the unit in the secondary colour. The separators between groups are fine.
- **Deduction pills in "Ràng buộc" (-3 / -4):** these are tiny red-on-grey pills and are hard to read. Use red text on a light red tint, or plain red text with tabular figures.
- **Contrast theme:** the deduction pills stay filled grey while every other chip there becomes outlined. Make them consistent.

### xem-bai-cuon (submission detail dialog, code scrolled)
- **Sticky header:** it covers the code correctly with no gap. The half-clipped "#include <vector>" line just under it is normal scrolling, so no issue there.
- **Gutter (light and dark):** there is a 4–5px strip of the code background between the box's left border and the grey line-number gutter. Start the gutter flush at the border.
- **Line 26:** "count});" runs right up to the border with no right padding and no sign that the code scrolls sideways. Add about 16px of right padding and a fade or scrollbar hint, or wrap long lines.
- **Dialog hierarchy:** "Chi tiết bài nộp" is generic, and the lab name and verdict summary are missing. Add a subtitle with the lab name ("Đếm từ"). Let the status chip carry more weight, since it is the main piece of information.
- **Close controls:** the dialog has both the header × and a footer containing only "Đóng". That's redundant. Keep the footer only if it gains actions such as "Sao chép code".
- **Dark:** the footer divider line seen in light is missing, and the dialog surface and code surface are nearly the same tone, so the frame looks flat. Make the code surface 1–2 steps darker and restore the divider.

### lab-diem-khieu-nai (published marks, deductions, appeals; + full page)
- **Removed deduction on C1:** the strikethrough "– 3" renders differently across themes. In light, dark and contrast it shows as "– 3" with a gap and the line only through the 3; in paper and navy it shows as a tight "–3". Use a non-breaking minus and put the strikethrough on the whole token, tight and with tabular figures.
- **"Xem bằng chứng" link:** it sits after the code line that already is the evidence. It reads like a heading for the appeal thread below it, and its teal colour is the same as the link colour. Rename it (for example "Xem trong bài nộp") and place it inline with the "Dòng 8" snippet. Then start the appeal thread with its status chip.
- **Appeal thread:** the left rule, the status chip, the student message and the TA reply in a tinted box form a good structure. However, "Khiếu nại của bạn" and "Phản hồi của TA Lớp 1" use about 12px bold names, smaller than the 14px body text. Make the names the same size as the body, with the time in the secondary colour.
- **"Lịch sử điểm":** a single entry, "3 → 6", followed by mono metadata reads as a fragment. Give each entry a timeline dot/rule, and label it as "Điểm 3 → 6".
- **Collapsed "Ràng buộc" card at the bottom:** the "Hiện ràng buộc" link ends at x≈876 while every other right-aligned element ends at x≈889. Its 44px-tall collapsed card also looks like a broken empty card. Align the link to the 889 edge and add a chevron. Better still, drop this card on the graded page, since C1/C2 are already listed in the deductions.
- **Order of the cards:** "Đề bài" placed after the score block is fine for a closed lab. In the 1366 crop, though, the submit area at the top right ("Nộp bài" disabled plus "Lab đã đóng nhận bài.") drifts: the caption is wider than the button and ends up right-aligned under it. Left-align the caption under the button or put it inside a tooltip-style note box. The disabled button with an explanation is a product constraint and is otherwise rendered fine.
- **Sidebar (1366 crop):** the sidebar auto-scrolls to the active lab, leaving an orphan "còn 3 ngày" line clipped right under the search box. Add a top fade mask, or scroll so the group header stays visible.
- **"Bài nộp của tôi":** "Xem bài" is again vertically off-centre (same fix as on lab-dang-mo).

### loi-404 (full-page 404 error)
- **Illustration:** the face badge (about 100px) is smaller than the "0" it covers, so the bottom of the 0 shows as a crescent under the circle. In light and paper it looks like a rendering error; in dark and navy it reads as a muddy drop shadow. Either make the badge exactly the height of the digits and baseline-aligned so it fully replaces the 0, or drop the hidden 0 and space "4 ⦿ 4" deliberately.
- **Contrast theme:** the 404 digits stay pale grey. That's acceptable for decoration, but give the badge outline the theme's strong border.
- **Text and buttons:** the heading, the one sentence with "(not-found)" and the primary/secondary pair are well balanced. "Quay lại" as a text button sits at a different visual height from the pill button; give it the same padding and a hover background.
- **2560 wide:** the block is centred in a huge canvas and is fine. It is the only full-page layout that is centred rather than anchored next to the sidebar, but that is acceptable for error screens.
- **Character:** the code-bracket sad face is on-brand and current. Good.

### loi-mang (server/network error)
- **Same crescent problem** on the "503" illustration as on loi-404.
- **Code and slug don't match:** the big "503" sits next to the slug "(internal)", which is normally a 500. Make the number match the slug, or show "5xx" or a non-numeric illustration for network/server errors.
- **Breadcrumb:** "Lớp học › Lab" uses a placeholder "Lab". Either show the requested lab's name if it is known, or end the breadcrumb at "Lớp học".
- **Buttons:** "Thử lại" as the primary action next to "Về Lớp học" is correct, and the order matches 404. Good.

### bang-giao-dien (Appearance panel)
- **Theme grid:** a 3+2 layout leaves an empty cell, and "Tương phản cao" wraps onto two lines while the other labels take one, so the label baselines don't line up. Use a 5-across row of smaller swatches with labels underneath, or a 2-column grid with short labels ("Tương phản").
- **Two meanings of "Mặc định":** the top-right reset button is "Mặc định", and so is the first spacing option. Rename the reset button to "Đặt lại" and give it a reset icon.
- **Selected-state fill:** the cool mint fill clashes with the warm cream in paper, and the dark green fill looks off-palette in navy. Derive the selected fill from each theme's accent at low alpha, or use only a 2px accent border with a check mark.
- **Theme thumbnails:** they are small, and the light and contrast ones are nearly identical. Show the contrast thumbnail with a thick black border and pure white so it differs at a glance.
- **Font previews:** "Aa ươ ữ ặ" for each font is a thoughtful Vietnamese-specific touch. In the Mono preview, the letter-spacing makes the sample look broken; reduce the gaps.
- **Nền động toggle:** the label and caption are clear. The panel appears without any visual tie to its trigger, but the highlighted "Giao diện" button in the sidebar footer partly provides that link. Fine.
- **Character:** this feels designed, more than a generic settings list.

### theme-sang (light)
- Layering of page, sidebar, card and inputs is clear: off-white page, beige sidebar, white cards.
- Secondary text is legible. Teal, amber and red are used with restraint.
- The weakest point is the empty space at wide viewports.

### theme-toi (dark)
- The warm charcoal is pleasant for long sessions. Secondary text is bright enough, and the light teal button with dark text works.
- The sidebar and cards are close in tone; the sidebar border does the separating work.
- The dialog and code surfaces lack separation, as noted above.
- The status chips (red RE, amber TLE) are nicely desaturated.

### theme-paper (warm cream)
- Cards are cream on a cream page, so separation relies almost entirely on hairline borders. Raise the contrast between card and page by about 3% luminance, or add a subtle shadow.
- The mint selected state and the blue "judging" chip feel cold on this palette. Warm them.

### theme-navy (dark navy)
- Good legibility, and the amber deadline text on navy is attractive.
- The green "Đang mở" pill and the green selected state in the panel fight with the navy. Shift them towards teal or cyan.
- The slate-blue 404 digits are the best rendering of the error illustration across themes.

### theme-contrast (high contrast)
- Outlined chips and the 2px black active outline in the sidebar are right.
- Some things stay soft: secondary metadata text (for example "CTDL & GT · Nhóm 2") is still mid-grey, deduction pills stay filled grey, the 404 digits are pale, and the panel's selected state is the soft mint.
- Push secondary text to at least 7:1 and make every pill outlined.
- There is no dark high-contrast variant. Fine if that's intentional.

## The 5 most important fixes, in order
1. **Error illustration finish:** make the face badge fully replace the "0", at the same height and baseline, so no crescent shows. Also make "503" match its "(internal)" slug, or stop showing a number for server errors.
2. **Deduction and appeal block on the graded page:**
   - Render the removed deduction the same way in every theme (tight "−3", strikethrough on the whole token).
   - Move or rename "Xem bằng chứng".
   - Raise the appeal author names to body size.
   - Fix or remove the misaligned collapsed "Ràng buộc" card.
3. **Selected-state colours per theme:** take the panel's and active items' selected fill from each theme's own accent, instead of mint in paper and dark green in navy. Make every chip and pill in the contrast theme outlined, and its secondary text darker.
4. **Submission row affordance and chip semantics:** turn "Xem bài" into a real button or a clickable row, centre it vertically, and give "Đang được tính" / "Được tính" one name and a form that can't be confused with a judge status.
5. **Code dialog polish:** remove the gutter gap, add right padding and a horizontal-scroll hint, put the lab name in the title, separate the code surface from the dialog surface in dark (and restore the footer divider), and drop the redundant "Đóng" button unless the footer gets real actions.
