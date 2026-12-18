# Redesign T13 — reviewer vòng 16 (nền động mảng màu trôi, lần 2, vòng cuối)

Reviewer mới chỉ nhận 12 ảnh và rubric như vòng 15.

Bản được chụp sau vòng 15:

- **Chuyển động:** mảng 85vmax; quãng đi 45–50vw; `alternate` 18–24 giây, cả vòng 36–48 giây.
  - Đo CDP được 120–240 px trong 6 giây.
- **Vị trí:** mảng 3 dời từ mép dưới lên giữa bên trái.
- **Giấy:** 32%, vàng nhạt thay mòng két.
- **Tối:** 40%, mảng hổ phách 65%.
- **Trang lab:** mảng 1 dịu thêm.

Đây là vòng thứ 2, mức tối đa theo brief, nên dừng ở đây. Phần dưới là nguyên văn kết quả.

---

## Background review r16: aurora washes, 12 frames (3 themes × 2 screens × a/b)

I looked only at the 12 PNGs in the list.

| Row | Visible, not distracting | Colour harmony | Readability | Finish |
|---|---|---|---|---|
| paper-lop-hoc | 3 | 4 | 5 | 3 |
| paper-lab | 3 | 4 | 5 | 3 |
| toi-lop-hoc | 4 | 3 | 5 | 3 |
| toi-lab | 4 | 3 | 5 | 4 |
| navy-lop-hoc | 3 | 4 | 4 | 3 |
| navy-lab | 4 | 4 | 5 | 3 |

**Is the movement between a and b visible?**
- Paper: barely. The apricot hotspot on the right edge moves a few pixels. Viewed side by side it looks like a static tint.
- Toi: clearly on lop-hoc, where the teal wash slides down the right side from about y≈200 to y≈350. Faintly on the lab page.
- Navy: clearly on lop-hoc, where a pale patch fades in behind the title area (x≈650–950, y≈80–250) in frame b. Faintly on the lab page.

### Problems by row

**paper-lop-hoc**
- **Whole canvas:** the washes are cream on cream, with low contrast and hue range. They read as "slightly uneven beige", not as a designed background. **Fix:** raise the saturation of one wash, for example a clearer apricot or rose at about 10–14% opacity instead of the current ~5–6%. Keep the lightness change under ~4% L so cards still separate.
- **Bottom-left corner (x 0–30, y 450–768), around the sidebar's outer gap:** a pink smudge shows only in the thin strip between the sidebar and the viewport edge. It looks like a stain, not a wash. **Fix:** move that wash's centre inward, behind the content column, or make it larger so the visible part is a soft gradient and not an edge sliver.
- **Right edge (x 1325–1366, y 250–350):** the orange hotspot sits mostly behind the card and only peeks out in the 40 px gutter. It reads as a light leak. **Fix:** keep wash centres at least 25% inside the viewport and give them a radius of at least 60vw.
- **Header band (y 0–55):** the wash passes straight through the header. The brief says the header is solid, but here it is transparent. **Fix:** give the header the solid surface colour, or a 90%+ opaque surface with a hairline border.

**paper-lab**
- **Strength:** it looks no weaker than lop-hoc. The "a bit weaker on the lab page" goal is not visible. **Fix:** reduce the lab-page wash opacity by about 35–40% relative to home, or drop one of the three washes.
- **Gutters:** the same pink bottom-left smudge and the header see-through as on lop-hoc.

**toi-lop-hoc**
- **Colour mix:** a warm brown/umber wash at the top-left meets a cool teal wash on the right. Where they mix (x 700–1000) the result is a muddy olive-grey. **Fix:** pick one temperature family for toi, for example warm amber plus a desaturated plum, or swap the brown for a deep teal-slate so both washes are cool. Alternatively, keep the teal and lower its chroma.
- **Right edge (x 1300–1366, y 150–450):** the teal is concentrated against the viewport edge. It looks like a monitor glow, not an aurora. **Fix:** same as paper: move the centre inward and increase the radius.
- **Header band:** the brown haze behind the breadcrumb makes the top bar look dirty. **Fix:** make the header solid.
- **Motion:** this is the most noticeable motion of all six rows. It is acceptable, but at this amplitude a 6-second shift is near the upper limit for long reading. **Fix:** cut the travel distance by about 30%. Keep the loop duration as it is.

**toi-lab**
- **Strength:** this is properly weaker than home and the best of the dark rows. The remaining issue is the faint teal at the right edge (x 1320–1366, y 150–300) in frame b, the same gutter-glow pattern as above. **Fix:** move the centre inward.
- **Colour mix:** the same brown-and-teal mix as lop-hoc, but milder.

**navy-lop-hoc**
- **Pale patch behind the title (x 650–950, y 80–250, frame b):** this is the hottest point of the six rows. It appears behind the page title area and pulls the eye away from the content. **Fix:** lower that wash's peak lightness by about 40%, or give it a broader, flatter falloff (for example an ellipse at 80vw instead of a tight radial).
- **Count badge "Đang mở 5":** in frame a the badge pill is visible. In frame b its translucent background blends into the pale wash and the pill vanishes, leaving a bare "5". The background is changing the component. **Fix:** give badges an opaque surface colour, not an rgba overlay.
- **Bottom-left (x 0–20, y 600–768):** a faint mauve tint shows in the gutter beside the sidebar, the same edge-sliver problem as paper.
- **Header:** transparent here too.

**navy-lab**
- **Right gutter (x 1318–1366, y 150–330):** there is a narrow teal-grey glow strip between the submissions card and the viewport edge. The card hides most of the wash, so only a hard-looking sliver remains. **Fix:** move the centre inward, or fade washes to near zero within about 80 px of the viewport edges.
- **Strength:** apart from that strip, the strength is right for a reading page.

**Banding:** none is visible in these PNGs. Large, low-contrast radial gradients on toi and navy are prone to 8-bit banding on real monitors, especially in the 700–1000 px mid-tones. **Fix:** add a 2–3% monochrome noise or dither layer over the washes.

### The 3 most important fixes

1. **Keep the washes away from the viewport edges.** In every theme, the wash centres end up in the 20–40 px gutters at the right edge and bottom-left. They show as slivers, light leaks and smudges, not as an aurora. Put the centres well inside the content column with large radii (at least 60vw), and fade to zero near the edges. Most of the finish problems come from this one cause.
2. **Make the header and small chips solid.** The header lets the wash through, which looks dirty in toi and brown-hazed in paper. The navy count badge also disappears in frame b. Use opaque surface tokens for the header, badges and pills so the background can never change a component.
3. **Rebalance intensity per theme, and actually weaken the lab page.**
   - Paper needs more hue range to be noticeable at all.
   - Toi needs a cleaner, single-temperature palette, which removes the muddy brown-and-teal mix.
   - Navy's title-area hotspot needs its peak lowered.
   - On lab pages, apply a real 35–40% opacity reduction. Paper-lab currently looks the same as home.
