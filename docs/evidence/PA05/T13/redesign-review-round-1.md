# Redesign T13 — reviewer vòng 1

Reviewer là một subagent riêng. Nó chỉ nhận 92 đường dẫn ảnh `r1-*` (sáng/tối, 1366×768 và 2560×1440) và rubric dưới đây, không nhận code hay mô tả ý định. Ảnh chụp từ `feat/pa05-t13-visual-redesign` với fixture giàu dữ liệu trên loopback. Phần dưới là nguyên văn kết quả, chỉ thêm tiêu đề.

Rubric: hierarchy, grouping, kiểm 3 giây (mở/đóng và hạn gần nhất), canh lề và nhịp khoảng cách, dùng màu, thang chữ, khoảng trống ở màn rộng, nhất quán, độ hoàn thiện. Mỗi màn chấm 1–5 cho từng tiêu chí.

---

## Scores (1–5)

| Screen | Hier. | Group. | 3-sec | Align/rhythm | Colour | Type | Wide (2560) | Consist. | Finish |
|---|---|---|---|---|---|---|---|---|---|
| dang-nhap (login) | 4 | 4 | N/A | 4 | 3 | 4 | 3 | 4 | 3 |
| dang-ky (register) | 4 | 4 | N/A | 3 | 3 | 4 | 3 | 4 | 3 |
| lop-hoc (student home) | 3 | 3 | 4 | 3 | 3 | 3 | 3 | 2 | 2 |
| trang-lop (class page) | 3 | 3 | 4 | 3 | 3 | 3 | 3 | 2 | 3 |
| vao-lop (join class) | 3 | 3 | N/A | 3 | 4 | 3 | 2 | 2 | 3 |
| vao-lop-loi (join error) | 2 | 2 | N/A | 3 | 3 | 3 | 1 | 2 | 2 |
| lab-dang-mo (lab open) | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 2 | 2 |
| lab-sap-het-han (closing <24h) | 2 | 3 | 2 | 3 | 3 | 3 | 2 | 3 | 3 |
| lab-chua-nop (no submission) | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 |
| lab-dong-chua-cong-bo (closed, no marks) | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 2 | 3 |
| lab-diem-khieu-nai (marks + appeals) | 2 | 2 | 3 | 2 | 3 | 2 | 1 | 2 | 2 |
| lab-cong-bo-khong-nop (marks, no submission) | 2 | 3 | 3 | 2 | 3 | 1 | 2 | 2 | 1 |
| hop-nop-bai (submit dialog) | 3 | 4 | N/A | 4 | 4 | 3 | 3 | 4 | 3 |
| hop-khieu-nai (appeal dialog) | 3 | 3 | N/A | 4 | 4 | 3 | 3 | 4 | 3 |
| xem-bai (submission detail) | 3 | 3 | N/A | 3 | 3 | 2 | 2 | 3 | 2 |
| loi-404 | 3 | 3 | N/A | 2 | 4 | 3 | 2 | 2 | 3 |
| loi-mang (network error) | 3 | 3 | N/A | 2 | 3 | 3 | 2 | 2 | 3 |
| dang-tai (loading) | 2 | 2 | N/A | 3 | 4 | 3 | 1 | 1 | 1 |
| lop-hoc-trong (no class yet) | 3 | 4 | N/A | 4 | 4 | 3 | 2 | 3 | 3 |
| ta-lop-hoc / ta-lab / admin (staff) | 3 | 3 | 4 | 3 | 3 | 3 | 2 | 2 | 2 |

## Problems per screen

### dang-nhap (login)
- **Card border:** the 1px rim blends teal, orange and red (most visible at the bottom-left and top-right corners), in both themes. It reads as a render artifact, not branding. Use one solid border, or a subtle single-hue glow.
- **"Đăng ký sinh viên" link:** it is grey and bold, like a disabled label, with no underline or accent colour. Show it as a link: accent colour, plus "Chưa có tài khoản?" before it, to match the register page.
- **Background:** orange dots spread over the whole page look like dust. The blur blob behind the card at 2560 shifts the card's apparent centre. Cut the dot density by about 80% and keep the blobs in the corners.
- **Password field:** has no show/hide toggle.
- **Version footer:** "Phiên bản 745610d pa5" is a developer string. Hide it from students or move it into a menu.

### dang-ky (register)
- **Icons:** "Tên hiển thị" and "Tên đăng nhập" use the same person icon. Use an @ or ID icon for the username.
- **Spacing:** the helper "15–128 ký tự." sits 20px below its field, but each label sits 8px above its field. That puts the helper closer to the next label than to its own field. Tighten it to about 6px under the field.
- **Gradient rim** problem as on login.

### lop-hoc (student home)
- **Counts disagree (serious).**
  - Sidebar, CTDL class: "3 đang mở · 1 sắp hết hạn", and 4 labs listed under "Đang mở".
  - "Lớp của bạn" card: "4 đang mở · 1 sắp hết hạn · 5 đã đóng".
  - Stat tiles: "Đang mở 5" includes the closing-soon labs.

  A student can't tell whether "closing soon" labs count as open. Choose one rule and apply it everywhere (my suggestion: open is the total, and closing-soon is a subset shown as "trong đó 1 sắp hết hạn").
- **Closed list is cut without saying so:** the "Đã đóng" header says 6, but only 3 rows show and there's no "Xem tất cả" link. The TA home has one.
- **Stat tiles at 1366:** "Đang mở / Sắp hết hạn / Đã đóng" are 180px tall. The label sits at the top, the number at the bottom, and there are about 80px of nothing in between. They also repeat the list just below. Shrink them to a single row of 64px, or drop them and keep only the "Hạn gần nhất" card.
- **"Hạn gần nhất" card wraps at 1366:** "CTDL & GT · Nhóm 2 (CS163) · / 12/12/2026 02:22 GMT+7" breaks over two lines with a stray "·" at the end of the first.
- **Section headers say everything twice:** each has a small overline and a heading ("ĐANG NHẬN BÀI / Đang mở", "HẾT HẠN NỘP / Đã đóng", "ĐÃ VÀO / Lớp của bạn"). Keep one level only.
- **Three status signals per row:** a badge, a coloured "còn 1 giờ", and a monospace date. "Đang mở" is blue, "Sắp hết hạn" is amber, and the accent is teal, so three hues compete. Drop the "Đang mở" badge inside the "Đang mở" section, since the section already says it. Keep amber only for under 24h.
- **"Vào lớp" button:** it sits vertically between the title and "2 lớp", not aligned to either. Align it to the title baseline.
- **Dates:** the monospace "GMT+7" on every row adds noise. Show the timezone once, in the page footer or a tooltip.
- **"Lớp của bạn" cards:** only the first has "Xem tất cả (5) →", so the two cards differ in height and content. They also sit at the very bottom, below all the labs. Either move them up as a filter or drop them, since the sidebar already lists the classes.
- **2560:** the content column is 1160px with about 560px of margin on each side. That's acceptable, but the stat row and the list share the same width, so nothing uses the extra space.

### trang-lop (class page)
- **Count mismatch:** "10 lab" under the title, but 4 open + 5 closed = 9. The sidebar says "3 đang mở" while the page says 4.
- **Same tile and duplicate-header problems** as the home page.
- **Version footer:** at 2560 it floats at the bottom-left under the sidebar edge, not aligned with the content column.

### vao-lop (join class)
- **Three nested labels for one field:** "Vào lớp" (h1), "Mã mời" (card header), "Mã mời của lớp" (label). Drop the card header.
- **Field width:** the input fills about 65% of the card and leaves a dead right side. At 2560 the card is half the column width and the field is 380px.
- **Input style differs from login:** login uses pill inputs with icons, this uses a rounded rectangle without an icon. Unify them.
- **Format hint:** use an 8-character segmented input or a monospace uppercase placeholder ("VD: AB12CD34"), so the format is visible at a glance.

### vao-lop-loi (join error)
- **The error appears only as a toast in the top-right corner.** At 2560 it sits about 1300px from the field. The field itself is not marked invalid. Show the message inline under the field with a red border, and keep the toast optional.
- **Raw error code:** "(invite-code-invalid)" is shown to students in monospace. Remove it, or move it into a details link.
- **Toast colours:** in light mode the toast uses a pink fill plus red text plus a red border, which is heavy. Pick one red signal.

### lab-dang-mo (lab open)
- **Status labels mix languages:** "queued · chờ chấm", "judging · đang chấm" and "failed · lỗi chấm" are English plus Vietnamese, while RE/CE/TLE/WA/AC appear as bare codes. A student can't read "RE" at a glance. Use Vietnamese first ("Lỗi khi chạy (RE)") and keep the code as a secondary label.
- **"Đang được tính" chip has a dashed border.** It looks like a placeholder or unfinished element. Use a solid chip, or a "✓ Được tính" text label.
- **Row layout varies:** the first row puts the timestamp under the badges, the other rows put it on the right. "Xem bài" ends about 13px before the timestamps' right edge. Use one fixed grid: badge | id | time | action.
- **Timestamps:** "hôm nay 00:12:11 GMT+7" sets Vietnamese words in a monospace font. Use the sans font for words and tabular figures for numbers.
- **"Điểm" empty state:** it has a scattered orange-dot texture (also behind "Chưa có bài nộp"). It reads as dust or JPEG noise, especially in dark mode. Remove it.
- **"Nộp bài" button:** it is centred against the metadata row, not the title. Place it at the title baseline, or make it a sticky action.
- **2560 layout:** the left column ends at y≈630, the right column runs to y≈1210, and about 60% of the screen is empty below the problem statement. Let the statement column scroll and keep the submissions panel sticky, or move the submissions list under the statement.
- **"trừ trên thang 10":** grey 12px text in the "Ràng buộc" header, easy to miss.
- **Penalty chips:** the red "−3" and "−4" are shown before any violation happens, which reads as already deducted. Use neutral chips ("tối đa −3").

### lab-sap-het-han (closing within 24h)
- **The one-hour deadline is not the loudest thing on the page.** It is the same small amber "Sắp hết hạn" chip plus "còn 1 giờ" in the metadata row, at the same weight as CPU/RAM. Add an amber banner or a large countdown next to "Nộp bài", e.g. "Còn 58 phút · hạn 02:22".
- **No visual difference from an open lab** beyond the chip colour.

### lab-chua-nop (open, no submission)
- **Empty submissions panel has no call to action:** it says "Chưa có bài nộp" but nothing prompts a submission. Add a secondary "Nộp bài đầu tiên" button or a hint pointing to the top-right button.
- **Footer note shown too early:** "Bài nộp cuối cùng trước hạn được tính." appears before any submission exists.
- **Same problem statement on every lab:** "Bảng băm…" shows the "Đếm từ" text. That's probably the fixture, but it makes the screenshots misleading.

### lab-dong-chua-cong-bo (closed, marks not published)
- **Disabled button still in the corner:** a ghost "Nộp bài" with the caption "Lab đã đóng nhận bài." The button also jumps up about 24px compared with open labs, so the header shifts between states. Replace it with a status line, e.g. "Đã đóng · chờ TA công bố điểm".
- **Tense:** "Đang được tính" on a closed lab should read "Được tính".
- **Sidebar clipping at 1366:** the expanded "Đã đóng" list is cut by the settings bar ("Cây nhị phân…" is half hidden) with no fade or scroll cue.
- **"Đã đóng" chip:** grey on grey, which is fine, but in dark mode it's nearly invisible.

### lab-diem-khieu-nai (published marks with appeals)
- **Layout imbalance (worst at 2560):** the narrow right column (about 400px) holds the score, breakdown, two appeals, the history and the submissions — about 1300px tall. The wide left column holds only the problem statement and a collapsed "Ràng buộc". Move the score breakdown and appeals into the main column. The score card should come first on a published lab.
- **Inverted type scale:** "Lịch sử điểm" body text ("Khoản trừ được gỡ sau khi kiểm tra lại.") is about 18px, while appeal text and the TA reply are about 12px. Set body text to 14px everywhere.
- **"6 / 10" is undersized:** plain black, about the size of a heading. Make it the hero (≥40px), with "/10" muted.
- **Code snippets:** "Dòng 8" and the code are indented differently, and at 1366 "seen;" wraps back to the left edge with no indent. Use a single-line horizontal scroll, or a line number plus code in a grid.
- **"Xem bằng chứng":** indented 13px from the rule text and styled as plain text. Align it to the left edge and style it as a link.
- **Appeal status chips:** "Đã chấp nhận" (green) and "Đã gỡ khoản trừ" (grey) sit side by side, and "Chờ quyết định" is amber with a dashed border. Use one chip per state.
- **Timestamps:** "Công bố10/12/2026" has no space between label and date. Dates alternate between monospace and sans.
- **"Hiện ràng buộc":** looks like plain text, not a toggle. Add a chevron.

### lab-cong-bo-khong-nop (published, student did not submit)
- **"0 / 10" renders in a fallback monospace font (Courier-like)**, about 40px, sitting directly under "Bạn không nộp bài cho lab này" with no gap. It's clearly broken next to the "6 / 10" style on the other screen. Use the same score component.
- **Empty submissions panel at 2560 (light):** completely blank, with no "Chưa có bài nộp" text. The 1366 and dark captures show the text. This looks flaky — check the render timing.
- **Texture:** the Điểm card shows it in some captures and not others.

### hop-nop-bai (submit dialog)
- **No lab name or deadline:** the dialog doesn't say which lab or how much time is left. Add "Đếm từ · còn 3 ngày" under the title.
- **Paste area:** not monospace and has no placeholder. Use a mono font with a placeholder like "// dán mã C++ tại đây".
- **"Nộp bài" is enabled on an empty textarea.**
- **Disclaimer:** the two-line AI disclaimer comes before the action choice, in body-size text. Make it smaller and move it to the footer.

### hop-khieu-nai (appeal dialog)
- **Missing context:** no penalty amount (−3), no appeal deadline (17/12), no character guidance.
- **"Gửi khiếu nại" is enabled while the reason is empty.**
- **Entry point:** the in-page "Khiếu nại" trigger (visible blurred behind the dialog) is a grey ghost pill. It should look like an action.

### xem-bai (submission detail)
- **Code font:** the code renders in a Courier-like fallback, with no syntax highlighting.
- **Clipped line at 2560:** line 26 is cut off (`p->cou`) with no horizontal scrollbar shown, even though the dialog is only about 760px wide on a 2560 screen. Widen the dialog on large screens.
- **No result detail:** it shows only "judging · đang chấm" — no test results, compile output or rule findings.
- **Header row:** the id, copy icon, date and chip run together on one line, and the copy icon is very close to the date. Add spacing or separators.

### loi-404
- **Positioning:** the card is centred in the main area, while every other page left-aligns to the content column. It also has a big empty right half.
- **Developer jargon:** the grey "404" plus monospace "HTTP 404 · not-found".
- **Breadcrumb:** empty, only the sidebar toggle shows.

### loi-mang (network error)
- **Copy doesn't match the screen:** the title is about a network failure, but the message says "Máy chủ đang gặp lỗi (internal)".
- **Breadcrumb** says "Lớp học" on a lab route.
- **Spacing:** a 70px gap between the title and the alert.
- **Icon:** sits about 3px above the text baseline.
- **Inconsistent with other error screens:** 404 uses a card, this uses an alert, and admin uses an alert with "Thử lại" outside it.

### dang-tai (loading)
- **Dark, 2560:** the main area is completely blank. The sidebar shows raw IDs "lop-1" and "lop-2", and the footer says "Phiên bản" with no value. Treat this as broken.
- **Light, 2560:** the title shows but no spinner line. 1366 shows the spinner, so the state looks flaky.
- **No skeleton:** a loading lab should show its header and the two-column layout in grey, so the page doesn't jump when content arrives.

### lop-hoc-trong (new student, no class)
- **Heading too small:** "Chưa có lớp nào" is about 14px, too small for onboarding.
- **No guidance** on where to get a code.
- **Extra step:** the button sends the student to another page. Embed the code field directly in the empty state.
- **Same dot texture** as elsewhere.

### Staff screens (ta-lop-hoc, ta-lab, admin) — checked only for breakage
- **ta-lab:** a TA sees a "Không có quyền… (forbidden)" error on their own review queue. The error box runs edge to edge inside the card, overlapping the card's border.
  - Mixed-language tabs and filters ("Review queue", "violation", "unsure", "pass").
  - The lab header differs from the student version (no CPU/RAM; the date and countdown are stacked).
  - The progress bar at 0/0 is a grey line.
- **admin:** the home page shows "Không tìm thấy (not-found)" even though the sidebar lists 2 classes. "Thử lại" is a ghost button outside the alert, while loi-mang puts a primary button inside it.
- **ta-lop-hoc:** renders fine. The "Sắp mở" chip uses a pencil icon, which suggests editing; a calendar or clock icon fits better.

## Top 5 fixes, in order

1. **Make the counts agree.** Choose one definition of "open" versus "closing soon" and use it in the sidebar, stat tiles, class cards, section counts and "N lab". Show "Xem tất cả (N)" whenever a list is cut. Students check these numbers every day, so any contradiction costs trust.
2. **Fix the broken renders.**
   - Use one score component (also fixes the "0 / 10" fallback font).
   - Give code and timestamps a real monospace font with sans for the words.
   - Fix the blank dark loading state with raw IDs, and the empty submissions panel.
   - Fix the staff home and review-queue errors.
   - Remove the dot texture and the gradient border rims.
3. **Make the deadline the hero on the lab page.** Show a large countdown with the exact time next to "Nộp bài", amber when under 24h. On closed labs replace the disabled button with a status line, and on published labs put the score first. Keep the header in the same place across states.
4. **Rebuild the lab page layout for wide screens.** Put the score breakdown and appeals in the main column, make the submissions panel a sticky right rail, and use one grid for submission rows. Remove the 60% empty area at 2560.
5. **Clean up the visual language.**
   - Teal for actions only, amber for under 24h only. Drop the redundant "Đang mở" badges, the duplicate overline headers and the repeated "GMT+7".
   - Vietnamese-first status labels; no raw codes like "(internal)" or "(invite-code-invalid)" shown to students.
   - Inline field errors instead of corner toasts.
   - One error and empty-state pattern placed in the content column, with "Thử lại" always inside it.
