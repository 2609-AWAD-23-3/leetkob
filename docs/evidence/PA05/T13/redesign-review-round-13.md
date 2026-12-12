# Redesign T13 — reviewer vòng 13 (vòng 10 của Vỹ: Giấy mặc định, nền động toàn app)

Reviewer mới chỉ nhận 10 ảnh và rubric, không nhận code hay review trước.

Ảnh gồm:

- Giấy ở 1366 và 2560: trang chủ, lab đang mở, thẻ điểm, 404;
- trang chủ ở Tối và Đêm xanh có nền động, 1366.

Bản được chụp:

- **Giấy:** nền kem `#f6e7cf`, mực `#28190f`, sidebar `#eedbc0`.
- **Nền hạt:** cùng màu `--particle` (bậc 8), độ mờ 60%, trang lab 35%.

Phần dưới là nguyên văn kết quả.

---

# Review round 13: paper as default theme, plus the particle background

All 10 screenshots were reviewed: paper at 1366 and 2560 for all four screens, plus dark ("toi") and navy at 1366 for lop-hoc only. Only lop-hoc was captured in toi and navy, so the dark-theme rows rest on one screen each.

## Scores

| Item | 1 Hierarchy | 2 Grouping | 3 Alignment/rhythm | 4 Colour | 5 Typography | 6 Consistency | 7 Finish | 8 Character |
|---|---|---|---|---|---|---|---|---|
| lop-hoc | 4 | 4 | 4 | 4 | 3 | 4 | 4 | 3 |
| lab-dang-mo | 4 | 4 | 3 | 3 | 3 | 3 | 3 | 3 |
| lab-diem-khieu-nai | 4 | 4 | 3 | 4 | 4 | 3 | 3 | 3 |
| loi-404 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| theme-paper | 4 | 4 | 4 | 4 | 3 | 4 | 4 | 3 |
| theme-toi + particles | 4 | 3 | 4 | 3 | 3 | 4 | 4 | 3 |
| theme-navy + particles | 4 | 4 | 4 | 4 | 3 | 4 | 4 | 4 |
| particle background | 3 | 3 | 2 | 2 | 4 | 2 | 2 | 3 |

## Problems by item

### lop-hoc
- **Page title vs section heading:** "Lớp học" (about 30px) and "Đang mở" (about 20px) are too close in weight. "2 lớp" under the title is so faint and small that the title block feels empty. Make the title one step bigger or heavier, or put the count inline after the title ("Lớp học · 2 lớp").
- **Hero card accent bar (1366 and 2560):** the brown left bar follows the rounded corner, so it tapers into a thin crescent at the top and bottom. Draw it as a separate inset bar (straight, inset about 8px from the top and bottom), or remove the left radius on that side.
- **Hero card vs list:** the hero card and the list card below have the same surface, border and radius, with only about 12px between them. "HẠN GẦN NHẤT" is the only signal. Give the hero a faint warm tint (a deadline tint) or a stronger border so it reads as a different object.
- **2560, two columns:** open rows are about 85px tall and closed rows about 73px, so the row lines in "Đang mở" and "Đã đóng" never line up. Use the same row height in both columns.
- **2560:** below about y=750 the page is roughly 650px of empty cream with only dust dots. Nothing structural is needed (content stays anchored), but this is where the particles are most visible, which makes the emptiness look dirty rather than calm.
- **2560 "Lớp của bạn" cards:** the teal "Xem tất cả (9) →" links are the only teal text links on this page. Elsewhere, list rows are fully clickable with no link affordance. Pick one pattern.
- **Sidebar:** the class name "CTDL & GT · Nhóm 2 (CS163)" breaks onto two lines, leaving "(CS163)" alone on its own line. Every lab item takes two to three lines. The sidebar reads as busy next to a calm main area. Truncate class names to one line with a tooltip, or drop the course code in the sidebar.

### lab-dang-mo
- **Right column misaligned (1366 and 2560):** the "Bài nộp của tôi" card ends about 8px left of the "Nộp bài" button's right edge (1318 vs 1326 at 1366; 1911 vs 1920 at 2560). Align the card to the same right edge as the header action.
- **Submission rows at 1366:** "queued · chờ chấm" and "Đang được tính" wrap onto two lines, so the first row is about 30px taller than the others. At 2560 they sit on one line. Either keep the status chip on its own line and move "Đang được tính" next to the hash and time, or let the left column take less width.
- **"Xem bài":** dark ink, no underline, no teal. It looks like a label, not a link. On the next screen "Xem trong bài nộp" is teal. Make "Xem bài" a link-styled action (teal) or a quiet ghost button, consistently.
- **Ràng buộc card:** the "-3" and "-4" values are outlined pills that look like buttons or inputs, a different visual language from the "C1" and "C2" chips on the left. On the marks page the same values are plain red numbers. Use plain right-aligned numbers here too, in muted ink: they are rules, not deductions yet.
- **Chip colours (seven hues in one column):** beige (queued, CE), blue (judging), red (failed, RE, WA), orange (TLE), green (AC). CE is beige like queued, which reads as "pending" rather than "error". WA and RE are the same pink. Group them by meaning: neutral for pending, one red for all errors, amber for TLE/MLE, green for AC, and use the code text to tell errors apart.
- **Time line:** "hôm nay 20:16:16 GMT+7" mixes the sans word with mono digits at almost the same size, which looks jittery. Seconds are noise for a student. Show "hôm nay 20:16 GMT+7" and keep seconds in a tooltip.
- **Card headers:** "Đề bài", "Ràng buộc" and "Điểm" are 16px medium, barely heavier than the 16px body. Either make them a small-caps or uppercase label (like "TRẠNG THÁI") or make them 17–18px semibold.
- **2560 Đề bài:** the text measure is capped (good), but the card is about 1020px wide, so about 120px of the card is ragged empty space. Narrow the left column or let constraints and score sit beside it.
- **"Trực tiếp" dot:** the green dot next to it is the same green as AC. Use a pulsing teal or neutral dot so "live" is not confused with "accepted".

### lab-diem-khieu-nai
- **Struck-out "−3" (C1, both widths):** the strikethrough falls on the minus sign, so it reads as "=3" or "≡3". Strike the whole token with an offset line, or show "−3 → 0" in muted text next to "đã gỡ".
- **Sidebar at 1366:** the list is auto-scrolled so the class header ("CTDL & GT · Nhóm 2") is off-screen and the list starts mid-group at "Đếm từ". The student loses context. Keep the class header sticky, or scroll so the active item's parent header stays visible.
- **Separators:** the deduction rows use dashed dividers while every other divider is solid. Use dashed for only one meaning, or drop it.
- **Score band:** the tinted "Tổng điểm" band is good. But the "Khiếu nại tới 18/12/2026 18:16 GMT+7 / còn 5 ngày" lines read as body copy, and the appeal deadline matters. Give "còn 5 ngày" the same countdown styling as on the home page (brown when close).
- **"Điểm gốc · bài được tính" row:** "10" is semibold at the same size as the deductions, so it looks like a total. Make it muted so "6 / 10" stays the only big number.
- **Appeal thread:** the thread's left rule starts at the chip, not at "Xem trong bài nộp". The "Phản hồi của TA" box is an extra tinted box inside the thread. That makes three nesting levels (card, rule, tinted box). Drop the tint and use indent plus a label.
- **"Chờ quyết định" chip:** amber with a clock icon, the same treatment as TLE amber. That is acceptable, but it competes with the red "−4" on the same row. That is two warm alerts for one item.
- **2560:** "Đề bài" starts at about y=1250 under a long score card. Good order, but there is no visual break: the card stacks look identical. A short section label above "Đề bài" would help.
- **Header:** the disabled "Nộp bài" ghost button plus its explanation is fine (product constraint). The explanation is right-aligned under the button and sits close to the meta strip's baseline. Add 4px.

### loi-404
- **Best screen this round:** the face-in-the-zero idea is charming and on-brand.
- **The two "4"s** are tan at very low contrast and slightly heavier than the circle's outline. The left "4" is cut by the circle unevenly (more overlap than on the right). Centre the circle exactly in the "0" slot.
- **Particles** are densest around the illustration at 1366 (about 10 dots within 200px of the circle). There they read as dust around the illustration, not as background. Keep a clear radius around the hero.
- **Spacing:** the heading-to-sentence-to-buttons spacing is fine. "Quay lại" is a text button with a chevron next to a filled pill. Make it a ghost pill so the two read as a pair.
- **Footer:** "Phiên bản 745610d pa5" sits at the very bottom on a hairline. At 1366 it is about 20px from the edge, so it looks clipped. Add bottom padding.

### theme-paper
- **Identity:** it does read as warm and not plain light: cream page, tan sidebar, lighter cream cards, brown ink, teal primary. The teal plus brown pairing is good and distinctive.
- **Sidebar vs page:** the step is small (tan vs cream, roughly ΔL 3–4). At 2560 the sidebar reads mainly through its border. Darken the sidebar a touch or give the page a subtle paper texture so the three layers (sidebar, page, card) are obvious without borders.
- **Cards:** the card fill is nearly white-cream with 1px warm borders and a large radius. It looks like a generic light UI tinted beige. Paper identity would come from details, not hue: a slightly heavier bottom border or offset shadow (like card stock), a serif or humanist display face for page titles ("Lớp học", "Đếm từ", "Ngăn xếp"), or ruled-line dividers. Right now only the colour says "paper".
- **Logo:** the gradient (orange to gold with a teal glyph) is the only gradient in the theme and looks glossy against the flat paper. Use a flat brown or ink mark in this theme.
- **Muted text:** muted grey-brown (for example "Kỹ thuật lập trình · Nhóm 1", "4 đang mở · 1 sắp hết hạn") is close to the minimum contrast on cream, especially in the 13px sidebar text. Darken muted ink by one step.
- **Status chips:** the blue "judging" and the pink chips have cool or saturated backgrounds that are not tuned to paper; they look pasted in from a light theme. Warm the tints, for example a dusty blue and a brick red.

### theme-toi + particles
- **Layering:** card fill vs page vs sidebar are all within a few lightness points. The sidebar is almost the same as the page, and the cards are only marginally lighter. Grouping depends on borders. Raise the card surface by about 3–4% L.
- **Accents:** the brown countdown ("còn 2 giờ") becomes peach-orange and the primary becomes mint-teal with dark text. That is fine, but the mint "Vào lớp" pill is brighter than anything else and pulls focus from the hero deadline.
- **Particles** are almost invisible (I found about 3 dots: about (723,33), (771,150), (284,693)). They add nothing here and need not render, or they could be slightly brighter so they read as intent.
- **Text weights:** row titles are semibold white and look heavier than in paper. The weights do not change per theme; dark backgrounds just make them look bolder. Drop to medium in dark themes.

### theme-navy + particles
- **Most coherent dark theme:** the blue-grey layering is clearer than toi, and the dots read as faint stars, which suits a navy night sky. This is where the particle idea works.
- **Sidebar status dots** become cyan in navy (green in paper). The meaning is unchanged but the colour is inconsistent. Fine if intentional; make sure AC green stays green elsewhere.
- **Hero accent:** the peach/orange hero accent on navy is a complementary colour, and it works. The "còn 21 giờ" orange on the next row competes. Consider making only the hero orange and using plain ink for 21 hours.
- **Typography:** same over-bold row titles as toi.

### particle background
- **Paper, still frame:** the dots look like dust or dirt specks on the screen, not a deliberate texture. They are brown, about 2px, randomly spaced with clumps, at roughly the same tone as the muted text. At 2560 the large empty area makes this very obvious (dozens of specks across about 600×700px). On a cream "paper" surface, random brown dots read as foxing or dirty paper, which is the opposite of "polished".
- **Placement:** several dots sit right against content: between title and section (1366 lop-hoc, about (495,170)), in the header bar (404, about (1125,41) and (1233,24)), and in the 25px gutter between the lab columns (1366 lab, about (913,468)). Respect a margin of about 24px around cards, text and the top bar.
- **Lab reading page:** it is meant to be fainter, but at 2560 lab-diem-khieu-nai the specks are still clearly visible in the right-hand empty area.
- **Consistency:** the effect is very visible on paper, invisible on toi and pleasant on navy. One setting is clearly not tuned for three themes.
- **Readability:** no dot sits on top of cards, so reading text is not directly affected, which is why typography scores 4. Motion could still distract in peripheral vision during long reading. Respect `prefers-reduced-motion` and consider pausing on the lab page.
- **Suggestions:** for paper, replace the dots with either (a) a very fine static paper-grain or fibre texture (much smaller, more uniform, under about 3% contrast), or (b) far fewer, larger and softer dots (blurred, low alpha) that read as light motes rather than specks. Keep the star-like dots for navy, and bring toi up to a visible but faint level, or switch them off there.

## The 5 most important fixes, in order

1. **Change the particles on paper.** The current brown specks read as dust or dirt, especially at 2560. Replace them with a subtle static paper grain or a few soft blurred motes, keep a clear margin around content and the top bar, and tune density and alpha per theme (keep navy's stars, make toi's visible or turn them off).
2. **Give paper an identity beyond hue.** Add a display face (serif or humanist) for page titles, a stronger sidebar/page/card step (darker sidebar, card-stock bottom edge or shadow), a flat ink logo, and status-chip tints warmed to the palette.
3. **Fix the lab page alignment and row rhythm.** Align the right card with the "Nộp bài" button's right edge, stop the chips wrapping at 1366 so submission rows are equal height, and use one link style for "Xem bài" and "Xem trong bài nộp".
4. **Clean up the deduction display.** Replace the struck-out "−3" (reads as "=3") with "−3 → 0" or a full-token strike, use plain numbers in "Ràng buộc" instead of button-like pills, use one divider style, and mute the "Điểm gốc 10" row.
5. **Strengthen the type hierarchy and sidebar.** Make page titles clearly bigger than section heads and card headers clearly bigger than body text. Keep class names to one line in the sidebar and keep the class header visible when the list auto-scrolls to the active lab (1366 closed-lab screen).
