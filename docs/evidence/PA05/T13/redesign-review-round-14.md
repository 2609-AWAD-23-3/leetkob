# Redesign T13 — reviewer vòng 14 (vòng cuối của phần Giấy mặc định và nền động)

Reviewer mới chỉ nhận 10 ảnh và rubric, cùng bộ màn như vòng 13.

Bản được chụp sau vòng 13:

- **Hạt theo theme**, qua các token `--particle`, `--particle-opacity`, `--particle-density`, `--particle-size` và `--particle-filter`:
  - Giấy: ít hạt (một hạt trên 110 000 px²), cỡ lớn hơn, mờ 1,5 px, độ mờ 45%;
  - Tối: hạt sáng hơn một bậc, độ mờ 75%;
  - Đêm xanh: giữ như vòng 13.
- **Giấy:**
  - sidebar đậm hơn, chữ phụ đậm hơn một bậc;
  - bóng card có mép dưới như giấy bìa;
  - nền chip info, danger và success ấm hơn;
  - tiêu đề trang (h1) dùng Fraunces khi chọn phông Sans;
  - vòng focus đậm hơn để giữ 3:1 trên sidebar mới.

Đây là vòng thứ 2, mức tối đa theo brief, nên dừng ở đây. Phần dưới là nguyên văn kết quả.

---

# Screenshot review, round 14: paper default theme and particle background

I opened all 10 images in the list: paper theme at 1366 and 2560 for all four screens, plus the toi and navy themes at 1366 for lop-hoc only. The particles were judged from still frames, so I could not assess their motion, speed or flicker.

## Scores

| Item | 1 Hierarchy | 2 Grouping | 3 Align/rhythm | 4 Colour | 5 Type scale | 6 Consistency | 7 Finish | 8 Character |
|---|---|---|---|---|---|---|---|---|
| lop-hoc | 4 | 4 | 4 | 4 | 4 | 4 | 3 | 4 |
| lab-dang-mo | 4 | 4 | 3 | 3 | 3 | 3 | 3 | 3 |
| lab-diem-khieu-nai | 4 | 3 | 3 | 4 | 3 | 3 | 3 | 3 |
| loi-404 | 5 | 5 | 4 | 4 | 4 | 4 | 4 | 4 |
| theme-paper | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 |
| theme-toi + particles | 4 | 3 | 4 | 3 | 4 | 4 | 3 | 3 |
| theme-navy + particles | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 3 |
| particle background | 4 | 4 | 3 | 3 | – | 3 | 2 | 2 |

## lop-hoc
- **Sidebar class headers (both widths):** "CTDL & GT · Nhóm 2 (CS163)" wraps to two lines and pushes "4 đang mở · 1 sắp hết hạn" down. Five of the six visible lab names also wrap. The tree is dense and ragged. Fix: widen the sidebar by about 16–24px, or truncate class names on one line with a tooltip, and tighten the line-height of the two-line lab items.
- **Title block:** the "2 lớp" subtitle is weak and leaves an empty gap of about 60px before "Đang mở". Fix: move the count into the title row ("Lớp học · 2 lớp" in muted text) or drop it, and reduce the gap so the open labs come up sooner.
- **Hero card "Hạn gần nhất":** the brown left bar is clipped by the card radius, so it reads as a thick border, not a deliberate accent. Fix: draw it as an inset bar with its own radius, or remove the bar and rely on the "còn 2 giờ" colour, which already carries the urgency.
- **2560 width:** the right half below "Lớp của bạn" and everything under y≈750 is empty paper. With content anchored next to the sidebar (accepted), the "Đã đóng" and "Lớp của bạn" cards look small next to the left column. Fix: give the right column the same visual weight, for example by matching row heights with the left list, or let "Lớp của bạn" show per-class progress.
- **"Lớp của bạn" cards (2560):** the teal "Xem tất cả (9) →" link is the only teal text on the page apart from the CTA. It is fine, but the card has no hover/affordance cue in the still. Fix: make the whole card a link with a subtle border-darkening on hover.
- **Sidebar "Giao diện · Giấy" control:** it is styled as a raised card and is visually heavier than the nav items above it. Fix: flatten it to the nav-item style and keep the value on the right.

## lab-dang-mo
- **"Bài nộp của tôi", first row (1366):** the "queued · chờ chấm" and "Đang được tính" chips wrap onto two lines, so that row is taller than the others and the rhythm breaks. Fix: shorten "Đang được tính" to a small text or icon marker beside the hash, or put it on the meta line instead of as a second chip.
- **"Xem bài" in each row:** it is dark bold text with no link colour, underline or button shape. It is centred vertically while the content on the left is top-aligned. Fix: use the teal link style, or a small ghost button with a chevron, and align it with the chip row.
- **Verdict chips:** RE and WA use almost the same pink-red and cannot be told apart at a glance. CE is tan, the same tan as the neutral "Đang được tính" and "Chưa công bố" chips. Fix: give RE a distinct hue (purple or magenta) and CE a stronger amber, and keep tan only for neutral states.
- **Meta strip (Trạng thái / Hạn nộp / CPU / Bộ nhớ):** values mix bold sans ("còn 3 ngày"), regular mono ("16/12/2026 20:16") and small mono ("GMT+7"). "1 s" and "256 MB" are mono with wide spacing. The baselines of the chip and the text values do not match. Fix: use one value style (sans, tabular numerals) and keep mono only for the timestamp, then align all value baselines.
- **"Ràng buộc" header:** "trừ trên thang 10" on the right is low-contrast and ambiguous. Fix: write "Trừ điểm (thang 10)" and give the −3 / −4 pills a column header, or put the unit inside them.
- **"Điểm" empty card (2560):** a full-width card around 180px tall holds only "Chưa có điểm". Fix: collapse it to a single-line row, or move it into the meta strip as "Điểm: chưa công bố".
- **Statement text:** at about 17px it is larger than the card titles at about 16px, which inverts the hierarchy inside the card. Fix: make card titles 15–16px semibold and body text 15–16px, or make the titles clearly heavier.

## lab-diem-khieu-nai
- **C1 deduction "đã gỡ ~~−3~~":** the strikethrough on "−3" renders as a muddled glyph (it reads like "=3" at 1366). Fix: show the deduction as muted "−3" with the "đã gỡ" chip and no strikethrough, or write it as "−3 → 0".
- **Nesting inside a deduction:** rule → explanation → code line → "Xem trong bài nộp" link → appeal block with status chip → TA reply box makes four visual levels with three different treatments. The link sits between the code and the appeal, so it reads as the appeal's title. Fix: put "Xem trong bài nộp" inline at the right end of the "Dòng 8" code row, and make the appeal a clearly separate sub-card with a heading "Khiếu nại".
- **Separators:** the rows between deductions use dashed rules, while every other divider is solid. Fix: use one divider style. If deductions need extra separation, use spacing.
- **"Tổng điểm" band:** the appeal deadline ("Khiếu nại tới … / còn 5 ngày") sits under "Tổng điểm" in the same muted style, and the countdown is easy to miss. Fix: give "còn 5 ngày" the same deadline accent used on lop-hoc, and label the line "Hạn khiếu nại".
- **"Lịch sử điểm":** a single-item timeline with a bullet dot, "Điểm 3 → 6" and tiny mono meta looks unfinished. Fix: use a proper timeline row (date column plus change plus reason). For a single entry, drop the bullet.
- **Right rail (2560):** "Bài nộp của tôi" ends at y≈500 next to a 1200px-tall left column. Fix: make the rail sticky.
- **Closed button:** the disabled "Nộp bài" with its explanation is fine, but the outline button looks clickable. Fix: lower its contrast further, or use a lock-tinted fill (minor).

## loi-404
- **Strong overall:** the "4 [mascot] 4" composition, serif title, one-sentence message with the slug, and a primary plus a ghost action make this the most polished screen.
- **Mascot circle:** its border is a 2px brown ring, while every card uses a 1px border. Fix: match it to the card border, or drop the ring and rely on the fill.
- **The two 4s:** they are very low contrast tan and a little heavy and blocky next to the refined serif title. Fix: either set them in the serif display face or lower them to about 6% ink so they read as a watermark.
- **Particles:** they are visibly denser here than on the other pages (1366: specks at about (962,466) and (1066,537) close to the title and buttons). Fix: use the same density as the other pages, and keep a clear zone of about 80px around the text block.
- **Footer "Phiên bản 745610d pa5":** fine, but the mono hash is a slightly different size from "Phiên bản". Fix: align the sizes.

## theme-paper
- **Identity achieved:** cream page, darker tan sidebar, lighter cream cards, warm brown borders, serif page titles and teal CTAs give it a recognisable "workbook" feel that is clearly not a plain light theme. Reading comfort is good.
- **Serif titles exist only in paper:** toi and navy use a sans "Lớp học". That is acceptable as theme identity, but the layout metrics differ between themes (title width and height). Fix: either keep the serif in all themes or confirm the line-height matches so the layout does not shift on theme switch.
- **Sidebar contrast:** the sidebar (darker tan) is darker than the page, which is unusual in light UIs and makes it feel heavy next to a lighter workspace. Fix: reduce the tan step by about 30%, or add a subtle inner highlight.
- **Muted text:** metadata such as "CTDL & GT · Nhóm 2 (CS163)", "trừ trên thang 10" and "Phiên bản" is light brown-grey on cream and is near the contrast limit for long sessions. Fix: darken muted ink by about 8–10% (aim for at least 4.5:1).
- **Chip palette:** tan is used for neutral, closed, CE and counts alike. Fix: make neutral chips paler, and reserve a warmer amber for meaningful states.

## theme-toi + particles
- **Layering:** page and sidebar are nearly the same charcoal, separated only by the sidebar border. Cards are only slightly lighter. The paper theme's clear page/sidebar/card layering is lost. Fix: step the surfaces about 3–4% L apart (sidebar < page < card), or darken the sidebar.
- **Particles:** they are white 1–2px specks (for example near the title at about (860,138) and (841,185)) and read as dead pixels or dust on the monitor more than stars. Fix: make them softer (blurred 2–3px, lower alpha), fewer, and keep them away from the title zone.
- **Accent colours:** the peach "còn 2 giờ" plus the light-teal button plus the green sidebar dots on charcoal give three accent hues with no relationship. Fix: tie the sidebar dots to the same teal as the CTA, and keep peach only for urgency.
- **Primary button:** light teal fill with dark text works, but it looks pastel and less committed than the paper button. Fix: use a slightly deeper teal with light text, or keep it but increase the weight.

## theme-navy + particles
- **Most coherent dark variant:** surfaces step well (page < card), blue-white particles fit the night-sky reading, and the teal plus peach accents sit fine on navy.
- **Sidebar vs page:** the sidebar is the same navy as the page. Fix: as in toi, add a small surface step.
- **Theme name:** "Đêm xanh" in the sidebar control is fine, but the theme has no special motif beyond its colour. Fix: if particles are the motif, make them slightly more star-like (varied sizes, a rare 3px one).
- **Muted text:** the slate metadata text is close to the contrast limit. Fix: raise it by about 5–8%.

## particle background
- **Still-frame value:** in every still the particles are 1–2px isolated dots at random positions. They do not read as a designed motif. On paper they look like specks of dirt or compression artefacts, and on toi like dead pixels. They add almost no character while carrying a small "dirty screen" risk.
- **Distribution:** dots land close to titles and headings (paper lop-hoc (672,216) beside "Đang mở 5"; toi title area; 404 around the message). Fix: keep a soft exclusion zone around the header and title block, or bias density toward the outer gutters and the empty right band on wide screens, where they could actually fill dead space.
- **Paper theme:** fix: either replace the dots with a paper-appropriate texture (very faint fibre or grain, or slow-drifting soft blobs 6–12px at around 3% alpha), or turn the particles off by default on paper and keep them for the dark themes, where "stars" make sense.
- **Lab reading page:** it is correctly fainter there and does not hurt reading. Keep that.
- **Header strip:** dots appear in the band between the header rule and the page title (paper lab page, about (759,68)). Fix: start the particle canvas below the title block, or fade it out toward the top.
- **Motion (not visible in stills):** make sure they honour `prefers-reduced-motion` and stay slow (no twinkle), because a twinkling 1px dot reads as a defect.

## Five most important fixes, in order
1. **Particles:** redesign them as a deliberate motif instead of 1–2px specks: soft, slightly larger, low-alpha forms; a clear zone around the title and header; extra density in empty gutters. On paper, use a grain or fibre texture or switch them off by default. As they are, they score lowest of all rows and risk reading as screen dirt or dead pixels.
2. **Verdict and state chip palette:** give RE and WA distinct hues, separate CE from the neutral tan, and keep tan only for neutral states. This affects the most-used screen (lab-dang-mo) in every theme.
3. **Submission rows:** turn "Xem bài" into a visible link or ghost button aligned with the chip row, and stop the second chip ("Đang được tính") from wrapping and breaking the row height.
4. **Deduction and appeal block:** fix the struck "−3" rendering, move "Xem trong bài nộp" inline with the code line, make the appeal a clearly titled sub-card, and replace the dashed separators with the solid style used elsewhere.
5. **Surface layering and muted contrast across themes:** step sidebar/page/card apart in toi and navy as clearly as paper does, tone down the paper sidebar's tan weight a little, and darken muted metadata text in all themes to at least 4.5:1 for long sessions.
