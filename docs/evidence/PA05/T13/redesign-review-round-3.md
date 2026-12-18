# Redesign T13 — reviewer vòng 3

Reviewer mới, chỉ nhận 92 đường dẫn ảnh `r3-*` và cùng rubric, không nhận code hay review trước. Đoạn ngữ cảnh nêu các quy tắc đã chốt như vòng 2, thêm vài điểm. Lỗi vào lớp báo bằng toast. Nền hạt và viền chuyển màu ở đăng nhập đã được duyệt. “Đang được tính” đúng cho tới khi công bố. Nút Nộp bài mờ kèm lý do trên lab đã đóng. Phần dưới là nguyên văn kết quả, chỉ thêm tiêu đề.

Ghi chú của worker: reviewer cho rằng mốc giờ và code dùng “font mono dự phòng giống Courier”. Kiểm trong trình duyệt bằng `document.fonts` thấy IBM Plex Mono 400 và 600 đã nạp, và `<time>` có `font-family: "IBM Plex Mono"`. Plex Mono có chân kiểu slab nên dễ bị nhầm với Courier. Nhận xét này không phải lỗi nạp font.

---

## Scores

| Screen | Hierarchy | Grouping | 3-sec | Align/spacing | Colour | Type | Wide (2560) | Consistency | Finish |
|---|---|---|---|---|---|---|---|---|---|
| dang-nhap | 4 | 4 | N/A | 4 | 4 | 4 | 3 | 4 | 3 |
| dang-ky | 4 | 3 | N/A | 3 | 4 | 4 | 3 | 4 | 3 |
| lop-hoc | 3 | 3 | 4 | 4 | 3 | 4 | 2 | 3 | 3 |
| trang-lop | 3 | 3 | 4 | 4 | 3 | 4 | 2 | 3 | 3 |
| vao-lop | 4 | 4 | N/A | 4 | 4 | 4 | 2 | 4 | 4 |
| vao-lop-loi | 3 | 2 | N/A | 3 | 3 | 3 | 2 | 3 | 3 |
| lab-dang-mo | 3 | 3 | 4 | 3 | 2 | 3 | 2 | 3 | 3 |
| lab-sap-het-han | 4 | 3 | 5 | 4 | 4 | 4 | 2 | 4 | 3 |
| lab-chua-nop | 2 | 3 | 4 | 4 | 3 | 4 | 2 | 4 | 3 |
| lab-dong-chua-cong-bo | 3 | 3 | 4 | 3 | 3 | 4 | 2 | 3 | 2 |
| lab-diem-khieu-nai (+full) | 3 | 2 | 4 | 3 | 3 | 3 | 2 | 3 | 3 |
| lab-cong-bo-khong-nop | 4 | 3 | 4 | 4 | 3 | 4 | 2 | 3 | 3 |
| hop-nop-bai | 3 | 4 | N/A | 4 | 4 | 4 | 3 | 4 | 3 |
| hop-khieu-nai | 3 | 3 | N/A | 4 | 4 | 4 | 4 | 4 | 3 |
| xem-bai | 3 | 3 | N/A | 3 | 3 | 2 | 4 | 3 | 2 |
| loi-404 | 4 | 4 | N/A | 4 | 4 | 3 | 2 | 2 | 3 |
| loi-mang | 3 | 3 | N/A | 3 | 3 | 3 | 2 | 2 | 3 |
| dang-tai | 2 | 2 | N/A | 3 | 4 | 3 | 2 | 3 | 2 |
| lop-hoc-trong | 3 | 3 | N/A | 2 | 3 | 4 | 2 | 3 | 3 |
| ta-lop-hoc | 3 | 3 | 4 | 4 | 3 | 4 | 2 | 4 | 4 |
| ta-lab | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 2 | 3 |
| admin | 3 | 3 | N/A | 3 | 3 | 3 | 2 | 2 | 3 |

No screen gets a 5 on Wide or Finish. The same layout problem on wide screens and the same fallback monospace font appear on every app screen.

## Problems by screen

### dang-nhap
- **Card rim:** the approved gradient rim is drawn unevenly. In light 1366 it is thick on the left edge and the bottom line fades out about two-thirds of the way across, so it looks like a half-finished stroke rather than a full rim. Give it the same width all the way round, or fade it out evenly at both ends.
- **Footer fonts:** the version string "745610d pa5" is in a Courier-like monospace (thin, with serifs) next to a geometric sans. This fallback font is in every timestamp in the app (see fix 3).
- **2560:** the card is about 400px wide and stranded in the middle of the screen while the blurred colour blobs sit in the corners. Moving the blobs closer to the card, or making the card slightly bigger at large widths, would tie them together.
- **Empty fields:** there is no placeholder text, so the fields are just icon plus blank box. A hint such as "vd: 23127001" for the username would help.

### dang-ky
- **Helper text spacing:** "15–128 ký tự." sits closer to the next label ("Nhập lại mật khẩu") than to the password field it describes (light 1366, y≈457). Shrink the gap above the helper (about 6px) and add about 16px below it.
- **Repeated icon:** "Tên hiển thị" and "Tên đăng nhập" use the same person icon. Use a different one (for example an @ sign or ID card) for the username.
- **Password strength:** with a 15-character minimum, students need feedback while typing. Add a strength or length meter under the field.
- **Dark mode button:** the light teal button with dark text "Đăng ký" looks lighter in weight than the light-mode version. Use the same font weight in both themes.

### lop-hoc
- **Same lab shown three times:** "Chuỗi con… còn 1 giờ" appears in the HẠN GẦN NHẤT hero, again as the first row of "Đang mở", and again in the sidebar. Its "2 / Sắp hết hạn" stat card restates the same fact. Keep the hero, and drop the "Đang mở 5 / Đã đóng 6" stat cards: they are low-value numbers in the best spot on the page. Put the 1–2 labs closing within 24h directly in the hero.
- **Double signal on closing labs:** each such row has both a "Sắp hết hạn" amber pill and amber "còn 1 giờ" text. Pick one, preferably the coloured countdown.
- **Closed rows look like open rows:** the "Đã đóng" rows use the same title weight, colour and 85px height as open rows. Mute the titles, shorten the rows, and show the result instead (score, or "Chưa công bố"). That is the only thing a student wants from a closed lab.
- **Group headers too quiet:** "Đang mở", "Đã đóng" and "Lớp của bạn" are about 20px, barely bigger than row titles (about 16px), and their subtitles have the same weight as row metadata. Raise the headers to about 22–24px semibold and add more space above each group (currently about 45px; aim for about 64px).
- **2560 layout:** the 1160px content column is centred while the sidebar is pinned left, leaving a dead gap of about 565px between them. The breadcrumb also floats at x≈845, cut off from its sidebar toggle. Either anchor the content next to the sidebar, or let it grow to about 1440px and use a two-column layout (open list on the left, closed list and classes on the right).
- **Sidebar detail:** "Đã đóng (5)" is indented differently (chevron at x≈58) from the lab bullets (x≈53). The grey "Đang mở" label inside the sidebar reads like a list item, not a sub-header.

### trang-lop
- All the lop-hoc points apply: hero repeated in the first row, closed rows with the same weight as open rows, and no score or publish state on closed labs.
- **Uneven rows:** rows are 78px tall for a single line of title (the class name subtitle is removed here, unlike on the home page). Reduce to about 56px, or keep a second line with useful information such as your last verdict.
- **No submission state:** nothing shows whether you have already submitted to each open lab. Add a small "Đã nộp · AC" or "Chưa nộp" marker. This is the most useful extra signal for the 3-second test.
- **2560:** the page ends at y≈1255, followed by an empty lower half, with the version footer stuck at the very bottom.

### vao-lop
- **2560:** a 450px form card sits in a 1160px column with nothing beside it. Centre the card, or add a short "how to get an invite code" panel next to it.
- **Unused input:** the input has no placeholder or format hint such as "ABCD1234", even though the code is a fixed 8 characters. Consider eight segmented boxes or an uppercase monospace field.

### vao-lop-loi
- **Error far from its cause:** the toast is in the top-right corner (at 2560 it is about 1300px away from the field). The input itself shows no error state: its border stays neutral and "ZZZZ9999" looks valid. Keep the toast (team rule), but also give the field a red border and the slug in its helper line.
- **Slug font:** "(invite-code-invalid)" is a heavy red Courier line that is louder than the Vietnamese sentence. Use a muted colour and a smaller size for the slug.
- **Dark mode contrast:** pink text on maroon is low contrast, roughly 4:1, and the slug is weaker still.

### lab-dang-mo
- **History list noise:** the history panel repeats a teal "Xem bài" link 8 times, making the accent the loudest element in the right column. Make the whole row clickable with a chevron, and keep teal for "Nộp bài".
- **Odd copy-icon spacing:** in "abec82ee [copy] · hôm nay 00:12:11 GMT+7" the copy icon is wedged between the hash and the "·". Put the copy icon after the hash with 4px spacing, or show it only on hover.
- **Blue means two things:** blue is used for "Đang mở" (status pill and sidebar dots) and also for "judging · đang chấm". Give lab status its own hue, or use neutral for "open".
- **Unbalanced columns at 2560:** the left column (Đề bài + Ràng buộc) ends at y≈640, while the right column runs to y≈1257 with an 8-row history and the Điểm card. That leaves a 600px void on the left. Cap the history at about 4 rows with "Xem tất cả", or move Điểm to the left column.
- **Decorative particles:** the "Chưa có điểm" empty state in the Điểm card has scattered particles behind its text. Inside a data card they look like dust or rendering noise. Remove them; keep particles for the login screens only.
- **Small penalty labels:** the "−3 / −4" pills and "trừ trên thang 10" are small (about 12px) and the scale note is hard to find. Put "thang 10" in the Ràng buộc header as normal-size text.

### lab-sap-het-han
- This is the best screen: the banner "còn 1 giờ để nộp bài" plus the amber status make the deadline obvious.
- **Deadline repeated:** the deadline appears three times in 150px (meta strip, banner, sidebar). Drop the "Hạn nộp" item from the meta strip when the banner is showing, or merge the two.
- **Hard to read in dark mode:** the amber banner text "còn 1 giờ để nộp bài" is fine, but the rest of the banner sentence is low contrast.
- **2560:** everything ends at y≈725, followed by a large empty canvas.

### lab-chua-nop
- **Weak call to action:** the "Chưa có bài nộp" empty state is a calm grey card that points elsewhere ("Bấm Nộp bài ở đầu trang"). For a student who has not submitted, this is the main task. Put a primary "Nộp bài" button inside the empty state, and consider a "Bạn chưa nộp" line next to the deadline in the meta strip.
- **"Trực tiếp" with nothing to watch:** the green live indicator shows on an empty list. Hide it until a submission exists.
- **Decorative particles:** the same particle noise appears in both empty cards.

### lab-dong-chua-cong-bo
- **Sidebar clipping (1366):** in the expanded sidebar, the "Ngăn xếp / đóng 3 ngày trước" item is cut in half by the bottom toolbar (y≈645), with no fade or scroll cue. Add a fade mask and an inner scroll shadow.
- **Two bordered boxes stacked:** the "Đã đóng (5)" group header gets a bordered pill style, and the selected item directly under it is also bordered, so they compete. Remove the border from the group header.
- **Uneven indent:** "Xem tất cả (5)" is indented less (x≈51) than the items (x≈65).
- **Hint too small:** "Lab đã đóng nhận bài." is tiny (about 12px) and right-aligned under the disabled button. It is easy to miss, and it is not aligned to the right edge of the column. Make it 13–14px and align it to the right edge.
- **Ambiguous chip:** "Đang được tính" (grey) next to AC sits beside a "Chưa công bố" Điểm card. The wording is correct, but a grey chip next to a green verdict makes it look disabled. Use a subtle outline chip instead.

### lab-diem-khieu-nai (+full)
- **"Published" said three times:** the header pill "Đã công bố", the line "Công bố lúc …" and the hero label "Điểm đã công bố" all say the same thing. Keep the timestamp line and drop the other two. Also make the pill a success colour: in dark mode it is almost invisible, grey on grey.
- **Two numbers on C1:** C1 shows "0" bold with "gỡ −3" in tiny text below it, right-aligned. It reads as two competing numbers. Use "~~−3~~ → 0 · đã gỡ" on one line.
- **Mixed dividers:** dashed dividers (above the appeal block) and solid dividers (between C1 and C2) are mixed inside one card. Use one style throughout.
- **Repeated row structure:** each constraint stacks label, rule, explanation, code line, "Xem bằng chứng" (teal), status chips, sent time, reason, TA reply. That is 9 lines with no visual nesting, so the appeal does not read as a reply thread. Indent the appeal block, or give it a tinted background with a left rule.
- **Same note twice:** "Lịch sử điểm" repeats "Khoản trừ được gỡ sau khi kiểm tra lại." from the C1 appeal.
- **Empty right column at 2560:** below "Bài nộp của tôi" there is about 900px of nothing, while the left card scrolls far down. A sticky score summary in the right column would fill it.
- **Unbalanced layout:** "Ràng buộc" collapsed at the bottom ("Hiện ràng buộc") duplicates the rule text already shown in C1/C2. The "Hiện ràng buộc" link also sits about 13px left of the right padding line used elsewhere.

### lab-cong-bo-khong-nop
- **Duplicate empty state:** "Chưa có bài nộp" (centred, with particles) in the right card repeats "Bạn không nộp bài cho lab này" in the left card. Replace it with "Không có bài nộp trước hạn" in muted text and no particles.
- **0/10 not differentiated:** "0 / 10" uses the same black display style as a real grade. Give the "no submission" case a muted style, or add a small explanatory chip.
- **2560:** the content ends at y≈745, leaving roughly 60% of the screen empty.

### hop-nop-bai
- **Missing context:** the dialog does not name the lab or the time left. A student submitting with 1 hour left cannot see the deadline behind the blur. Add "Đếm từ · còn 3 ngày" under the title.
- **Button enabled on empty field:** "Nộp bài" is enabled while the textarea is empty. Disable it until there is code.
- **Text order:** the privacy text (two lines of grey) comes before the choice and the editor. Move it to small text near the buttons, so the eye goes straight from the title to the code.
- **Plain textarea:** the textarea is a plain box. Give it monospace, line numbers, and a minimum height of about 320px. At 2560 the 1000px-wide dialog has a textarea of only about 240px.

### hop-khieu-nai
- **Missing appeal context:** the dialog shows the rule text but not the deduction (−3), the flagged line, or the appeal deadline ("Khiếu nại tới 17/12 · còn 5 ngày"). Add them as a small summary row.
- **No length hint:** the textarea has no placeholder or minimum/maximum length hint.
- **Hidden trigger:** the button that opens this dialog ("Khiếu nại", visible blurred behind it) is a small grey chip, the least visible control on the card. Use an outline button with an icon.

### xem-bai
- **Wrong code font:** the code is rendered in a Courier-like fallback (thin strokes, odd curly braces) with no syntax highlighting. Load a real coding font (JetBrains Mono, IBM Plex Mono) and add basic C++ highlighting.
- **Line numbers misaligned:** the line numbers sit about 2–3px higher than their code lines (for example "1" at y≈148 vs "#include" at y≈151). Match line-height and baseline.
- **Not enough detail:** the header shows only hash, time and status. Add the lab name, verdict and test summary, and mark the lines flagged by constraints. At 1366 the modal fills the full height and the code is cut off at line 23 with no fade.

### loi-404
- **Different layout from other errors:** this uses a card with an "HTTP 404 · not-found" overline, unlike loi-mang (title plus red alert) and admin (alert with the button outside). Pick one error template.
- **Empty breadcrumb:** the top bar shows only the toggle, with no breadcrumb.
- **2560:** a 640px card is pinned to the top-left of a 1160px column. Centre it, or give it room to breathe vertically.

### loi-mang
- **Over-wide alert:** a single-line alert stretches the full 1160px at 2560. Cap it at about 640px.
- **Inconsistent capitalisation:** "Về Lớp học" uses a capital L, which differs from other labels (sentence case elsewhere).
- **Unhelpful breadcrumb:** it says only "Lớp học". It should keep the class and lab the user was trying to open.
- **Slug style:** the slug "(internal)" has the same Courier problem as elsewhere.

### dang-tai
- **Repeated text:** the title "Đang tải lab" is repeated by "Đang tải nội dung lab…", with a 70px gap between them.
- **No skeleton:** a bare spinner means the layout jumps when content arrives. Show skeletons in the shape of the meta strip and the two cards.
- **2560:** a nearly empty screen.

### lop-hoc-trong
- **Misaligned card:** the empty card is centred in the column (x≈540–1115 at 1366) while the page title is left-aligned at x≈320, so the two do not line up. Left-align the card, or put the invite-code input directly on the page instead of a second step.
- **Decorative particles:** particle noise inside the card again.

### ta-lop-hoc (staff; not broken)
- It works. Same issues as the student home: repeated hero, closed rows with full weight, and a dead gap at 2560. "Sắp mở" with "Mở lúc 15/12/2026" is clear.

### ta-lab (staff; not broken)
- **Different header:** the header differs from the student lab page. There is no labelled meta strip, and the "Hạn nộp" label is not aligned with the stacked mono date and "còn 3 ngày" below it. Reuse the student meta strip.
- **Alert pokes out of the card:** the forbidden alert stretches to the card edges and its corners poke out past the card's rounded corners. Inset it with padding.
- **Placeholder progress bar:** the "0 / 0" progress bar is a grey line that looks like a placeholder.

### admin (staff; not broken)
- **"Thử lại" in a different place:** here it is a grey ghost button outside the alert. On loi-mang it is teal and inside the alert. Make it consistent.

## Top 5 fixes, in order

1. **Fix the wide-screen layout (2560).** Every app screen centres a 1160px column next to a left-pinned sidebar, leaving about 565px of dead gutter and a breadcrumb cut off from its toggle. Either anchor the content next to the sidebar, or widen to about 1440px. Then use the width: home and class pages as a two-column layout (open | closed + classes); lab pages with a sticky right column so the left column no longer ends at y≈640 while the right runs to y≈1250.
2. **Make closed labs quieter and more useful, and stop repeating the nearest deadline.** On home and class pages, mute and shorten closed rows and show "Đã công bố · 6/10" or "Chưa công bố" instead of a deadline. Show "Đã nộp / Chưa nộp" on open rows. Drop the "Đang mở / Đã đóng" stat cards, and keep one closing-soon signal (hero plus a coloured countdown) instead of hero + stat card + pill + amber text + sidebar.
3. **Load a real monospace font and fix code rendering.** All timestamps, hashes, slugs, toasts and the code viewer fall back to a Courier-like face that clashes with the sans. In xem-bai, add C++ highlighting and align line numbers to the code baseline.
4. **One template each for errors and empty states, without particles.** Today 404 is a card, the network error is an alert with the button inside, admin has the button outside, ta-lab's alert pokes out of its card, and the join form shows no error on the field. Unify these. Remove the decorative particles from in-app empty states (Điểm, Bài nộp, Lớp học trống), where they look like rendering dust. Give "Chưa có bài nộp" on an open lab a primary "Nộp bài" button.
5. **Use colour for actions and states only.** Replace the eight teal "Xem bài" links with clickable rows. Give "Đã công bố" a success colour (it is invisible in dark mode). Separate lab-status blue from judging blue. Make the "Khiếu nại" trigger a proper outline button. Raise dark-mode contrast for the error toast, amber chips (TLE/MLE/Chờ quyết định) and published pills.
