# Redesign T13 — reviewer vòng 2

Reviewer mới, cũng là subagent riêng. Nó chỉ nhận 92 đường dẫn ảnh `r2-*` và cùng rubric như vòng 1, không nhận code, mô tả ý định hay review trước. Vòng này có thêm một đoạn ngữ cảnh nêu các quy tắc nhóm đã chốt: mã trạng thái kèm nghĩa tiếng Việt, GMT+7 cạnh mọi mốc giờ, slug lỗi, dòng phiên bản và giới hạn của fixture. Reviewer được dặn không trừ điểm vì các quy tắc này. Phần dưới là nguyên văn kết quả, chỉ thêm tiêu đề.

---

## Scores

| Screen | 1 Hierarchy | 2 Grouping | 3 3-second test | 4 Align/rhythm | 5 Colour | 6 Type | 7 Wide (2560) | 8 Consistency | 9 Finish |
|---|---|---|---|---|---|---|---|---|---|
| dang-nhap | 4 | 4 | N/A | 4 | 3 | 4 | 3 | 4 | 3 |
| dang-ky | 4 | 3 | N/A | 4 | 3 | 4 | 3 | 4 | 3 |
| lop-hoc | 4 | 4 | 4 | 4 | 3 | 4 | 3 | 4 | 4 |
| trang-lop | 4 | 4 | 4 | 4 | 3 | 4 | 3 | 4 | 4 |
| vao-lop | 3 | 4 | N/A | 4 | 4 | 4 | 2 | 4 | 3 |
| vao-lop-loi | 2 | 2 | N/A | 3 | 3 | 4 | 2 | 3 | 2 |
| lab-dang-mo | 3 | 4 | 3 | 3 | 3 | 4 | 2 | 4 | 3 |
| lab-sap-het-han | 4 | 4 | 4 | 4 | 3 | 4 | 3 | 4 | 4 |
| lab-chua-nop | 3 | 4 | 3 | 4 | 3 | 4 | 3 | 4 | 3 |
| lab-dong-chua-cong-bo | 3 | 3 | 3 | 3 | 3 | 4 | 3 | 3 | 3 |
| lab-diem-khieu-nai (+full) | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 2 |
| lab-cong-bo-khong-nop | 4 | 4 | 3 | 4 | 4 | 4 | 3 | 3 | 2 |
| hop-nop-bai | 3 | 4 | N/A | 4 | 4 | 4 | 3 | 4 | 3 |
| hop-khieu-nai | 4 | 4 | N/A | 4 | 4 | 4 | 4 | 4 | 4 |
| xem-bai | 3 | 3 | N/A | 4 | 4 | 3 | 2 | 3 | 2 |
| loi-404 | 3 | 4 | N/A | 4 | 4 | 4 | 3 | 3 | 3 |
| loi-mang | 2 | 3 | N/A | 3 | 2 | 4 | 2 | 2 | 2 |
| dang-tai | 2 | 3 | N/A | 4 | 4 | 4 | 2 | 3 | 2 |
| lop-hoc-trong | 4 | 4 | N/A | 4 | 4 | 4 | 2 | 4 | 3 |
| ta-lop-hoc | 4 | 4 | 4 | 4 | 3 | 4 | 3 | 3 | 4 |
| ta-lab | 3 | 3 | 3 | 3 | 3 | 4 | 3 | 2 | 2 |
| admin | 3 | 3 | N/A | 4 | 3 | 4 | 3 | 2 | 3 |

## Problems by screen

**dang-nhap**
- **Card border:** the border is a gradient stroke that runs teal on the left edge and orange/pink along the bottom and right (around 484–882, 287–541). It is uneven and looks like a rendering glitch. Use a 1px neutral border, or one consistent hairline.
- **Background specks:** the orange dots scattered over the whole background look like dust on the screen, especially in light mode. Remove them, or keep only the two soft glows.
- **Stray glow at 2560:** a third peach glow sits right behind the card at about (1550, 650) and makes the right half of the card look muddy. Push the glows to the corners.
- **Dark mode button:** the "Đăng nhập" label is dark grey on mid-teal, which reads dim. Use near-black text, or a deeper teal with white text, and check for at least 4.5:1 contrast.
- **Footer copy:** "Mỗi tài khoản một cửa sổ trình duyệt." is cryptic as a first-run message. Rephrase it, or move it behind an info icon.

**dang-ky**
- **Duplicate icons:** "Tên hiển thị" and "Tên đăng nhập" use the same person icon (259 and 338). Use an @ or ID icon for the username.
- **Hint placement:** the "15–128 ký tự." hint (457) floats with almost the same spacing above and below, so it could belong to either field. Tighten it to the password field (4px gap) and add 8px more before "Nhập lại mật khẩu".
- **Shared issues:** the same gradient border, background specks and dark-mode button contrast as login.

**lop-hoc (student home)**
- **Duplicate deadline:** the "HẠN GẦN NHẤT" card repeats the first row of the "Đang mở" list right below it. Either drop that row's warning badge or make the card the only place with the big countdown. At the moment "còn 1 giờ" appears three times on one screen, counting the sidebar.
- **Stat cards look like buttons:** "ĐANG MỞ 5" and "ĐÃ ĐÓNG 6" have card styling but probably do nothing. If they are not clickable, make them flatter, for example one row of stats without borders. If they are clickable, add hover and chevron affordances.
- **Amber is overloaded:** it carries urgency here ("còn 1 giờ", "Sắp hết hạn", the "2" in SẮP HẾT HẠN) but also the brand logo, the login glows and the "Chờ quyết định" chip. Reserve amber for deadline urgency.
- **Wide screen (2560):** the content column (844–2004) is centred in the main area, but the breadcrumb (x≈349) and the footer version (x≈320) stay pinned left. They should share the content column's left edge.
- **Section consistency:** "Lớp của bạn" at the bottom has no eyebrow for students, but the TA version adds "ĐÃ VÀO". Pick one.

**trang-lop**
- **No class action:** the page header has an eyebrow, title and "9 lab", but no class-level action. The empty top-right corner makes the header look unfinished compared with lop-hoc, which has the "Vào lớp" button there.
- **Closed rows:** at 2560 the closed rows ("đóng 20 giờ trước" plus date) give each lab two lines but say nothing about marks. Showing "Đã công bố" or "Chưa công bố" per closed lab would make the section useful.
- **Shared issues:** the same duplication and alignment notes as lop-hoc.

**vao-lop**
- **Narrow card:** the form card (320–768) leaves 60% of the width empty at 1366 and about 80% at 2560. Centre it, or pair it with a short "how to get a code" panel.
- **Code input:** the input has no placeholder or format hint. An 8-character code should show a mono placeholder such as "ABCD1234", letter-spaced or split into groups.

**vao-lop-loi**
- **Error far from the field:** the only error is a toast in the top-right corner (958–1342 at 1366, 2150–2535 at 2560), about 1300px from the field at 2560. The input is not marked invalid. Put the message under the field with a red border and keep the slug inline. Use a toast only for global failures.
- **Dark mode toast:** red text on dark red is low contrast. Raise the text lightness.

**lab-dang-mo**
- **Status hard to read:** the status pill "Đang mở" (blue, about 11px, at 320–410, 208) and "còn 3 ngày" (bold, about 14px) are the smallest elements in the header. To tell open from closed at a glance, merge them into one larger chip, for example "Đang mở · còn 3 ngày".
- **Unbalanced columns:** the right column is far taller than the left. At 1366 it runs below the fold while the left column ends at 667, and the "Điểm" card is pushed off-screen. At 2560 the list of 8 submissions makes the right column about 1250px tall next to 640px on the left. Show the latest 3–4 submissions with "Xem tất cả", or let the statement column grow.
- **Submission meta line:** in "abec82ee [copy] · hôm nay 00:12:11 GMT+7" the "·" sits after the copy icon with uneven gaps. Put the icon after the date, or drop the dot.
- **Dashed badge:** "Đang được tính" has a dashed border. Elsewhere dashed borders read as placeholders or drop zones. Use a solid neutral chip.
- **Red penalty pills:** the constraint penalties "−3" and "−4" are red pills before any violation exists, which alarms students for nothing. Make them neutral grey. In dark mode they are also nearly unreadable.

**lab-sap-het-han**
- **Duplicate deadline:** the warning banner (320–1334, 281) repeats exactly what the metadata row says. Keep the banner and demote the metadata deadline, or merge the two.
- **Dark mode banner:** the brown banner is a heavy slab and the darkest-saturation element on the page. Lighten its background and keep only the icon and text in amber.
- **Wrong verb tense:** "WA · Đang được tính". If this is the counted submission, the wording should not suggest it is still in progress.

**lab-chua-nop**
- **Empty state copy:** "Bấm Nộp bài ở đầu trang" points the student away from the empty state. Put the Nộp bài button inside the empty card as well.
- **Two empty cards:** "Chưa có bài nộp" and "Chưa có điểm" are stacked and both show the speck decoration. That is two cards of nothing. Collapse them into one card, or hide the Điểm card until something has been submitted.

**lab-dong-chua-cong-bo**
- **Header shifts when closed:** the disabled ghost "Nộp bài" with the helper text "Lab đã đóng nhận bài." pushes the metadata row down 24px (182 to 206) compared with open labs. Moving between open and closed labs makes the layout jump. Replace the disabled button with a status line that keeps the same height, or drop it.
- **Wording:** "Đang được tính" is still shown after the deadline has passed. The published lab uses "Được tính", so the wording is inconsistent.
- **Low-weight status:** the "Đã đóng" pill is grey and small. Closed state is only legible through the disabled button.

**lab-diem-khieu-nai (+ full)**
- **Unclear removed penalty:** C1 shows "0" in bold mono with "gỡ −3" in a tiny line below it (885/587), which is ambiguous. Show "~~−3~~ 0 · đã gỡ", with strikethrough, on one baseline.
- **Misaligned dividers:** the dashed dividers under "Xem bằng chứng" stop at about x=855 while the card content runs to 889. The "Xem bằng chứng" link is also indented 13px from the text edge (354 against 341). Align both to the content edges.
- **Type size:** in "Lịch sử điểm" the reason "Khoản trừ được gỡ sau khi kiểm tra lại." is about 16px, larger than every other line in the card (14px). Normalise it.
- **Chip style:** the "Chờ quyết định" chip is dashed amber, the "Đã chấp nhận" chip is solid green, and "Đã gỡ khoản trừ" is grey. Three chip styles appear in two lines. Use one solid chip style.
- **Unbalanced columns:** the score card is about 1000px tall and the right column ends at 545, leaving a large void. Make "Bài nộp của tôi" sticky, or move appeals into the right column at 2560.
- **Statement placement:** "Đề bài" is pushed below the fold under the score. That is fine for a closed lab, but "Ràng buộc" collapsed at the very bottom ("Hiện ràng buộc") is far from the C1/C2 references it explains. Put it next to the breakdown.

**lab-cong-bo-khong-nop**
- **Clipped sidebar item:** the active item "Red-team 231200 kiểm tra luật…" is cut off by the bottom controls (around 640). The tree does not scroll the active item into view.
- **Bare empty state:** "Chưa có bài nộp" has no supporting line, unlike the other empty states. Add "Bạn không nộp bài trước hạn.", or hide the card, since the score card already says so.

**hop-nop-bai**
- **Missing lab context:** the dialog does not show which lab is being submitted to or how much time is left. Add "Đếm từ · còn 3 ngày" under the title, because students submit under pressure.
- **Disclaimer outranks the task:** the AI disclaimer paragraph (173–197) is the first thing read. Move it to a small footnote above the buttons.
- **Code area:** the textarea is not monospace and has no line numbers. Make it mono.
- **Cancel button (light mode):** "Huỷ" has a grey fill that reads as disabled. Use an outline or ghost style.

**hop-khieu-nai**
- **Minor:** the dialog does not show how much time is left to appeal. Add "còn 5 ngày" to the subtitle.

**xem-bai**
- **Clipped code:** line 26 is cut off horizontally ("p->cou", seen in the 2560 shots) with no visible scrollbar or fade. Add a horizontal scroll indicator or soft wrap.
- **Narrow dialog:** at 2560 the dialog stays 768px wide, wasting room for code. Allow up to about 1100px.
- **Inconsistent timestamp:** the header timestamp is about 16px dark mono, while every other timestamp is 12px muted mono. Normalise it.
- **Sparse header:** apart from the judge-status badge there is nothing about the run. Even a "Kết quả chấm" placeholder row would make the dialog feel complete.

**loi-404**
- **Redundant labelling:** "404" in large grey type, "HTTP 404 · not-found" and "Không tìm thấy" say the same thing three times. Drop the giant numeral, or the HTTP line.
- **Empty top bar:** the top bar has no breadcrumb while every other page has one. Show "Không tìm thấy".
- **Width:** the card is 640px wide against the 1160px column used elsewhere.

**loi-mang**
- **Gap:** there is about 70px of dead space between the H1 and the alert (125 to 192).
- **Retry button:** the primary teal "Thử lại" sits inside a pink alert box and clashes. On admin, retry is a grey secondary button outside the box. Pick one pattern: neutral outline retry inside the alert, with the back link next to it.
- **Wrong breadcrumb:** it says "Lớp học" on a lab page. Keep the class and lab path.

**dang-tai**
- **No skeleton:** the page shows only a spinner line under a large H1 "Đang tải lab". Show a skeleton of the real lab header (title bar, 4 meta cells, two cards) so the layout does not jump.
- **Breadcrumb:** same problem as loi-mang.

**lop-hoc-trong**
- **Wide card:** the empty card is 1014px wide at 1366 and 1160px at 2560 for three lines of text. Cap it at about 560px and centre it.
- **Sidebar header:** "LỚP HỌC" sits above just "Vào lớp", which looks like a broken list. Show "Chưa có lớp", or hide the heading.
- **Specks:** the speck decoration again looks like noise.

**ta-lop-hoc**
- **Sidebar indent:** the "Sắp mở" item ("Duyệt đồ thị BFS…") has no bullet and is indented to x=51 instead of 65, so it lines up with neither the section header nor the lab items. Closed-lab items in the student sidebar have the same problem.
- **Row label:** "Mở lúc" sits on its own line above the date in each row. Use "mở 15/12 00:12 GMT+7" on one line.

**ta-lab (staff, check for breakage only)**
- **Header differs:** the TA lab header uses a different layout from the student one (no eyebrow, inline "Hạn nộp", date stacked over "còn 3 ngày"). The baseline of the "Hạn nộp" label does not line up with the date.
- **Alert bleeds:** the 403 alert runs edge to edge inside the queue card and touches its borders on both sides, producing a double border. Inset it by 16px.

**admin (staff, check for breakage only)**
- **Inconsistent retry:** "Thử lại" is a secondary button outside the alert, unlike loi-mang. This is not broken otherwise.

**Across all screens**
- **Sidebar items:** closed and upcoming items lose their bullet and secondary meta line, so the tree looks inconsistent.

## The 5 most important fixes, in order

1. **Lab page structure and the 3-second test.**
   - Use one header layout for open and closed labs, with no 24px jump.
   - Merge status and time left into one large chip ("Đang mở · còn 3 ngày", "Đã đóng · 3 ngày trước").
   - Cap the submission list at 3–4 rows with "Xem tất cả" so the Điểm card stays visible at 1366.
   - Make the right column sticky to fill the void at 2560.
2. **One error and loading system.**
   - Show the invite-code error inline under the field, with the input marked invalid.
   - Use one alert component everywhere: message, slug and a neutral retry inside it (fixes loi-mang, admin and ta-lab).
   - Inset the ta-lab alert so it stops bleeding into the card edges.
   - Use a skeleton loader and keep the correct breadcrumb on loading and error pages.
3. **Readable score breakdown.**
   - Show a removed penalty as strikethrough "−3" plus "đã gỡ".
   - Align the dashed dividers and the "Xem bằng chứng" links to the content edges.
   - Use one chip style with no dashed borders, and one type size in "Lịch sử điểm".
   - Put the constraints next to the C1/C2 rows.
   - Fix the "Đang được tính" wording on closed labs.
4. **Sidebar polish.**
   - Scroll the active item into view so it is never clipped by the bottom controls.
   - Give closed and upcoming items the same indent, bullet and meta line ("đóng 3 ngày trước", "mở 15/12") as open items.
5. **Colour discipline and finish.**
   - Make the constraint penalty pills neutral.
   - Fix dark-mode contrast on verdict and penalty badges, the red toast and alert text, and the dark-mode primary button labels.
   - Reserve amber for deadline urgency.
   - Remove the speck decoration and the multicolour gradient card border.
   - Align the breadcrumb and footer to the content column at 2560.
