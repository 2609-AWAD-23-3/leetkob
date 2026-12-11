# Redesign T13 — reviewer vòng 7

Reviewer mới, chỉ nhận 92 đường dẫn ảnh `r7-*` và cùng rubric như vòng 6, không nhận code hay review trước. Ảnh chụp bản sau vòng 6:

- nhãn Đang mở xanh lá nhạt;
- nút không khả dụng có viền gạch và icon khoá;
- nút Nộp bài ở đầu trang luôn đặc;
- trang lab giới hạn cột ở 2560;
- bỏ banner sắp hết hạn;
- bỏ dòng HTTP 404;
- lỗi vào lớp hiện cả ở ô nhập;
- “Chờ quyết định” của khiếu nại không còn viền gạch;
- dải Tổng điểm đậm hơn;
- “Xem bài” canh giữa hàng.

Phần dưới là nguyên văn kết quả.

---

I opened all 92 images, every screen in light and dark at 1366 and 2560 wide. Scores: 5 means ready to ship in a polished commercial product, and N/A means the screen has no labs. Staff screens were only checked for visual breakage.

## Scores

| Screen | Hier. | Group. | 3-sec | Align/rhythm | Colour | Type | Wide (2560) | Consist. | Finish |
|---|---|---|---|---|---|---|---|---|---|
| dang-nhap | 4 | 4 | N/A | 4 | 3 | 3 | 3 | 4 | 3 |
| dang-ky | 4 | 4 | N/A | 4 | 3 | 3 | 3 | 4 | 3 |
| lop-hoc | 5 | 4 | 5 | 4 | 4 | 4 | 3 | 3 | 4 |
| trang-lop | 4 | 4 | 5 | 4 | 4 | 4 | 3 | 4 | 4 |
| vao-lop | 3 | 4 | N/A | 3 | 4 | 4 | 2 | 3 | 3 |
| vao-lop-loi | 3 | 3 | N/A | 3 | 3 | 4 | 2 | 3 | 3 |
| lab-dang-mo | 4 | 3 | 4 | 3 | 3 | 3 | 2 | 4 | 3 |
| lab-sap-het-han | 4 | 3 | 5 | 3 | 4 | 3 | 2 | 4 | 3 |
| lab-chua-nop | 4 | 3 | 4 | 3 | 4 | 3 | 2 | 4 | 3 |
| lab-dong-chua-cong-bo | 3 | 3 | 4 | 3 | 4 | 3 | 2 | 4 | 3 |
| lab-diem-khieu-nai (+full) | 4 | 3 | 4 | 3 | 3 | 3 | 2 | 3 | 3 |
| lab-cong-bo-khong-nop | 4 | 3 | 4 | 3 | 4 | 4 | 2 | 3 | 3 |
| hop-nop-bai | 4 | 4 | N/A | 4 | 4 | 3 | 4 | 4 | 4 |
| hop-khieu-nai | 4 | 4 | N/A | 4 | 4 | 4 | 4 | 4 | 4 |
| xem-bai | 3 | 4 | N/A | 4 | 3 | 4 | 4 | 4 | 3 |
| loi-404 | 3 | 3 | N/A | 3 | 2 | 3 | 2 | 3 | 2 |
| loi-mang | 3 | 4 | N/A | 3 | 3 | 4 | 2 | 3 | 3 |
| dang-tai | 3 | 3 | N/A | 2 | 4 | 4 | 2 | 3 | 3 |
| lop-hoc-trong | 4 | 4 | N/A | 3 | 4 | 4 | 2 | 4 | 4 |
| ta-lop-hoc (check only) | 4 | 4 | 5 | 4 | 4 | 4 | 3 | 4 | 4 |
| ta-lab (check only) | 3 | 3 | 3 | 2 | 3 | 3 | 3 | 2 | 3 |
| admin (check only) | 3 | 2 | N/A | 3 | 3 | 4 | 3 | 2 | 3 |

## Problems by screen

### dang-nhap / dang-ky
- **Card rim:** the gradient shows only on the left and bottom edges plus the top-right corner, in all four variants. It reads as a rendering glitch rather than a rim. Make it even all the way round, or make one side clearly intentional.
- **Background behind the card (2560):** an extra soft orange blob sits just right of the card (about x=1550, y=650). It makes the card edge look dirty, especially in light mode. Move it away from the card or tone it down.
- **Size at 2560:** the card is a fixed 400px with 14px labels on a 2560 canvas. It looks tiny and lost. Scale it up (about 440–480px wide, 15–16px text) at large widths.
- **Footer:** "Mỗi tài khoản một cửa sổ trình duyệt. · Phiên bản 745610d pa5" is about 12px grey on a busy particle background. It is hard to read in light mode. Raise the contrast or put it on a solid strip.
- **Register:** the "15–128 ký tự." hint sits with the same spacing as the gap to the next label, so it floats between two fields. Tighten it to the password field (4px above, 16px below).

### lop-hoc (student home)
- **Good:** the "HẠN GẦN NHẤT / còn 1 giờ" hero passes the 3-second test in both themes.
- **Button misaligned (2560):** "Vào lớp" sits at x≈2280, but the content grid ends at x≈2015. Align the page-header action to the grid's right edge.
- **Empty space (2560):** content stops at about 2015px, leaving about 540px of dead space on the right and about 650px below. Either cap the whole page (header included) at about 1600px and centre it, or let the right column hold more.
- **Hero stripe:** the amber left bar is a short inset sliver (about y=294–372) inside a rounded card. It looks detached. Run it the full height of the card and clip it to the radius.
- **Equal weight (2560):** "Đã đóng" gets the same headline weight as "Đang mở" side by side. Make the closed column visually quieter (smaller header, muted rows), since open labs are the purpose of the page.
- **Wording:** "Lớp của bạn" says "Mở lớp để xem đủ lab, kể cả lab đóng từ lâu." right under "Đã đóng" says "Hiện 3 lab đóng gần nhất. Mở lớp để xem đủ." The same instruction appears twice, 300px apart. Keep one.

### trang-lop (class page)
- **Header:** the "9 lab" subtitle is the only header content. Add the class meta (for example "4 đang mở · 1 sắp hết hạn") so it matches the sidebar summary.
- **Inconsistent rows:** open rows here have no subtitle, but on the home page they carry the class name. Row heights differ between the two pages (about 78px vs 85px), and the hero card is shorter here. Align the row anatomy.
- **Empty space (2560):** the right column ends at y≈505 and the left at y≈615, with about 800px empty below. Acceptable for this data, but the page has no width cap.

### vao-lop / vao-lop-loi
- **Card stuck left (2560):** a 448px card hugs the left edge of a 2240px canvas. Centre it, or put a short explanation or illustration beside it.
- **Error shown twice:** the error appears in both a toast (top right) and an inline line under the field, with the same sentence. The toast is a fixed constraint, but the duplication is noisy. Keep the inline message short (for example "Kiểm tra lại mã") and let the toast carry the sentence and slug.
- **Toast far from cause (2560):** the toast lands at x≈2150–2535, about 1800px from the field. Anchor toasts to the content area's right edge, or show them top-centre.
- **Light-mode toast:** red text on a saturated pink fill with a red border reads as alarm. Use a neutral surface with a red icon and left border.

### lab-dang-mo / lab-sap-het-han / lab-chua-nop
- **Submit button detached (2560):** "Nộp bài" sits at x≈1800, about 1300px from the deadline at x≈490. Put the primary button in the meta row next to "Hạn nộp", or in the "Bài nộp của tôi" header.
- **Eyebrow repeats breadcrumb:** "CTDL & GT · NHÓM 2 (CS163)" duplicates the breadcrumb directly above it. Remove one.
- **Empty "Điểm" card:** on an open lab it takes about 180px of the main column to say "Chưa có điểm". Collapse it to a single line, or move it under the submissions panel.
- **Submission rows:**
  - Each row has three lines (pill, then id, then time).
  - At 1366 the timestamp wraps to its own line, so rows are about 100px tall and only 4 fit above the fold.
  - "Xem bài" floats mid-right with no button affordance.
  - "hôm nay" / "hôm qua" are set in monospace, which looks wrong for Vietnamese words. Use the sans font for the relative word and mono only for digits.
  - Fix: put pill, id and time on one line at ≥1200px and make "Xem bài" a small ghost button.
- **Small text:** "Bài nộp cuối cùng trước hạn được tính." (panel footer) and "trừ trên thang 10" are about 12px light grey. This is key grading information and needs at least 13–14px with stronger contrast.
- **Dark-mode pills:** RE/WA/TLE/CE are dark-red or brown on a dark surface with low contrast. Raise the tint lightness.
- **lab-chua-nop:** the right panel has "Nộp bài" in the header and "Nộp bài đầu tiên" in the body, two submit buttons in one view. Fine as a duplicate, but make the body one primary and the header one secondary.

### lab-dong-chua-cong-bo
- **Disabled button:** the dashed-outline "Nộp bài" with a lock looks like a file drop zone. Use a solid muted outline. The explanation "Lab đã đóng nhận bài." is right-aligned under it and reads as an orphan; left-align it with the button text, or use a tooltip plus the inline text.
- **Sidebar clipping (1366):** the next item ("Ngăn xếp / đóng 3 ngày trước") is half cut by the settings bar with no fade. Add a bottom fade or shadow on the scroll area.
- **Order:** "Đề bài" comes first and the not-published "Điểm" last. Right for a closed lab, but the submissions panel should state which submission is counted. Only the 12px footer says so.

### lab-diem-khieu-nai (+full)
- **Struck-out deduction:** C1 "−3 đã gỡ" renders as a long dash glued to the 3 ("—3"), which reads as a negative sign, not a strike-through. Use a grey "−3" with a clear line-through plus a "đã gỡ" pill. Also label C2's red "-4" (for example "đang trừ").
- **Mixed separators:** dashed lines inside a deduction block and solid lines between sections. The dashed divider under "Xem bằng chứng" splits the appeal from its own deduction. Use one divider style and group each deduction with its appeal in an inset box.
- **Score history:** "3 → 6 · TA Lớp 1" repeats the TA reply text already shown above. Merge or trim it.
- **"Hiện ràng buộc":** a plain text toggle inset about 33px from the right edge. Every other card header keeps its right element at about 20px. Align it and add a chevron.
- **Sidebar header lost:** at 1366 the sidebar auto-scrolls so it starts on an orphan "còn 3 ngày" line and the "LỚP HỌC" header is hidden. Scroll the active item into view without cutting the group above it.
- **Empty space (2560 full page):** the right column ends at y≈480 while the left runs to about 1450. Make the submissions panel sticky.

### lab-cong-bo-khong-nop
- **Bare empty panel:** the right panel says only "Chưa có bài nộp", centred, with no explanation, unlike the open-lab empty state. Add "Lab đã đóng; không còn nhận bài" or similar.
- **Score row alignment:** "Bạn không nộp bài cho lab này" sits on the baseline at the bottom-left while "0 / 10" is large on the right. The vertical gap between them looks accidental. Centre both vertically.

### hop-nop-bai (submit dialog)
- **Disclaimer too small:** the privacy/AI notice is 12px grey and wraps to two lines. It matters and is unreadable. Use 13–14px, or an info row with an icon.
- **Code field:** the textarea uses the sans font and has no monospace placeholder. Show a mono placeholder such as "// dán mã C++ tại đây".
- **Accent overuse:** the selected radio card has a teal fill and teal border, so the accent is spent on a choice, not an action. Use a neutral selected state.

### hop-khieu-nai (appeal dialog)
- **No guidance:** no helper text and no length hint under "Lý do". Add one line ("Nêu dòng code và lý do…").
- **Spacing:** "C1 · -3" is in mono bold with the description in grey sans immediately after, crowded together. Put the code and penalty on their own line.

### xem-bai (submission detail)
- **No syntax highlighting** in either theme. For a C++ tool this looks unfinished.
- **Cut-off line (1366):** line 25 is cut in half by the footer with no fade. Add a fade at the bottom edge of the scroll area.
- **Verdict missing:** the header shows only the status pill. Once judged, the verdict and score should sit here too. If the pill is the only slot for that, make it larger.

### loi-404
- **Sentence repeated:** the headline line and the body line are the same sentence ("Trang không tồn tại, hoặc thuộc lớp bạn không tham gia."). Keep the sentence plus the slug once and drop the duplicate.
- **Too loud:** the light-mode alert has a saturated pink fill, a red border and red body text, which is heavy for a calm "not found" page. Use a neutral card with a red icon.
- **Placement (2560):** a 550px box in the top-left corner. Centre the error block in the content area.

### loi-mang
- **Weak retry:** "Thử lại" is a small secondary pill. Retry is the main action; make it primary.
- **Capitalisation:** "Về Lớp học" has a capital L mid-phrase. Use "Về lớp học".
- **Generic breadcrumb:** "Lớp học › Lab" says nothing. Show the class name if known, or omit the crumb.

### dang-tai (loading)
- **No header skeleton:** the "Đang tải lab" H1 is followed by about 110px of blank space where the status/deadline row should be, so the page jumps on load. Add skeleton blocks for the meta row and the submit button.
- **Generic skeleton:** identical grey bars that don't match the real section shapes (statement, constraints, submissions).

### lop-hoc-trong (new student, no class)
- **Placement (2560):** the 576px empty card sits top-left with a vast void around it. Centre it, or add a short how-to (where to get the invite code) beside it.
- Otherwise clean.

### ta-lop-hoc (check only)
- Not broken.
- **Crowded at 1366:** "Sắp mở" starts only about 16px under the open-labs list. Use the same 48px section gap as elsewhere.

### ta-lab (check only)
- **Header misaligned:** "Hạn nộp" label baseline (y≈161) doesn't line up with the date (y≈149), and "còn 3 ngày" is stacked under the date. This is a different header pattern from the student lab page.
- **English labels:** tabs and filters mix English ("Review queue", "Mọi verdict", "violation/unsure/pass").
- **Progress bar:** the "0 / 0" bar is a flat grey line.
- **Width:** the content spans 1960px here vs about 1536px on the student lab page.

### admin (check only)
- **Retry placement:** "Thử lại" sits outside and below the alert, unlike loi-mang where it is inside. The alert stretches the full 1960px, a third width standard.

## The 5 most important fixes, in order

1. **One width system for 2560.** There are three different content widths (about 1536 lab, about 1700 home, about 1960 staff), page-header buttons that don't align with the grid ("Vào lớp" at 2280 vs grid end at 2015), and forms, errors and empty states pinned top-left. Pick one max width (about 1600px), centre it, align every header action to its right edge, and centre small single-card pages.
2. **Put the lab page's primary action next to the deadline.** Move "Nộp bài" beside "Hạn nộp" (or into the submissions header). Drop the class eyebrow that repeats the breadcrumb. Collapse the empty "Điểm" card on unpublished labs to one line so the statement and submissions get the space.
3. **Rebuild submission rows.** Put pill, id and time on one line, use sans for "hôm nay" / "hôm qua", make "Xem bài" a real button, and fix the low-contrast dark-mode verdict pills. Raise all 12px grading text ("Bài nộp cuối cùng trước hạn được tính.", "trừ trên thang 10", the submit-dialog disclaimer) to at least 13–14px with stronger contrast.
4. **Make error, toast and loading states calm and consistent.** Remove the repeated sentence on 404 and the duplicated toast-plus-inline join error. Use a neutral surface with a red accent instead of a saturated pink fill. Keep retry inside the alert as the primary button. Fix "Về Lớp học". Add a header skeleton so loading doesn't jump.
5. **Finish details that look broken.**
   - The struck "−3 đã gỡ" that reads as "—3".
   - The uneven gradient rim on the login/register card and the stray blob behind it.
   - The detached amber sliver on the home hero card.
   - The sidebar items cut off with no fade, and auto-scroll that hides the group header.
   - The misaligned "Hiện ràng buộc" toggle.
   - Mixed dashed and solid dividers in the deductions block.
   - No syntax highlighting in the submission detail.
