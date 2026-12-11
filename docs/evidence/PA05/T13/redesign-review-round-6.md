# Redesign T13 — reviewer vòng 6

Reviewer mới, chỉ nhận 92 đường dẫn ảnh `r6-*` và cùng rubric, không nhận code hay review trước. Đoạn ràng buộc thêm một ý so với vòng 5: màn staff thuộc nhóm khác và không nằm trong phạm vi bố cục lại.

Ảnh chụp bản sau vòng 5:

- thẻ “Hạn gần nhất” đứng đầu nhóm Đang mở;
- cột rộng tới 1960 px ở 2560;
- nhãn Đang mở trung tính;
- lỗi gom về một khối có nút bên trong;
- breadcrumb “Lớp học › Lab”;
- khung xương có dòng;
- banner sắp hết hạn không nhắc lại số giờ;
- hộp nộp bài có tên lab và hạn;
- sidebar có vệt mờ ở đáy và tự cuộn tới lab đang xem.

Phần dưới là nguyên văn kết quả.

---

# Round 6 review: LeeTKOB student UI (all 92 screenshots: light and dark, 1366 and 2560)

There are no broken layouts in this round. The main problems are four. Open labs have no colour, while near-deadline labs do. On closed labs the disabled "Nộp bài" button looks almost the same as the enabled one. The same deadline is said up to three times on one page. At 2560 the wide cards push related items more than 1,400 px apart.

## Scores (1–5)

| Screen | Hier. | Group. | 3-sec | Align. | Colour | Type | 2560 | Consist. | Finish |
|---|---|---|---|---|---|---|---|---|---|
| dang-nhap | 4 | 4 | N/A | 4 | 4 | 4 | 4 | 4 | 4 |
| dang-ky | 4 | 3 | N/A | 3 | 4 | 4 | 4 | 4 | 3 |
| lop-hoc | 4 | 4 | 4 | 3 | 4 | 4 | 3 | 4 | 3 |
| trang-lop | 4 | 4 | 4 | 3 | 4 | 4 | 3 | 3 | 4 |
| vao-lop | 4 | 4 | N/A | 4 | 4 | 4 | 2 | 3 | 4 |
| vao-lop-loi | 3 | 3 | N/A | 4 | 3 | 4 | 2 | 3 | 3 |
| lab-dang-mo | 3 | 4 | 3 | 3 | 3 | 3 | 2 | 4 | 3 |
| lab-sap-het-han | 3 | 3 | 4 | 3 | 4 | 4 | 2 | 4 | 3 |
| lab-chua-nop | 3 | 4 | 3 | 4 | 3 | 4 | 2 | 3 | 3 |
| lab-dong-chua-cong-bo | 3 | 3 | 3 | 3 | 3 | 4 | 2 | 3 | 3 |
| lab-diem-khieu-nai (+full) | 4 | 3 | 4 | 3 | 3 | 3 | 2 | 3 | 3 |
| lab-cong-bo-khong-nop | 3 | 2 | 4 | 3 | 4 | 4 | 2 | 3 | 3 |
| hop-nop-bai | 4 | 4 | N/A | 4 | 4 | 3 | 3 | 4 | 4 |
| hop-khieu-nai | 4 | 3 | N/A | 4 | 3 | 3 | 4 | 4 | 3 |
| xem-bai | 3 | 3 | N/A | 4 | 3 | 4 | 3 | 4 | 3 |
| loi-404 | 3 | 3 | N/A | 4 | 2 | 4 | 2 | 2 | 3 |
| loi-mang | 3 | 3 | N/A | 4 | 3 | 4 | 2 | 2 | 3 |
| dang-tai | 3 | 3 | N/A | 3 | 4 | N/A | 3 | 3 | 3 |
| lop-hoc-trong | 4 | 4 | N/A | 4 | 4 | 4 | 2 | 3 | 4 |
| ta-lop-hoc / ta-lab / admin | 3 | 3 | N/A | 3 | 3 | 4 | 2 | 2 | 3 |

## Problems by screen

**dang-nhap**
- The background and gradient rim render cleanly in both themes.
- Dark: the button label "Đăng nhập" is regular-weight dark text on mid teal. It looks weaker than the bold white label in light. Make it bold, or check that it reaches 4.5:1.
- Footer: "Mỗi tài khoản một cửa sổ trình duyệt." and "Phiên bản 745610d pa5" sit on one line in two different fonts and sizes. Put the version on its own line, or make both the same size.
- At 2560 the card is very small (about 400 px) in the middle of a large empty canvas. That is acceptable for a login page.

**dang-ky**
- "15–128 ký tự." under Mật khẩu (y≈457 at 1366) sits closer to the next label "Nhập lại mật khẩu" than to its own field, so it reads as belonging to the next field. Cut the space above the hint to about 4 px and add space below it.
- Tên hiển thị and Tên đăng nhập use the same person icon. Use a different icon for the username (for example @ or id-card).
- The 1366 card begins 48 px from the top while the login card is centred vertically. The jump between the two pages is visible. Keep the vertical position the same on both.

**lop-hoc (student home)**
- The "Hạn gần nhất" hero works: "còn 1 giờ" in large amber is the first thing you see.
- The hero's 3 px brown left stroke follows the 24 px corner radius, so it looks like a curved bracket rather than a deliberate accent (top-left at x≈322). Either clip a straight inset bar inside the radius, or tint the whole card.
- "Hàng đợi ưu tiên · còn 21 giờ" also closes within 24 h. Apart from its amber text it looks the same as the 3- and 8-day rows. The hero says "thêm 1 lab đóng trong 24 giờ" but does not show which one. Add a small amber dot or row tint to every row under 24 h.
- At 2560 the eye travels about 1,100 px from the lab title (x≈341) to its deadline (x≈1456). Cap each list row at about 760 px, or put the deadline right after the title.
- At 2560 the bottom 50% of the page is empty. Only 2 of the 6 closed labs are shown.
- At 1366 the "Đã đóng" and "Lớp của bạn" sections are entirely below the fold, with no cue that more content exists.
- The page subtitle "2 lớp" is a small grey line that adds nothing. Drop it, or replace it with "5 lab đang mở".

**trang-lop**
- At 2560, closed rows are 47 px tall (one line) and open rows are 78 px (two lines), so the two side-by-side columns are out of rhythm. Use the same row height in both, or top-align them with a shared baseline grid.
- The open rows are much less tall here than on lop-hoc, because there is no class line under the title. Fine, but at 1366 the title and deadline then sit in the middle of a lot of empty space.
- 1366: only one row of "Đã đóng" is visible above the fold. Acceptable.
- Dark: the row titles are bold white and the deadlines bold white. Nothing separates them. Let the title stay 600 weight and the "còn N ngày" deadline 500, or the reverse.

**vao-lop**
- The 447 px card sits in the top-left of a 2,240 px canvas. At 2560 more than 90% of the page is empty. Add a short "how to get a code" panel, or centre the form column at about 560 px.
- The form card (447 px) and the empty-state card on lop-hoc-trong (575 px) have different widths. Put cards on a shared width scale.

**vao-lop-loi**
- The toast (top right) and the inline error say different things: "Mã mời không đúng hoặc đã được đổi" against "Mã mời không đúng. Hỏi TA mã mới." The toast is fixed by the constraint. The inline line is then a second, conflicting message. Remove it, or make it match exactly and drop the slug.
- The input has a red border plus a grey 3 px outer ring. In dark it reads as two outlines. Use a single red focus ring.
- At 2560 the toast is about 1,800 px from the field it refers to. Fine as a toast, but the inline field state carries all the context.

**lab-dang-mo**
- The status pill "Đang mở" is neutral grey with an outline, while "Sắp hết hạn" is amber and "Đã đóng" is grey with a lock. Open, the state students most need to recognise, is the least coloured. Give "Đang mở" a green or teal tint so the three states differ by colour and icon.
- The meta row holds four things of equal weight: status, deadline, CPU, memory. CPU "1 s" and memory "256 MB" use widely tracked mono text and get as much space as the deadline. Shrink CPU/memory to a muted secondary line, or place them inside the statement card.
- In each "Bài nộp của tôi" row, "Xem bài" is top-aligned with the chip line, not centred across both lines of the row (x≈1280, y≈339). Centre it vertically, and give it a link or ghost-button style. Right now it is plain grey text and does not look clickable.
- The "Đang được tính" chip on the queued row and the "queued · chờ chấm" chip have the same grey fill. Two grey chips side by side look like a single label. Separate them more, or outline "Đang được tính".
- "trừ trên thang 10" in the Ràng buộc header is about 11 px grey. It is too small, and it is the only text there that explains what -3 and -4 mean.
- At 2560 the Đề bài card is about 1,500 px wide, but the prose wraps at about 880 px, leaving 600 px of empty card. The -3 and -4 chips sit 1,400 px from their rule text. Cap the main column at about 900 px and give the right column more width, or make the statement card itself narrower.
- At 2560 the Điểm empty state ("Chưa có điểm") floats in a 180 px tall, 1,500 px wide box.

**lab-sap-het-han**
- The deadline appears three times: the amber "Sắp hết hạn" pill, "còn 1 giờ 12/12/2026 05:02" in the meta row, and the full-width amber banner "Lab sắp đóng nhận bài. Nộp trước 12/12/2026 05:02 GMT+7." Keep one prominent signal. Either drop the banner, or drop the pill and make the banner the status.
- At 2560 the banner stretches across both columns (about 1,960 px) with one short line of text. That is a lot of amber for so little content.
- "Nộp bài" stays the same teal as on a 3-day lab. When less than 24 h remain, the primary action could carry the urgency, for example "Nộp bài · còn 1 giờ".

**lab-chua-nop**
- There are two submit buttons. The header "Nộp bài" is outlined (secondary), and "Nộp bài đầu tiên" in the right card is filled. The outlined header button looks almost identical to the disabled header button on closed labs (compare lab-dong-chua-cong-bo). Only the small caption "Lab đã đóng nhận bài." tells them apart. Make the disabled state clearly disabled (about 40% opacity, no hover border, a lock icon), or keep the header button filled when the lab is open.
- The right card has no list, so its "Trực tiếp" (live) dot means nothing yet. Hide it until the first submission exists.

**lab-dong-chua-cong-bo**
- The disabled "Nộp bài" plus the caption "Lab đã đóng nhận bài." are allowed by the constraints. In light the button is outlined; in dark it is a filled grey pill that looks like an active secondary button. Disabled should look the same in both themes.
- With the lab closed, students mostly need to know which submission counts. The "AC · Đang được tính" row does this, but it sits in the right column at the same weight as the MLE row. Highlight the counted row (tinted background or a left bar).
- The Đề bài and Ràng buộc cards are still fully expanded and come first, even though the student can no longer act on them. The published-mark page collapses Ràng buộc. Collapse it here as well, for consistency.
- 1366 sidebar: the last tree item, "Ngăn xếp / đóng 3 ngày trước", is cut off mid-line at the bottom of the scroll area, just above the theme/font bar (y≈627–650), with no fade. Add a bottom fade mask, or reserve padding there.

**lab-diem-khieu-nai (+ full page)**
- The score block works: "6 / 10" is large, and the appeal deadline is next to it.
- The "Tổng điểm" band is tinted in light but in dark is almost indistinguishable from the card. Raise the contrast of the dark tint.
- The appeal status chips use different styles: "Đã chấp nhận" is a solid green pill, while "Chờ quyết định" is amber with a dashed border. Dashed reads as a placeholder or drop zone. Use a solid amber pill.
- Each deduction stacks many lines with the same spacing: rule code, rule text, explanation, code line, "Xem bằng chứng", divider, chip, sent date, reason, TA line, decision. Nothing separates the deduction itself from the appeal thread. Wrap the appeal in an inset sub-card or indent it.
- The amounts are styled inconsistently: "−3 đã gỡ" is struck through in black, and "-4" is red mono with no chip. Ràng buộc uses red chips for the same amounts. Pick one style.
- Dates in mono are dropped into the middle of sans sentences ("Khiếu nại tới 18/12/2026 00:52 GMT+7"), so the reading font jumps mid-sentence. Use sans tabular figures for dates in running text, and keep mono for ids and code.
- At 2560 "-4" sits at x≈1785 and its rule at x≈341. Same fix as on lab-dang-mo: cap the column width.
- The full-page shot shows the right column ending at y≈530 while the left goes to 1,590. Make the right column sticky so submissions stay in view.
- "Hiện ràng buộc" in the collapsed Ràng buộc header ends about 30 px further left than the "Đã công bố" badge above it. The two should share the card's right padding.
- "Lịch sử điểm" uses three type styles (sans "3 → 6 · TA Lớp 1", mono timestamp, sans note) with tight spacing. Put each history entry on one line plus one note line.

**lab-cong-bo-khong-nop**
- The two cards say the same thing: "Bạn không nộp bài cho lab này · 0/10" on the left, and on the right a 180 px card containing only "Chưa có bài nộp". Hide the right card when there are no submissions on a closed lab, or fold the line into the score card.
- "0 / 10" is in the same neutral black as a real score. A non-submission could be muted grey, since it is not a mark the student earned.
- The fixture title "Red-team 231200 kiểm tra luật cứng và prompt" is long but renders fine.

**hop-nop-bai**
- The privacy and AI disclosure paragraph is about 12 px grey and runs to two lines at full width. At 1366 it is the hardest text to read on the screen. Raise it to 13–14 px and limit lines to about 70 characters, or collapse it behind an info icon.
- The context line "Đếm từ · hạn 16/12/2026 02:52 GMT+7" is missing the relative deadline ("còn 3 ngày") that every other screen shows. Add it.
- At 2560 the textarea is only about 360 px tall in a 1,440 px viewport. A code paste deserves more height, for example 60vh.
- The selected radio card "Dán mã" has a teal fill, so the accent colour is used for selection as well as actions. Acceptable, but a tinted border alone would keep teal for actions.

**hop-khieu-nai**
- The header reads "C1 · -3 Không dùng std::map…". It mixes mono "C1 · -3" with sans text, and the -3 is not red. Lay it out as rule text first, then a muted "C1" and a red "-3" chip, matching the lab page.
- The "Lý do" textarea has no hint, minimum length or character count. Students do not know how much to write.
- The dialog is 480 px and looks balanced. Fine.

**xem-bai**
- The code has no syntax highlighting. In a C++ grading tool, a monochrome 29-line view is noticeably harder to scan. Add a basic highlighter (keywords, strings, comments).
- The header holds the id, time and judging chip, but no verdict detail, test summary or "Đang được tính" status. For a "judging" submission that is fine. Check that AC/WA submissions show their verdict here.
- At 1366 the code is cut off at line 25 with no fade at the bottom of the scroll area. Add a fade, or show a line count ("29 dòng").
- The footer holds only "Đóng". The empty footer bar costs 60 px. Move "Đóng" into the header next to the X, or drop the footer.

**loi-404**
- The extra line "HTTP 404" in red goes beyond the agreed format (one sentence plus slug). Remove it.
- The whole box is pink-filled with red text, including the "Về trang đầu" button. On a page whose only content is this error, that is too loud. Use a neutral card with a red icon and a filled primary "Về trang đầu".
- The 404 box is 548 px wide and the network-error box is 300 px. Admin and ta-lab use full-width boxes with a title line plus a sentence. Error boxes are inconsistent across screens.

**loi-mang**
- "Thử lại" is the main recovery action but is styled as a small neutral chip inside a pink box, next to a text link. Make "Thử lại" the filled primary button.
- The page title says "Không tải được lab" but the message is "Máy chủ đang gặp lỗi (internal)", which is a server error, not a network error. Check that the copy matches the case.
- The breadcrumb "Lớp học › Lab" is generic. Acceptable when loading failed.

**dang-tai**
- The skeleton skips the header meta row (status, deadline, CPU, memory), leaving a 110 px gap between the title and the cards. Content then shifts when the real page loads. Add a skeleton row for the meta strip.
- The skeleton has three cards, while the real lab page has three or four plus a meta strip. That is close enough.
- The H1 "Đang tải lab" is fine.

**lop-hoc-trong**
- Clear: one message and one primary button.
- At 2560 a single 575 px card sits in an empty canvas. Centre it in the content area, or add a short explanation of how joining works.

**Staff screens (ta-lop-hoc, ta-lab, admin)** (only checked for breakage)
- None are broken.
- ta-lop-hoc 1366: the gap between the bottom of the "Đang mở" list and the "Sắp mở" heading is about 16 px, against about 50 px above "Đang mở". The section heading looks attached to the list above it.
- ta-lop-hoc shows the student copy "Nộp trước hạn. Bài nộp cuối cùng trước hạn được tính." to a TA.
- admin: the error has a title plus a sentence, and "Thử lại" sits outside the box, 40 px below. The student error pages put retry inside the box. This is inconsistent across the app.
- ta-lab: the empty grey progress bar next to "Đã quyết định 0 / 0" looks disabled rather than empty.

## The five most important fixes, in order

1. **Make the three lab states differ by colour as well as text, and put that on every lab row.** Open: green/teal tint plus icon. Due within 24 h: amber. Closed: grey plus lock. Today "Đang mở" is a neutral outline, and the second lab due within 24 h on the home page differs only by its text colour. This is the biggest gain for the 3-second test.
2. **Make disabled "Nộp bài" look disabled in both themes.** Use reduced opacity and a lock icon, and keep the enabled header button filled while the lab is open. Right now enabled-outline (lab-chua-nop) and disabled-outline (closed labs) look almost the same, and dark mode shows a different style again.
3. **Cap content width at 2560.** Limit the main column (statement, constraints, marks) to about 900 px and list rows to about 760 px, or bring deadlines and deduction amounts next to their titles. At the moment amounts and deadlines are 1,100–1,450 px from what they describe, and most pages are 50–90% empty.
4. **Stop repeating information.** Use one deadline signal on lab-sap-het-han (pill or banner, not both alongside the meta row). Use one error message on vao-lop-loi (match the inline line to the toast or remove it). Remove "HTTP 404". Hide the empty "Bài nộp của tôi" card on lab-cong-bo-khong-nop.
5. **Use one style for chips, amounts and errors across the app.**
   - Appeal chips: solid pills, never dashed.
   - Deduction amounts: one red chip style everywhere, including the appeal dialog and the marks list.
   - Error boxes: one width and layout, with retry or back as the filled primary button inside the box (404, network, admin, ta-lab).
   - Small finish items in the same pass: centre "Xem bài" vertically and make it look like a link; add a fade at the bottom of the sidebar list (text is cut off at 1366); add the meta-row skeleton on dang-tai; fix the curved left stroke on the "Hạn gần nhất" card.
