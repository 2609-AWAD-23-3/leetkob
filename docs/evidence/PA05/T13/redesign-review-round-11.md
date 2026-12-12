# Redesign T13 — reviewer vòng 11

Reviewer mới chỉ nhận 35 ảnh và rubric, không nhận code hay review trước.

Ảnh chụp bản sau vòng 10:

- **Minh hoạ lỗi:** logo thay chữ số 0 ở giữa, nên không còn vành lệch.
- **Khoản trừ đã gỡ:** gạch cả “−3”.
- **Thẻ Điểm:**
  - đổi thành “Xem trong bài nộp”;
  - tên người khiếu nại và phản hồi bằng cỡ chữ thân;
  - lịch sử điểm dạng dòng thời gian;
  - nút “Hiện ràng buộc” có chevron.
- **Bảng Giao diện:**
  - chủ đề dạng danh sách có ô xem trước;
  - mục chọn chỉ có viền;
  - “Đặt lại” có icon.
- **Theme Giấy và Đêm xanh:** card Giấy tách nền hơn; nhãn Đang mở của Đêm xanh ngả cyan.

Phần dưới là nguyên văn kết quả.

---

# Design review of round r11 screenshots (35 images, 5 themes, 1366 and 2560 widths)

## Scores

| Row | 1 Hierarchy | 2 Grouping | 3 Align/rhythm | 4 Colour | 5 Type scale | 6 Consistency | 7 Finish | 8 Character |
|---|---|---|---|---|---|---|---|---|
| lop-hoc | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 3 |
| lab-dang-mo | 4 | 4 | 4 | 3 | 4 | 4 | 4 | 3 |
| xem-bai-cuon | 3 | 4 | 3 | 4 | 4 | 4 | 3 | 3 |
| lab-diem-khieu-nai (+full) | 4 | 4 | 3 | 4 | 4 | 3 | 4 | 3 |
| loi-404 | 4 | 4 | 4 | 3 | 4 | 4 | 4 | 4 |
| loi-mang | 4 | 4 | 4 | 3 | 4 | 3 | 4 | 4 |
| bang-giao-dien | 4 | 4 | 4 | 4 | 4 | 4 | 3 | 4 |
| theme-sang | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 3 |
| theme-toi | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 |
| theme-paper | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 3 |
| theme-navy | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 |
| theme-contrast | 4 | 4 | 4 | 3 | 4 | 4 | 4 | 3 |

Nothing scores 5. Nothing is broken either. Each row is held back by a few concrete details.

## Problems by row

**lop-hoc**
- **"Hạn gần nhất" card, left edge:** the thick brown bar follows the 16px corner radius, so its ends curve at the top and bottom. This "border-left on a rounded card" look is dated. Inset the bar instead: 3–4px wide, about 12px from the top and bottom, with rounded ends. Or drop the bar and rely on the tinted "còn 1 giờ" plus the label.
- **Header area:** "2 lớp" is a lonely 14px line under the H1. The gap from there to "Đang mở" is about 60px, larger than any other gap on the page. Cut it to about 32–40px, or put "2 lớp" next to the H1 as a muted count.
- **1366 width:** the sidebar repeats the main list almost line for line (same labs, same "còn N ngày"). Consider showing only the class names in the sidebar on this route, or collapsing the open-lab subtree there, to reduce visual noise.
- **2560 width:** content stops at about 1920px, which leaves a 640px empty strip on the right. The top bar divider and the footer still run the full width. The anchoring is allowed by product decision, but stop the header divider and the footer rule at the content width too, so the column reads as one deliberate block.
- **2560, "Đã đóng" list:** titles are lighter than the open-list titles, which is good. But "đóng 20 giờ trước" sits vertically centred while open rows put the countdown on the top line. Pick one alignment.

**lab-dang-mo**
- **"Ràng buộc" card:** the red "-3" and "-4" pills look like penalties already applied, before anything is graded. Use neutral or outline pills here and save red for marks that were actually deducted.
- **"Bài nộp của tôi":** the "queued · chờ chấm" chip and the "Đang được tính" chip have the same grey pill style, so they read as two statuses. Show "Đang được tính" as a text tag with a check or star icon, or move it to the meta line.
- **"Xem bài":** it is bare bold text floating at the far right with no button shape. Make the whole row clickable with a hover state, and give "Xem bài" a ghost-button or chevron cue.
- **Meta lines:** "hôm nay 18:34:08 GMT+7" mixes a sans word with mono digits, next to a mono hash and a copy icon, which makes the line busy. Keep mono for the hash only and use tabular-figure sans for times. The same applies to "còn 3 ngày 16/12/2026 18:34" in the header.
- **Status chip colours:** blue, red, pink, grey and amber appear in one column. That is acceptable, but CE in grey and the queued chip in grey compete. Give CE a distinct, muted tone of its own.

**xem-bai-cuon**
- **Sticky header:** it covers the code correctly and I see no gap. But it has only a 1px rule, and line 3 shows half-clipped right under it. Add a subtle shadow or fade under the sticky row when scrolled, so the cut looks intentional.
- **Long lines:** line 26 ("out.push_back(...);") runs into the right border with no padding and no sign that it scrolls sideways. Add right padding and a fade on the overflow edge, or soft-wrap long lines with an indent.
- **Gutter:** there is a roughly 5px sliver between the code box's left border and the line-number background (light theme). Make the gutter background start at the border.
- **Title:** "Chi tiết bài nộp" is generic. The dialog shows no verdict, no test result and no lab name, only the judging chip. Put the lab name or verdict in the title row, for example "Đếm từ · e8d6333c".
- **Dark theme footer:** the footer divider above "Đóng" disappears, which leaves a large dead band. Keep the divider visible or reduce the footer padding.

**lab-diem-khieu-nai (+ full)**
- **Deductions column:** C1 shows a struck-through "−3" plus a "đã gỡ" chip, which pushes the number about 60px left of the "10" and "−4" values. Keep every number in one right-aligned column and place "đã gỡ" to the left of the number or under it.
- **Deduction styles across pages:** the deduction for C2 is plain red text "−4" here, but a red pill on lab-dang-mo. Use one style for a constraint's points everywhere.
- **Scrolled sidebar (1366):** the list is cut mid-item ("còn 3 ngày" orphaned under the search box) with no fade or sticky group header. Add a top fade mask, or make the "Đang mở / Đã đóng" headers sticky.
- **Appeal thread:** the hierarchy is good (status chip, the student's appeal, the TA's reply in a nested box). But "Xem trong bài nộp" floats between the code snippet and the thread. Attach it to the snippet row as a small right-aligned link so it isn't mistaken for a thread header.
- **"Lịch sử điểm":** a single dot whose line runs only downward looks unfinished with one entry. Either hide the line when there is one event, or add the original publish event as the first node ("Công bố 3").
- **Full page:** "Ràng buộc", collapsed at the very bottom after "Đề bài", is fine. But the gap between the score card and "Đề bài" (about 24px) differs from the gap inside the header (about 48px). Tighten the vertical rhythm into 8/16/24/32 steps.

**loi-404**
- **Ghost digits:** in light, paper and contrast they are very faint, about 1.2–1.3:1. They are the only display of the real HTTP status, so they are barely readable. In dark and navy they are much heavier (about 2:1). Even out the emphasis across themes, and keep the status legible: either about 2:1 for the digits, or a small "Lỗi 404" caption.
- **Face icon:** the mascot replaces the middle "0". That is charming for 404, 500 and 503, but it will break for codes without a 0 (401, 429, 422). Place the icon so it doesn't depend on the digit layout, for example above or overlapping the number, not replacing a glyph.
- **2560 width:** the block is small and centred in a vast empty field. Scale the illustration up modestly, or anchor it to the content column like the other pages.
- **Overall:** the copy and slug rendering are correct and the actions are clear. The illustration is the only thing that lifts this above generic.

**loi-mang (503)**
- **Actions:** the primary "Thử lại" has an icon, but the secondary "Về Lớp học" has no chevron, while on the 404 page "Về Lớp học" has one. Make the icon use consistent across error actions.
- **Breadcrumb:** "Lớp học › Lab" is a placeholder-looking crumb. Show the class name if known, or just "Lớp học".
- **Ghost digits:** same legibility and theme inconsistency as on loi-404.

**bang-giao-dien**
- **Size and position:** the popover runs nearly the full viewport height (y≈12 to 755), sits flush against the sidebar edge with zero gap, and the page behind appears scrolled with the top bar gone. Check whether opening the panel scrolls the page. Give it about 8px offset from the sidebar, and cap the height with internal scroll.
- **Selected state:** it is only a teal outline, with no checkmark. In the contrast theme every row already has a black outline, so the selected row barely stands out. Add a check icon or a filled radio dot on the selected theme and font.
- **Theme swatches:** they are tiny (about 48×28px) and nearly identical in drawing. Sáng, Giấy and Tương phản cao are hard to tell apart. Make them larger and show each theme's real card, text and accent colours.
- **Dark and navy panels:** the white Sáng and Tương phản cao swatches are bright glare blocks. Add a 1px inner border and reduce their size, or render them as mini cards.
- **Strengths:** the font previews using "Aa ượ ữ ặ" and the "Nền động" helper line are thoughtful and designed. This is the strongest "current" moment in the app.

**theme-sang**
- Layering of page, sidebar and card is clean. Secondary text (#6b-ish) is readable.
- Amber "còn 1 giờ" and "còn 21 giờ" carry meaning without shouting.
- Weak point: the page, sidebar and code-snippet backgrounds are three very close greys, so the sidebar edge depends on its border alone.

**theme-toi**
- Warm dark with good card/page separation. Light-teal buttons with dark text work well, and chips are muted rather than neon.
- Inconsistency: the error-page ghost digits are about twice as prominent as in light.
- The "Trực tiếp" green and the teal accent are close, so the two hues muddle slightly.

**theme-paper**
- Comfortable for long reading. Code blocks have a warm tint.
- It differs from Sáng so little that users may not notice they switched. Push the paper tone or the type colour (warmer ink) a little further.

**theme-navy**
- Good legibility and status colours that aren't garish.
- The sidebar dots change to cyan, which is fine, but "Trực tiếp" stays green.
- The 404 digits in slate are the heaviest of any theme and nearly compete with the title.

**theme-contrast**
- Outlined chips and black selection borders are good non-colour cues.
- Secondary text (sidebar "còn N ngày", class meta) is barely darker than in Sáng. A high-contrast theme should bring secondary text to at least 7:1.
- The ghost digits stay near-invisible. The sidebar grey and the page grey are almost the same.
- The appearance panel's selected state is ambiguous here (see bang-giao-dien).

## Top 5 fixes, in order

1. **Make the error status readable and theme-consistent.** Raise the ghost-digit contrast in light, paper and contrast, tone it down in dark and navy to the same perceived weight, and stop the mascot from replacing a "0" so codes without one still render.
2. **Unify constraint and deduction presentation.** Use one style for points everywhere: neutral pills in "Ràng buộc", red only for applied deductions. Keep deduction numbers in a single right-aligned column, with "đã gỡ" placed off that column.
3. **Fix the appearance popover's placement and selection.** Give it an offset from the sidebar, a capped height with internal scroll, and no page scroll jump when it opens. Add a checkmark or radio to the selected theme and font, and use larger swatches that look different from each other.
4. **Finish the code dialog.** Add right padding and an overflow fade for long lines, close the gutter sliver, add a shadow on the sticky header when scrolled, and put a contextual title (lab, hash, verdict) in place of "Chi tiết bài nộp".
5. **Clean up the submission list rows.** Give "Xem bài" a row hover or button affordance, turn "Đang được tính" into an icon tag instead of a second status chip, and use tabular sans for times instead of mixing sans and mono on one line. Also add a top fade to the scrolled sidebar list.
