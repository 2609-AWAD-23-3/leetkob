# Redesign T13 — reviewer vòng 9

Vòng này sửa theo góp ý của Vỹ sau khi bấm thử bản local. Reviewer mới chỉ nhận 26 ảnh và rubric, không nhận code hay review trước.

Ảnh chỉ chụp các màn bị ảnh hưởng:

- trang chủ;
- hộp chi tiết bài nộp khi đã cuộn;
- thẻ điểm có khiếu nại;
- 404 và lỗi mạng;
- bảng Giao diện;
- trang chủ và trang lab ở các theme Giấy, Đêm xanh, Tương phản cao.

Mục 1–2 (thẻ “Hạn gần nhất”, header hộp code) do Codex làm song song. Ảnh có cả phần đó vì cùng worktree. Phần dưới là nguyên văn kết quả.

---

I opened all 26 images: light and dark at 1366 and 2560, and paper, navy and high contrast at 1366 for the home and open-lab screens only. Paper, navy and high contrast were not captured on the dialog, marks, error or Appearance screens, so those theme rows rest on two screenshots each.

## Scores

| Row | Hierarchy | Grouping | Align/Spacing | Colour | Type scale | Consistency | Finish | Character |
|---|---|---|---|---|---|---|---|---|
| lop-hoc | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 3 |
| lab-dang-mo | 4 | 4 | 3 | 3 | 3 | 3 | 4 | 3 |
| xem-bai-cuon | 4 | 4 | 3 | 4 | 3 | 3 | 3 | 3 |
| lab-diem-khieu-nai | 4 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| loi-404 | 4 | 4 | 4 | 4 | 3 | 3 | 2 | 3 |
| loi-mang | 4 | 4 | 4 | 4 | 3 | 3 | 2 | 3 |
| bang-giao-dien | 4 | 4 | 3 | 4 | 3 | 3 | 3 | 4 |
| theme-sang | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 3 |
| theme-toi | 4 | 4 | 4 | 3 | 4 | 3 | 3 | 3 |
| theme-paper | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| theme-navy | 3 | 4 | 4 | 3 | 4 | 3 | 3 | 3 |
| theme-contrast | 2 | 4 | 4 | 2 | 4 | 2 | 3 | 2 |

## Problems by row

**lop-hoc (student home)**
- **Header area:** "Lớp học" with "2 lớp" under it, then about 60px of empty space before "Đang mở". "2 lớp" adds nothing because the class count is already in "Lớp của bạn". Remove it or replace it with something useful (for example "3 lab đóng trong tuần này"), and close the gap to about 32px.
- **Sidebar vs. main column:** the expanded sidebar class shows the same four open labs with the same countdowns as the "Đang mở" list. At 1366 the student reads the same list twice side by side. Collapse classes in the sidebar by default on the home page, or show only the lab names there with no "còn x ngày".
- **Sidebar labels:** long lab names ("Chuỗi con dài nhất không lặp ký tự", "Smoke test T04 nộp bài và chấm trực tiếp") wrap to two lines plus a countdown line, so each item takes three lines. Truncate to one line with an ellipsis and a tooltip.
- **2560, "Đã đóng" card:** the right column of each row shows only "đóng 20 giờ trước", while open rows show a relative time plus the full date in mono. Add the date line (in mono, with GMT+7) so both lists share the same row structure. The right column also ends far above the left column; that is fine, but the gap makes the two halves feel unbalanced.
- **2560 width:** content is capped at about 1600px and anchored left, which is correct. The roughly 640px of empty space on the right plus the footer at the very bottom ("Phiên bản 745610d pa5") makes the page look unfinished. Consider a slightly wider cap (about 1760px) or a third column for "Lớp của bạn".
- **Nearest-deadline card:** works well. "còn 1 giờ" in large amber is the clear focal point. Minor: the accent bar is cut by the corner radius into a sliver at the top and bottom. Inset the bar or square off its ends.

**lab-dang-mo (open lab)**
- **Meta strip:** values are styled differently. "còn 3 ngày" is bold sans, the date is mono, "1 s" is mono with a double-width gap, and "256 MB" is lighter grey than the other values. Use one weight and colour for every value, and put a thin space between number and unit.
- **Submission chips:** "queued · chờ chấm", "judging · đang chấm" and "failed · lỗi chấm" are noisy: two languages in one chip. Verdict codes (AC/WA/…) are fixed, but these pipeline states are not. Show Vietnamese only and put the slug in a tooltip.
- **First submission row:** "Đang được tính" uses the same grey pill as the status chip, so it reads as a second status. Restyle it as a text tag (for example an outlined "★ được tính"), or show it only on the counted row with a different shape.
- **"Xem bài":** a plain bold label with no button look and no hover hint in the static view. Make the whole row clickable with a chevron, or give "Xem bài" a ghost-button outline.
- **Ràng buộc card:** the "-3"/"-4" chips are red text on a neutral grey background, which is a different style from the marks screen (see below). Pick one way to show a deduction.
- **Sidebar active item:** it has a border, a filled background and a teal left bar. Three cues at once is heavy. Keep the background and the bar, and drop the border.

**xem-bai-cuon (submission dialog, code scrolled)**
- **Sticky header:** it sits flush with the top of the scroll area. There is no gap above it and no code shows through above or behind it. But half of line 3 ("#include <vector>" and the gutter "3") shows clipped directly under the header edge with no shadow or fade, so the text looks cut rather than scrolled under. Add a 1px shadow or an 8px fade under the sticky header while scrolled.
- **Gutter:** there is a strip of about 5px between the card's left border and the line-number background. Make the gutter background run to the card edge.
- **Right edge:** line 26 (`out.push_back({p->word, p->count});`) runs into the card border with no right padding and no visible horizontal-scroll cue. Add padding plus a right fade or a visible scrollbar.
- **Header row:** the date (`12/12/2026 18:30:48`) is larger and bolder than the hash, which is the identifier. Make the date the secondary size so the hash leads.
- **Dark dialog:** the panel is almost the same colour as the dimmed page behind it, so it barely lifts off the background. Add a 1px lighter border and a stronger shadow. The light version has a divider above the "Đóng" footer; the dark version has none.

**lab-diem-khieu-nai (published marks with appeals)**
- **C1, removed deduction:** "−3" with a strikethrough merges the minus sign and the strike line into a "=3"-looking glyph. Show the number muted without a strike, plus the "đã gỡ" chip, for example "~~3~~" in a different style, or "0 · đã gỡ −3".
- **C2 deduction:** "−4" is bare red text, while C1 uses a chip and lab-dang-mo uses grey pills. Use one deduction style across both screens (for example a red-tinted pill "−4" everywhere, with removed deductions in a neutral pill).
- **Appeal threads:** the student message and the TA reply ("TA Lớp 1 · 12/12/2026 14:34 GMT+7 / Khoản trừ được gỡ…") are styled the same and sit flush left with the deduction text, so it is hard to tell who said what. Put the appeal in an indented thread with a left rule, a small role label (Em / TA) and a tinted background for the TA reply.
- **Separators:** solid rules between deductions, dashed rules between evidence and appeal, and a grey band for the total. Three separator styles in one card. Keep solid between deductions and use spacing elsewhere.
- **Lịch sử điểm:** shows only "3 → 6". The first published score entry is missing, so the history does not explain where 3 came from. "TA Lớp 1 · date" sits on the same line as the score, which is cramped. Put the actor and time on their own small line, and add the initial "Công bố: 3" entry.
- **Bottom "Ràng buộc" card:** "Hiện ràng buộc" sits about 33px from the right edge, while every other card uses about 20px. Align it, and add a chevron so it reads as an expander.
- **Full-page view:** the right column "Bài nộp của tôi" ends at y≈540 and leaves about 1000px of empty space. Make it sticky.
- **Header:** the disabled "Nộp bài" button plus the caption "Lab đã đóng nhận bài." is redundant with the "Đã đóng" status. Replace both with the caption alone, or with a quiet lock badge.
- **Dark theme:** the AC chip (dark green fill, green text) and the "Đã công bố" chip have low contrast. Raise the text lightness.

**loi-404**
- **Illustration:** the outlined "4" digits show internal contour lines: a diagonal crossing inside the counter where the glyph's overlapping outlines meet. This looks like an outline-font artefact, and it shows in light, dark and at 2560. Draw the digits as SVG, use a filled tint instead of an outline, or use a font with merged contours.
- **Middle "0":** the mascot circle sits slightly off the "0" outline behind it, so there is a doubled ring, like a misregistered print. In dark it reads as a murky coin. Centre the mascot exactly on the 0, or remove the 0 outline.
- **Slug:** "(not-found)" is bold mono near-black, heavier than the sentence it belongs to. Make it regular weight in the muted colour.
- **Character:** neat but generic: a frowning logo between big numerals. One small product touch would make it feel designed for this app, for example a terminal-style line `exit 404` or a mascot pose that refers to C++.
- **Constraint check:** the one-sentence-plus-slug format renders correctly. The content is centred in the content area rather than anchored to the left edge next to the sidebar. At 2560 that centre does line up with the capped column, so it is acceptable, but it is a different layout model from the other pages.

**loi-mang**
- The same contour artefacts as 404 on the "5" and "3", plus the same offset ring.
- **Punctuation:** "Máy chủ đang gặp lỗi (internal)" has no full stop, while the 404 sentence ends with "." before the slug. Use the same punctuation on both.
- **Buttons:** the primary "Thử lại" has no icon, while "Về Lớp học" on the 404 page has a chevron. Add a refresh icon to "Thử lại".
- **Breadcrumb:** "Lớp học › Lab" shows a placeholder "Lab". Show the lab name if it is known, or end the breadcrumb at "Lớp học".
- **Numeral:** a big "503" for something called a network error. If this screen is also used when the student is offline, the numeral is wrong. Use a wifi-off style illustration for client-side network failures.

**bang-giao-dien (Appearance panel)**
- **Section label:** "THEME" is English next to "PHÔNG CHỮ", "CỠ CHỮ" and "KHOẢNG CÁCH CHỮ". Use "CHỦ ĐỀ" or "MÀU GIAO DIỆN".
- **Theme grid:** it is 3+2 with an empty slot, and row 2 tiles are taller because "Tương phản cao" wraps to two lines. Use a fixed tile height and a shorter label ("Tương phản"), or a five-column or 2×3 grid with a "Theo hệ thống" tile in the empty slot.
- **No close or reset:** there is no close button or "Mặc định" reset in the panel header. Add an X and a reset link.
- **Dark knob:** in dark, the "Nền động" toggle knob is dark on teal, which reads as off at a glance. Use a light knob.
- **Elevation:** there is no backdrop and the panel overlaps the page. In dark the panel has about the same lightness as the page cards. Add a stronger shadow or border, or a light scrim.
- **Strengths:** the font previews ("Aa ươ ữ ặ") are a good touch for Vietnamese, and the segmented controls are clean. The panel's top edge sits 12px from the viewport while the trigger sits at the bottom; consider anchoring it upward from the trigger.

**theme-sang (light)**
- Solid. The secondary grey text (meta lines, "hôm nay …") is just adequate. Darken it one step for long sessions.
- Status pills are restrained and the amber deadline colour has a clear meaning.
- The page, sidebar and card layers are distinct but low-key. The sidebar background and page background are very close; add a hairline border to the sidebar, or make it a touch darker.

**theme-toi (dark)**
- The warm brown-black is pleasant and the secondary text is readable.
- Card vs. page separation relies only on a 1px border; the card fill is barely lighter. Lift the card surface about 3% more.
- Weak chips: the AC chip (green on dark green), "Đã công bố", and the "CE" grey pill.
- The modal does not lift off the page (see xem-bai-cuon).
- The teal primary button with dark text is fine. "còn 1 giờ" in peach works well.

**theme-paper**
- The best of the alternative themes: calm and well layered (cream page, lighter card, beige sidebar). Pills keep their meaning.
- Minor: the sidebar and the Appearance trigger are close in tone to the page.
- Only 2 screens were captured; still needs checking on the dialog and marks screens.

**theme-navy**
- The "judging · đang chấm" pill (blue on navy) almost disappears. Use a lighter text and a more saturated fill for blue states in this theme.
- Card, page and sidebar are all close blue-greys, so layering is weak. Raise card lightness or add a border tint.
- The "Trực tiếp" green and "Đang mở" pill are fine. The amber "còn 1 giờ" reads well.

**theme-contrast (high contrast)**
- It barely differs from light. Secondary text (meta lines, "2 lớp", the "Kỹ thuật lập trình · Nhóm 1" line) is still mid-grey, and the chips ("CE", "queued", "Chưa công bố") are still pastel on grey.
- Only the borders and the button got darker. That does not count as a high-contrast theme.
- Make all text at least 7:1 against its background, give chips solid borders or inverse fills, give the selected sidebar item a thick outline, and add visible focus rings.

## Top 5 fixes, in order

1. **Make the high-contrast theme actually high-contrast.** Near-black secondary text, outlined or inverse status chips, a thick selection outline, and visible focus rings. Today it is a relabelled light theme, which is an accessibility failure.
2. **Fix the error illustrations.** Remove the internal contour lines in the outlined digits and centre the mascot on the "0" so there is no doubled ring. Then make the slug muted, use the same punctuation in both sentences, add icons to both primary buttons, and use a different illustration for network errors.
3. **Use one deduction style and make appeals readable on the marks page.** One pill style for active and removed deductions, with no strike merging into the minus sign. Show appeals as an indented thread with Em/TA roles. Add the initial entry to "Lịch sử điểm" and fix the misaligned "Hiện ràng buộc".
4. **Finish the submission dialog code view.** Add a shadow or fade under the sticky header and at the right edge (line 26 is clipped), close the strip between card edge and gutter, demote the date below the hash, and give the dark modal a border, a shadow and the footer divider.
5. **Clean up the status and meta language on the lab page.** Vietnamese-only pipeline states (slug in a tooltip), a clearly different marker for "Đang được tính", and the same value style across the meta strip. In the same pass, fix navy and dark chip contrast (judging, AC, CE) and rename "THEME" to Vietnamese in the Appearance panel.
