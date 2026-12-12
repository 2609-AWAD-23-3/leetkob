# Redesign T13 — reviewer vòng 12 (vòng cuối của mục 3–5)

Reviewer mới chỉ nhận 35 ảnh và rubric, không nhận code hay review trước.

Ảnh chụp bản sau vòng 11:

- **Chữ số trang lỗi:** dùng màu viền thường, đạt 1,6–1,9:1 ở mọi theme. Logo chỉ thay chữ số 0; mã không có 0 ở giữa hiện logo và dòng “Lỗi …”.
- **Thẻ Ràng buộc:** chip mức trừ trung tính, có viền.
- **Khoản đã gỡ:** chip “đã gỡ” đặt trước số, để số thẳng cột với các khoản khác.
- **Lịch sử điểm:** chỉ có một mục thì không vẽ vạch.
- **Bảng Giao diện:**
  - mục đang chọn có dấu tích;
  - ô xem trước lớn hơn;
  - bảng vừa màn 768 px.
- **Nút về Lớp học trong lỗi lab:** có icon.
- **Tương phản cao:** sidebar đậm hơn.

Script chụp ảnh trước đây cuộn trang khi bấm nút Giao diện (`scrollIntoView({block:'center'})` trong công cụ chụp, không phải lỗi app). Vòng này đã sửa script.

Đây là vòng thứ 4, mức tối đa theo brief, nên dừng ở đây. Các điểm còn dưới 4 được liệt kê trong báo cáo `worker_done`. Phần dưới là nguyên văn kết quả.

---

## Screenshot review, round 12 (35 images, all opened)

Score key: 5 = would ship in a polished commercial product. H = Hierarchy, G = Grouping, A = Alignment and spacing rhythm, C = Colour, T = Typography scale, Co = Consistency, F = Finish, Ch = Character.

| Row | H | G | A | C | T | Co | F | Ch |
|---|---|---|---|---|---|---|---|---|
| lop-hoc | 4 | 4 | 4 | 4 | 4 | 4 | 3.5 | 3.5 |
| lab-dang-mo | 4 | 4 | 4 | 4 | 3.5 | 3.5 | 4 | 3.5 |
| xem-bai-cuon | 3.5 | 3.5 | 4 | 4 | 4 | 4 | 3 | 3 |
| lab-diem-khieu-nai (+full) | 4 | 3.5 | 3.5 | 4 | 3 | 3 | 3.5 | 3.5 |
| loi-404 / loi-mang | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 |
| bang-giao-dien | 3.5 | 4 | 4 | 4 | 3.5 | 3.5 | 3.5 | 3.5 |
| theme-sang | 4 | 4 | – | 4 | – | 4 | 4 | 3.5 |
| theme-toi | 4 | 4 | – | 4 | – | 3.5 | 3.5 | 4 |
| theme-paper | 3.5 | 3.5 | – | 3.5 | – | 4 | 4 | 3 |
| theme-navy | 4 | 4 | – | 3.5 | – | 3.5 | 4 | 4 |
| theme-contrast | 4 | 4 | – | 3.5 | – | 4 | 4 | 3 |

### lop-hoc
- **"Hạn gần nhất" card, left edge:** the brown accent is a thick left border on a rounded card, so it bends along the corner radius into a crescent at the top and bottom (all themes). Use an inset bar with its own small radius, or clip it inside the card.
- **Header:** "Vào lớp" is the strongest element on the page, but joining a class is a rare action. Make it a secondary (outline) button so the deadline card leads.
- **Subtitle "2 lớp" under the title:** it is weak and repeats the "Lớp của bạn" section. Replace it with something useful, such as "5 lab đang mở · 1 sắp hết hạn", or remove it.
- **Width 1366:** "Đã đóng" and "Lớp của bạn" fall completely below the fold, with no hint that they exist. Add a compact summary line or anchor links under the header.
- **Width 2560:** the content is capped at about 1600 px, leaving about 640 px of dead canvas on the right, while the header rule and footer still run full width. Anchoring is a fixed constraint; I only flag that the header rule could stop at the content edge so it looks intentional.
- **"Đã đóng 6" (home) vs "Đã đóng (5)" (sidebar):** the scopes differ (all classes vs one class) but nothing says so. Label the sidebar one "Đã đóng của lớp".

### lab-dang-mo
- **"Bài nộp của tôi", first row:** the two chips "queued · chờ chấm" and "Đang được tính" are close in shape and colour, and "Đang được tính" reads like a second status. Show the "counted" marker as a small text tag or icon, not a chip that looks like a status.
- **Same list, times:** "hôm nay 18:34:08 GMT+7" shows seconds, which is noise in a list. Drop seconds there and keep them in the detail dialog.
- **Deduction notation:** the "Ràng buộc" pills use a hyphen ("-3"), while the "Điểm" card uses a red true minus ("−4"). Use the true minus in both places.
- **"Đề bài" body:** the text is about 17 px with loose leading, much larger than every other card body (14 px). The card reads louder than the page title area. Use 15–16 px and a 1.6 line height.
- **Sidebar, active item:** it has both a left accent bar and a full outline. Pick one; the left bar plus a tint is enough.
- **Width 1366:** the "Điểm" card header sits at the fold with an empty body below it, which looks like a loading gap.

### xem-bai-cuon
- **Code panel, line 26:** "out.push_back({p->word, p->count});" runs past the right border of the code frame (around x=1041 in both light and dark). There is no horizontal scrollbar or fade. Clip with `overflow-x:auto`, add a right-edge fade or a visible scrollbar, or offer soft-wrap.
- **Sticky header:** it covers the code correctly, with no gap. The half-cut line 3 just under it is acceptable, but a 1 px shadow under the header would make the overlap read as intentional.
- **Bottom edge:** line 27 is cut by the frame's rounded corner with no fade.
- **Dialog content:** it is almost all code and gives no verdict summary or score context, even though the chip says "judging". Add a one-line status or result row under the header.
- **Footer:** "Đóng" repeats the × button. In dark the footer also loses its divider (light has one). Either drop the footer or make it useful, for example with "Sao chép mã".

### lab-diem-khieu-nai (+full)
- **Mixed fonts in metadata:** mono dates sit inside proportional sentences ("Khiếu nại tới 18/12/2026 16:34 GMT+7", "Công bố lúc …", "Khiếu nại của bạn · 11/12/2026 22:34"). The mono runs look bigger and darker and sit on a different baseline. Use tabular-nums in the UI font for inline dates and keep mono for hashes and code.
- **Appeal thread headers:** "Khiếu nại của bạn" is bold 12 px, while "Phản hồi của TA Lớp 1" is semibold 14 px. Two speakers in one thread need the same header style.
- **Removed deduction "đã gỡ −3":** the strikethrough on a minus sign reads like "=3". Show "−3 → 0", or the muted "−3" with the "đã gỡ" chip only and no strike.
- **Order inside each deduction:** "Xem trong bài nộp" sits between the code snippet and the appeal, which separates evidence from discussion. Move the link onto the snippet row, right-aligned next to "Dòng 8".
- **Nesting:** the left rule, then the grey reply box inside it, gives three visual levels. Flatten the TA reply to the same indent with a tinted background only.
- **"Tổng điểm" block:** there is no visible arithmetic. A small "10 − 4 = 6" line, or showing removed vs applied deductions next to the big number, would help students trust the score.
- **"Lịch sử điểm":** the teal dot is tiny, and "Điểm 3 → 6" in mixed weights reads like a label error. Use a proper mini timeline row: date · actor · "3 → 6" · reason.
- **Full page:** the right column ends at y≈540, leaving a large empty column next to a 1,000 px left column. Make "Bài nộp của tôi" sticky.
- **Sidebar (1366 crop):** it is scrolled so an orphan "còn 3 ngày" sits right under the search box. Add a top fade or mask on the scroll area.
- **Closed-lab note:** "Lab đã đóng nhận bài." is right-aligned under the disabled button and floats away from the header grid. Align it to the button's left edge, or put it inside a tooltip-like caption box.

### loi-404 / loi-mang
- **Action icons:** on 404 the primary button "Về Lớp học" has a back chevron and the ghost "Quay lại" has no icon. On 503 the ghost "Về Lớp học" has the chevron. The chevron belongs to "Quay lại", and "Về Lớp học" should use a home or classes icon. Keep the icon logic the same on both screens.
- **Digit and face mark:** the face replacing the "0" is a nice, ownable idea. But the circle overlaps the inner edges of the digits, so the digits look clipped rather than composed. Either add a few px gap or make the overlap clearly deliberate (the circle on top, with a page-colour ring).
- **Contrast theme:** the digits are mid-grey #777 and heavy, so they compete with the heading. Lighten them, or outline them as strokes.
- **503 breadcrumb:** "Lớp học › Lab" is a generic placeholder crumb. Show the lab id or "Lab không tải được".
- **Copy:** "Máy chủ đang gặp lỗi (internal)" works, but there is no hint whether retrying is safe or when. Something like "Thử lại sau vài giây" would add value without breaking the one-sentence rule.

### bang-giao-dien
- **Theme swatches:** about 56×24 px and structurally identical. "Sáng" and "Giấy" are nearly indistinguishable, and the "Tương phản cao" swatch has a thick black ring that looks like a focus or selected state. Make them larger mini-previews (sidebar + card + accent) with the same border treatment for all.
- **"Đặt lại":** the reset sits right next to the close ×, so a reset is easy to hit by mistake. Move it to the panel footer as a text link.
- **"Nền động":** the note says it only affects the login page, so it is out of place here and has no visible effect. Move it last under a "Khác" heading, or make it apply in the app.
- **Size and spacing:** "Cỡ chữ" and "Khoảng cách chữ" have no live sample. Add one preview line ("Bài nộp cuối cùng trước hạn được tính.") that updates.
- **Placement:** the popover's top lines up with the sidebar top, but it is triggered from the bottom row with no visual tie. Anchor it to the trigger (bottom-aligned with a small offset). It also touches the sidebar edge with 0 px gap; use 8 px.
- **Row styles across themes:** in light, paper and contrast the unselected rows are outlined; in dark and navy they are filled with no border. Pick one.

### theme-sang
- Page, sidebar and card layering is subtle but correct. Secondary grey is readable. Status chips are calm.
- The 1 px card border and 1 px row dividers are the same weight, so a card edge is not much stronger than an inner divider. Raise the card border slightly or add a faint shadow.

### theme-toi
- Warm near-black with good layering, and the amber and teal are not garish.
- The RE and WA chips (dark red background, pink text) and the "Đã đóng" chip are borderline low contrast.
- The modal footer divider is missing (see xem-bai-cuon).
- The primary teal button with dark text is fine. The teal "Trực tiếp" text is a different green from the "Đã công bố" chip; unify the success green.

### theme-paper
- Too close to "Sáng": only the page tint changes, and cards are cream on cream, which reduces the card-to-page separation.
- Give it its own identity: a warmer ink colour, a slightly stronger card edge, and the serif default for the statement body.

### theme-navy
- Good depth, and the cards separate well.
- The open-lab dots in the sidebar turn cyan, while every other theme uses green for "open". Keep status hues the same across themes and only shift lightness.
- The "Đã công bố" chip text is quite saturated green on navy and slightly loud.

### theme-contrast
- This is effectively "light with outlines": the body is fine, but the page/sidebar grey (#efefef / #dcdcdc) and the grey "Tổng điểm" band do not feel high-contrast.
- Secondary text should be at least #333.
- The outlined chips and black selection ring are good. The 404 digits are too heavy (see above).

### Top 5 fixes, in order
1. **Code dialog overflow:** long lines escape the code frame. Add horizontal scroll with an edge fade, or soft-wrap, and give the sticky header a subtle shadow.
2. **Metadata typography on the marks page:** stop mixing inline mono dates into proportional text, and use the same header style for student and TA messages in appeal threads.
3. **Clarify the deduction display:** replace the struck "−3" with "−3 → 0" or a muted value, add "10 − 4 = 6" next to "Tổng điểm", and keep the "Xem trong bài nộp" link with its code snippet.
4. **Deadline card accent:** replace the border-left-on-radius crescent with a proper inset bar, and demote "Vào lớp" to a secondary button.
5. **Appearance panel:** give theme swatches distinct mini-previews (fixing the contrast swatch that looks selected), move "Đặt lại" away from the ×, add a live text sample, make "Giấy" and "Tương phản cao" clearly different from "Sáng", and use the same status hues in every theme.

---

## Sửa sau vòng 12, không chụp lại để chấm

- **Tên người khiếu nại:** về cỡ chữ thân, cùng kiểu với tên người phản hồi. Vòng 11 đã định sửa nhưng lệnh thay chuỗi không khớp sau Prettier.
- **Icon nút ở trang lỗi:**
  - “Về Lớp học” dùng icon nhà.
  - “Quay lại” dùng chevron.
  - Áp dụng cho 404, lỗi máy chủ và lỗi lab.
