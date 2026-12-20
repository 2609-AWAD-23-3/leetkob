# Redesign T13 — reviewer vòng 4

Reviewer mới, chỉ nhận 92 đường dẫn ảnh `r4-*` và cùng rubric, không nhận code hay review trước. Đoạn ràng buộc nêu các quy tắc đã chốt. Vòng này có thêm hai điểm: cột giữa khoảng 1160 px kèm ô tóm tắt ở trang Lớp học và trang lớp, và API chưa có trạng thái nộp hay công bố từng lab cho sinh viên. Ảnh chụp bản sau vòng 3, gồm hàng lab đã đóng nhạt hơn, tiêu đề nhóm 22 px, “Xem bài” trung tính và “Đã công bố” màu xanh. Phần dưới là nguyên văn kết quả, chỉ thêm tiêu đề.

---

| Screen | Hierarchy | Grouping | 3-second test | Alignment / rhythm | Colour | Type scale | Wide (2560) | Consistency | Finish |
|---|---|---|---|---|---|---|---|---|---|
| dang-nhap | 4 | 4 | N/A | 4 | 4 | 4 | 3 | 4 | 4 |
| dang-ky | 4 | 4 | N/A | 3 | 4 | 4 | 3 | 4 | 3 |
| lop-hoc | 4 | 4 | 4 | 4 | 3 | 4 | 3 | 4 | 4 |
| trang-lop | 4 | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 |
| vao-lop | 3 | 4 | N/A | 3 | 4 | 4 | 2 | 3 | 4 |
| vao-lop-loi | 3 | 2 | N/A | 3 | 3 | 4 | 1 | 3 | 3 |
| lab-dang-mo | 4 | 4 | 4 | 3 | 3 | 4 | 2 | 4 | 3 |
| lab-sap-het-han | 4 | 4 | 5 | 4 | 4 | 4 | 2 | 4 | 4 |
| lab-chua-nop | 4 | 4 | 4 | 4 | 4 | 4 | 2 | 4 | 4 |
| lab-dong-chua-cong-bo | 4 | 4 | 4 | 4 | 3 | 4 | 2 | 4 | 3 |
| lab-diem-khieu-nai (+full) | 4 | 3 | 4 | 3 | 3 | 4 | 2 | 3 | 3 |
| lab-cong-bo-khong-nop | 4 | 4 | 4 | 4 | 4 | 4 | 2 | 3 | 3 |
| hop-nop-bai | 4 | 4 | N/A | 4 | 4 | 4 | 2 | 4 | 4 |
| hop-khieu-nai | 4 | 4 | N/A | 4 | 4 | 4 | 4 | 4 | 4 |
| xem-bai | 3 | 3 | N/A | 3 | 3 | 4 | 3 | 4 | 3 |
| loi-404 | 3 | 3 | N/A | 3 | 4 | 4 | 1 | 2 | 3 |
| loi-mang | 3 | 3 | N/A | 3 | 3 | 4 | 2 | 2 | 3 |
| dang-tai | 2 | N/A | N/A | 3 | 4 | 3 | 1 | 3 | 2 |
| lop-hoc-trong | 4 | 4 | N/A | 4 | 4 | 4 | 2 | 4 | 4 |
| ta-lop-hoc | 4 | 4 | 4 | 4 | 3 | 4 | 3 | 4 | 4 |
| ta-lab | 3 | 3 | N/A | 3 | 3 | 4 | 2 | 2 | 2 |
| admin | 3 | 3 | N/A | 3 | 3 | 4 | 2 | 2 | 3 |

## Problems by screen

**dang-nhap**
- "Đăng ký sinh viên" below the card is plain grey medium text and doesn't read as a link. Underline it on hover, or give it the accent colour so it reads as the secondary action.
- Dark theme: dark label on the mid-teal button is noticeably weaker than white-on-teal in light. Darken the button fill or raise the label contrast.
- Footer line ("Mỗi tài khoản… · Phiên bản 745610d pa5") is about 12px light grey. It's readable but at the floor. Keep it, but don't go any lighter.

**dang-ky**
- The "15–128 ký tự." hint under Mật khẩu is spaced like a field label (about 20px above "Nhập lại mật khẩu"). The password group reads as two loose items. Tuck the hint about 6px under its input and keep the 16px gap before the next label.
- Light, 1366: an orange particle lands on the footer "·" separator (about x717, y712), so the separator looks like a stray comma. Keep particles out of the footer text box, or give the footer a solid backing.

**lop-hoc (student home)**
- Summary tiles: only "Hạn gần nhất" has a filled, elevated surface. The other three are flat outlines on the page colour, so they look disabled. The numbers (5/2/6) are about 24px in 155px-tall tiles, leaving the bottom 40% empty. Give all four the same surface, make the numbers 32–36px, and cut the tile height to about 110px.
- Open-lab rows: the "Sắp hết hạn" chip floats mid-row, detached from both the title and the time. At 2560 it is about 550px from the title. Put it right next to the time column, or under the title.
- State colours stack up: blue dots for open labs (sidebar), amber for closing, grey for closed, purple for upcoming (TA view), a blue "Đang mở" chip elsewhere, plus the teal accent. That's 4–5 hues. Drop the blue: open = neutral ink, closing = amber, closed = grey.
- "Đã đóng" header: the right-aligned grey caption "3 lab đóng gần nhất" sits on the same line as the subtitle and reads like row data. Move it into the subtitle ("… · 3 lab gần nhất") or make it a "Xem tất cả" link.
- Dark theme: open-lab titles render semibold, but regular in light. Use the same weight in both themes.

**trang-lop (class page)**
- The breadcrumb, the "LỚP HỌC" eyebrow and the H1 all repeat the class name or context. Drop the eyebrow on this page; the breadcrumb already does that job.
- Same tile-surface and chip-placement problems as lop-hoc.
- 2560: the content column has about 560px of empty space on each side. That's within the constraint and fine, but the page ends at y≈1245 with nothing below.

**vao-lop (join class)**
- The 448px card is left-aligned in a 1160px column and the rest is blank. At 2560 it is a small box in a large void. Centre it in the column, or add a short explanation panel beside it ("Mã mời do TA gửi, 8 ký tự…").
- The invite-code input uses the proportional sans font, and "ZZZZ9999" displays as typed. Codes should be IBM Plex Mono, uppercase, letter-spaced, and ideally show 8 slots.

**vao-lop-loi (join error)**
- The toast is pinned to the viewport's top-right. At 2560 it is about 860px from the input it refers to, and the eye never connects the two. Anchor toasts to the content column's right edge.
- The input gets no error state at all: no red border, and the text stays. Even with toast-only reporting, add a red border with aria-invalid.
- The slug "(invite-code-invalid)" wraps onto its own mono line under the sentence, which looks broken. Keep it inline, or set it as a small caption.
- Dark theme: the toast's dim red on brown is low contrast.

**lab-dang-mo (lab open)**
- 2560: the 8-item submission list makes the right column about 1000px tall while the left column ends at y≈645. The Điểm card is pushed to y≈1090, leaving a large empty area bottom-left. Put Điểm above Bài nộp, or cap the list at about 4 rows plus "Xem thêm".
- Submission rows: the " · " before "hôm nay" floats after the copy icon with uneven spacing on both sides. Use a fixed 8px gap, or drop the dot. "Xem bài" is top-aligned with the chip line instead of centred in the row; centre it vertically.
- The newest row shows "queued · chờ chấm" together with "Đang được tính". Two grey chips side by side read as two statuses. Make "Đang được tính" a text label or an outline chip with an icon, so it doesn't look like a judge status.
- The "Đang mở" status chip is blue, a hue used nowhere else for meaning. Use neutral, or tinted teal.
- The penalty chips "−3"/"−4" in Ràng buộc are tiny (about 11px) red on pink. In dark they nearly vanish. Make them 13px with stronger contrast.

**lab-sap-het-han (closing within 24h)**
- "còn 1 giờ" appears three times above the fold: the status chip, the Hạn nộp value, and the amber banner. The banner is the right element. Drop the amber colour from the Hạn nộp value, or drop the banner's "còn 1 giờ" and keep only its sentence.
- 2560: same empty lower half as the other lab pages.

**lab-chua-nop (open, no submission)**
- Both empty cards ("Chưa có bài nộp", "Chưa có điểm") use the particle texture. At card size the particles look like dust or dirt, especially in dark. Reduce particle density inside cards, or keep the texture on page-level empty areas only.
- 2560: the left column ends at y≈645 and the right at y≈640, then nothing. Acceptable, but the two empty cards stacked on the right are low value.

**lab-dong-chua-cong-bo (closed, unpublished)**
- The disabled "Nộp bài" is an outline pill with slightly lighter text and looks like a working secondary button. Use clearly disabled styling: 40% opacity or a dashed border, a lock icon, and the not-allowed cursor.
- Sidebar at 1366: the next item ("Ngăn xếp / đóng 3 ngày trước") is cut in half by the theme or settings strip, with no fade. Add a 24px fade mask at the bottom of the scroll area.
- Dark theme: the "MLE" amber chip and the "AC" green chip are low contrast.

**lab-diem-khieu-nai (+full)**
- The score card is one long text column with mixed dividers: solid between C1 and C2, dashed inside each item. Use one divider style per level.
- Timestamp formats differ: the header uses "10/12/2026 22:12" while the appeal lines use "11/12/2026 04:12:51". Drop the seconds in appeal and history lines.
- The right-aligned per-criterion result ("0" over a small "gỡ −3") is a tiny stacked pair, harder to scan than the C2 "−4". Use one line, e.g. "0 (gỡ −3)", at the same size as "−4".
- The collapsed "Ràng buộc" card's "Hiện ràng buộc" link ends about 33px from the right edge, while header chips elsewhere end at 20px. Align it to the same inset.
- Full page: the right column is empty from y≈530 to the bottom (about 1100px). Make Bài nộp sticky, or move Đề bài into the right column.
- Dark theme: "Đã công bố" (green on dark green) and the "AC" chip are low contrast.

**lab-cong-bo-khong-nop (published, no submission)**
- Sidebar at 1366: the active lab ("Red-team…") is scrolled out of view, so the sidebar shows no current location. Scroll the active item into view on load.
- The "Chưa có bài nộp" card has no secondary line, unlike the other empty states. Add "Lab đã đóng; không có bài nộp." for consistency.

**hop-nop-bai (submit dialog)**
- 2560: the modal grows to about 1020px wide while the textarea stays about 240px tall. That's very wide and short for code. Cap the modal at about 760px, and make the textarea monospace and at least 360px tall.
- The privacy paragraph at the top is two lines of mid-grey text. It competes with the title and pushes the input down. Shorten it to one line plus an info icon, or move it under the textarea next to "Tối đa 64 KB."

**hop-khieu-nai (appeal dialog)**
- The subtitle shows the criterion text but not its code or penalty (C1, −3). Show "C1 · −3" first so the student knows exactly what they are appealing.
- There's no length guidance or counter on "Lý do". Add a hint (e.g. "Tối thiểu 20 ký tự").

**xem-bai (submission detail)**
- The header row has the id, time and judge status, but no lab name and no verdict or penalties. It reads as metadata only. Add the lab title as the dialog title, or as a subtitle.
- Code has no syntax highlighting. Gutter numbers sit about 2px above their code-line baselines (visible from line 1). Fix the gutter line-height to match the code.
- 1366: the code is cut at line 23 by the footer bar with no fade or scroll hint. The full-width footer holds only an "Đóng" button. Drop the footer, since the × already closes the dialog, or add a fade above it.

**loi-404**
- The breadcrumb is empty (top bar shows only the toggle icon), and there's no H1 outside the card, unlike loi-mang. Use one error layout: H1 outside, card below, breadcrumb filled.
- The 640px card is left-aligned. At 2560 the page is about 90% empty.

**loi-mang (network error)**
- The breadcrumb says "Lớp học" on a lab route.
- "Thử lại" is a solid primary button inside the alert, while admin's "Thử lại" is a secondary pill outside it. Pick one pattern (recommended: secondary, inside the alert).
- The full-width alert holds one short sentence. Fine, but the space after it is empty.

**dang-tai (loading)**
- The 32px H1 "Đang tải lab" sits about 100px above a tiny spinner line. There's no skeleton, so it reads as a broken page. Replace it with a skeleton of the lab header, two cards and a side column.
- The breadcrumb reads "Lớp học" here too.

**lop-hoc-trong (new student, no class)**
- The 576px empty card isn't full-column width. At 2560 it sits off to the left. Make it full column width, or centre it.
- Minor: the sidebar holds only "Vào lớp" under "LỚP HỌC", which is fine.

**ta-lop-hoc (staff)**
- Not broken. The purple "Sắp mở" dot adds yet another state hue.

**ta-lab (staff)**
- The red forbidden alert fills the card edge to edge and touches the card borders, with no inset. It looks broken. Inset it by 20px, or render it as the card body.
- The header layout differs from the student lab page: no eyebrow, and the bold mono date comes before the relative time.
- The grey "0 / 0" progress bar looks like a placeholder.
- Tabs and filters mix English ("Review queue", "Mọi verdict", "violation/unsure/pass") with Vietnamese.

**admin (staff)**
- "Thử lại" sits outside the alert as a secondary pill, which doesn't match loi-mang. Otherwise not broken; the 404 is by design.

## Top 5 fixes, in order

1. **Rebalance the lab page columns.** This hits 6 screens and costs the most at 2560. Cap "Bài nộp của tôi" at about 4 rows plus "Xem thêm" (pagination already exists), put Điểm above it, and make the right column sticky. That removes the 600–1100px dead zones on lab-dang-mo and the -full screenshots.
2. **One template for error, loading and empty states.** Correct breadcrumb, H1 outside, one alert style with "Thử lại" placed the same way everywhere, a skeleton instead of a bare spinner, and 404 using the same frame. Also fix the ta-lab alert that touches the card edges.
3. **Cut the state colour palette and fix dark-theme contrast.** Remove blue (the "Đang mở" chip and sidebar dots) and purple. Keep amber for closing, grey for closed, and teal for actions only. Raise contrast of the dark-theme AC, "Đã công bố", RE/WA/MLE and penalty chips.
4. **Tie the join-class error to the field.** Anchor the toast to the content column, not the viewport corner (it's 860px away at 2560). Add an error border to the input. Make the code input mono, uppercase and slotted.
5. **Sidebar and controls finish.** Scroll the active lab into view and add a fade at the bottom of the scroll area, which fixes the half-clipped items on closed-lab pages. Make the disabled "Nộp bài" clearly disabled. Tidy the submission-row metadata (the " · " spacing, vertically centred "Xem bài"). Fix the gutter baseline in xem-bai and add syntax highlighting.
