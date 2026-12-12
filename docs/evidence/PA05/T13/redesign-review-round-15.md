# Redesign T13 — reviewer vòng 15 (vòng 11 của Vỹ: nền động mảng màu trôi, lần 1)

Reviewer mới chỉ nhận 12 ảnh và rubric “nhìn thấy được nhưng không phân tâm”.

Ảnh gồm trang chủ và trang lab ở Giấy, Tối, Đêm xanh, 1366×768. Mỗi màn có hai khung cách nhau 6 giây.

Bản được chụp có:

- Giấy 20%, Tối 42%, Đêm xanh 40%;
- mảng 70vmax, `alternate` 23–31 giây.

Sau vòng này, đo bằng CDP: mỗi mảng chỉ dời 60–80 px trong 6 giây. Animation có chạy (`running`), nhưng quãng đi quá ngắn so với gradient mềm. Vì vậy reviewer không thấy chuyển động.

Phần dưới là nguyên văn kết quả.

---

## Animated background review, round 15 (1366 px, paper / tối / navy)

The wash works best in the dark themes. The default paper theme barely shows it, and I saw no clear motion between the a and b frames in any theme. I judged everything by eye: PIL isn't installed, so I couldn't run a pixel diff to measure the a/b change.

### Scores (1–5, 5 = ship in a polished commercial product)

| Row | Visible but not distracting | Colour harmony | Readability | Finish |
|---|---|---|---|---|
| paper-lop-hoc | 2 | 4 | 5 | 3 |
| paper-lab | 2 | 4 | 5 | 3 |
| toi-lop-hoc | 4 | 3 | 4 | 3 |
| toi-lab | 3 | 3 | 4 | 3 |
| navy-lop-hoc | 4 | 4 | 5 | 3 |
| navy-lab | 3 | 4 | 5 | 4 |

**Motion between a and b:** I couldn't see any movement in any of the six pairs. At most there's a slight shift in the teal on the right in tối and navy. For a 45–60 s loop, 6 s is 10–13% of the cycle, so a wash should visibly move by about 100–150 px or change brightness. Either the movement is too small, or the animation was paused when the screenshots were taken (for example by reduced-motion settings or a headless browser). This needs checking before the motion itself can be judged.

### Problems by row

**paper-lop-hoc**
- **Whole content area:** the wash reads as an uneven cream tint, not as a designed background. Most people won't notice it. Fix: raise intensity about 1.5–2× and give the two washes more different hues, e.g. peach/apricot against a light sage or mint.
- **Right edge (x≈1050–1366, y≈150–420):** a grey-green patch mixes with the cream and looks muddy, like a dirty smudge. Fix: shift it toward a cleaner, more saturated sage (less grey), or swap it for a pale gold.
- **Bottom edge (y≈745–768):** a pink/peach band shows under the last card, cut off by the bottom of the window. Fix: move that wash's centre higher so its edge doesn't line up with the bottom of the window.

**paper-lab**
- **Whole page:** it is weaker as intended, but it starts from almost nothing, so it effectively disappears. Only the narrow gutter between the two columns (x≈902–926) and the right margin show colour. Fix: keep the lab page at about 70% of the home page's strength, after raising the home page first.
- **Right gutter and margin:** the sage-grey shows as thin vertical strips between cards, which looks like dirt in the gaps. Fix: same hue shift as above.

**toi-lop-hoc**
- **Top-left behind the header and heading (x≈290–650, y≈0–260):** the amber wash is too strong and turns muddy brown. It is the most noticeable thing on the page at first glance and sits right behind "Lớp học". Fix: lower amber intensity about 30% and shift it slightly toward a warmer, less olive honey.
- **Between the washes (around x≈750–950, y≈60–250):** a nearly black area separates amber and teal. It looks blotchy, like a vignette, not one aurora. Fix: make the washes bigger and overlap more, or raise the base tone slightly.
- **Readability:** the "Nộp trước hạn…" subtitle (y≈253) sits directly on the brown/black transition. It is still readable but its contrast changes along the line. Fix: lower amber intensity or keep the strongest wash off the uncarded text band.

**toi-lab**
- **Meta row (TRẠNG THÁI / HẠN NỘP / CPU / BỘ NHỚ, y≈140–200):** this row isn't on a card, so the small grey labels sit right over the amber/brown wash. Contrast is fine, but they look washed out. Fix: lower amber on the lab page more than other colours, or anchor the amber wash further left and up.
- **Strength:** it is not clearly weaker than the home page; the amber looks about the same. Fix: apply the lab reduction to the amber wash specifically.
- **Right gutter and margin:** teal glints show in the gutters between cards. This is acceptable, but it reads as stray colour, not a deliberate background.

**navy-lop-hoc**
- **Bottom centre (x≈600–950, y≈740–768):** a magenta/violet glow peeks out under the last card and gets cut off by the window bottom, like a stage light. It is the only warm-pink element in the navy theme and looks like a stray hotspot. Fix: move it up and to one side, lower its saturation, or shift it toward indigo.
- **Right teal wash:** good: it fits the teal accent and is calm. Its edge is a little sharp around x≈1250, y≈200. Fix: blur it more or widen the falloff.

**navy-lab**
- This is the most balanced row: clearly weaker than the home page and still noticeable at the top-left and right. Fix: the bottom-edge hotspot issue from the home page still shows faintly (bottom right, y≈740+), and the motion question above applies here too.

### The 3 most important fixes

1. **Make paper (the default theme) actually visible.** Raise its intensity about 1.5–2× and give its washes cleaner, more different hues (apricot and clean sage or pale gold, with no grey-green). As it is, the main theme fails the main criterion.
2. **Tone down and clean up the tối amber, and close the dark gap.** Lower amber about 30%, warm the brown toward honey, and enlarge or overlap the washes so there's no black area between amber and teal. Apply the lab reduction mainly to the amber behind the uncarded title and meta row.
3. **Check and fix the motion, and keep wash centres off the window edges.** Verify the animation actually runs when screenshots are taken. Then aim for a shift you can see over 6 s (about 100–150 px or a clear brightness change) while staying slow. Also move the bottom washes (paper pink, navy magenta) up so no glow is cut off by the window bottom or squeezed into card gutters.
