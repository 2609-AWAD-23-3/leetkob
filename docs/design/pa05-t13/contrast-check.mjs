import { readFileSync } from 'node:fs';

const appFile = new URL('../../../web/src/theme/tokens.css', import.meta.url);
const css = readFileSync(appFile, 'utf8');

function declarations(block) {
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
      name,
      value.trim(),
    ]),
  );
}

// Khối `:root`, `:root.dark` và các theme thêm bằng `[data-theme='…']`.
const roots = [
  ...css.matchAll(/^:root(\.dark)?(?:\[data-theme='([\w-]+)'\])? \{([^}]+)\}/gm),
];
const base = (isDark) =>
  Object.assign(
    {},
    ...roots
      .filter(([, dark, theme]) => !theme && (!dark || isDark))
      .map(([, , , block]) => declarations(block)),
  );
const light = base(false);
const dark = base(true);
const palettes = { light, dark };
const darkModes = new Set(['dark']);
for (const [, isDark, theme, block] of roots) {
  if (!theme) continue;
  palettes[theme] = Object.assign(
    {},
    isDark ? dark : light,
    declarations(block),
  );
  if (isDark) darkModes.add(theme);
}

function rgb(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Màu không hợp lệ: ' + hex);
  return [1, 3, 5].map(
    (offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255,
  );
}

function linearRgb(rgbValue) {
  return rgbValue.map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
}

function luminance(rgbValue) {
  const [r, g, b] = linearRgb(rgbValue);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function lightness(rgbValue) {
  const [r, g, b] = linearRgb(rgbValue);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  // L is the same coordinate in OKLab and OKLCH.
  return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
}

function hue([r, g, b]) {
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  if (!range) return 0;
  const angle =
    max === r
      ? (g - b) / range
      : max === g
        ? (b - r) / range + 2
        : (r - g) / range + 4;
  return (angle * 60 + 360) % 360;
}

let fail = 0;
for (const [mode, palette] of Object.entries(palettes)) {
  function color(name) {
    const value = palette[name];
    if (!value) throw new Error('Thiếu token ' + name);
    const alias = /^var\(--([\w-]+)\)$/.exec(value);
    return alias ? color(alias[1]) : rgb(value);
  }

  function check(label, fg, bg, minimum = 4.5) {
    const a = luminance(color(fg));
    const b = luminance(color(bg));
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const ok = ratio >= minimum;
    if (!ok) fail++;
    console.log(mode, label, ratio.toFixed(2), ok ? 'đạt' : 'trượt');
  }

  function checkLayer(darker, lighter) {
    const delta = lightness(color(lighter)) - lightness(color(darker));
    const ok = delta >= 0.03;
    if (!ok) fail++;
    console.log(
      mode,
      `ΔL ${darker} → ${lighter}`,
      delta.toFixed(4),
      ok ? 'đạt' : 'trượt',
    );
  }

  // Enforce the order as well as the difference. The light sidebar is a
  // slightly darker neutral than the page. The dark sidebar sits above it.
  if (darkModes.has(mode)) {
    checkLayer('background', 'sidebar');
    checkLayer('sidebar', 'card');
    checkLayer('card', 'muted');
    checkLayer('card', 'surface-hover');
    checkLayer('card', 'popover');
  } else {
    checkLayer('sidebar', 'background');
    checkLayer('sidebar', 'card');
    checkLayer('background', 'card');
    checkLayer('muted', 'card');
  }

  for (const surface of [
    'background',
    'card',
    'muted',
    'sidebar',
    'surface-raised',
    'surface-raised-hover',
    'surface-active',
    'sidebar-group',
  ]) {
    check('chữ phụ / ' + surface, 'muted-foreground', surface);
  }
  check('chữ chính / nền', 'foreground', 'background');
  check('chữ / card', 'card-foreground', 'card');
  check('chữ / lớp nổi', 'popover-foreground', 'surface-raised');
  check('sidebar', 'sidebar-foreground', 'sidebar');
  check('sidebar đang chọn', 'sidebar-accent-foreground', 'surface-active');
  check('nút chính', 'primary-foreground', 'primary');
  check('nút chính hover', 'primary-foreground', 'primary-hover');
  check('nút phụ', 'secondary-foreground', 'secondary');
  check('nút phụ hover', 'secondary-foreground', 'secondary-hover');
  check('nút nguy hiểm', 'destructive-foreground', 'destructive');
  check('nút nguy hiểm hover', 'destructive-foreground', 'destructive-hover');
  check('vòng focus / nền trang', 'ring', 'background', 3);
  check('vòng focus / card', 'ring', 'card', 3);
  check('vòng focus / sidebar', 'ring', 'sidebar', 3);
  check('viền ô nhập', 'input', 'card', 3);
  check('viền ô nhập hover', 'border-hover', 'card', 3);
  check('viền card / nền trang', 'border-strong', 'background', 1.6);
  check('viền chân sidebar', 'border-strong', 'sidebar', 1.6);
  check('chữ / evidence', 'foreground', 'evidence-bg');
  check('vạch evidence / nền code', 'evidence-marker', 'card', 3);
  check('chữ / dòng được chọn', 'foreground', 'line-selected-bg');
  check('viền dòng được chọn / nền code', 'selected-border', 'card', 3);
  check('số dòng được chọn / nền evidence', 'primary-text', 'card');
  check('số dòng được chọn / nền cột số dòng', 'primary-text', 'muted');
  check('chữ / hàng bảng được chọn', 'foreground', 'selected-bg');
  check('lỗi theo slug', 'destructive-text', 'destructive-soft');
  check('chữ badge Đang mở', 'primary-text', 'primary-soft');
  check('viền badge Đang mở / card', 'primary-border', 'card', 3);
  for (const surface of ['sidebar', 'surface-hover', 'surface-active']) {
    check(`chấm lab đang mở / ${surface}`, 'phase-open-foreground', surface, 3);
    check(
      `chấm lab sắp hết hạn / ${surface}`,
      'phase-closing-foreground',
      surface,
      3,
    );
  }
  for (const phase of ['open', 'closing', 'closed', 'draft']) {
    check(
      'chữ nhãn pha ' + phase,
      'phase-' + phase + '-foreground',
      'phase-' + phase,
    );
  }
  check('chữ điểm trừ / card', 'deduction', 'card');
  check('chữ điểm trừ / chip', 'deduction', 'danger-soft');
  check('chữ ở chip trung tính', 'status-neutral', 'neutral-count-bg');
  // Bậc 7 là viền trang trí cho nhãn có chữ, còn trạng thái màu dùng bậc 8.
  check('viền chip trung tính / card', 'neutral-count-border', 'card', 1.6);
  for (const tone of ['success', 'danger', 'warning', 'info']) {
    check('chữ badge ' + tone, tone + '-text', tone + '-soft');
    check('viền badge ' + tone + ' / card', tone + '-border', 'card', 3);
  }
  for (const tone of ['success', 'danger', 'warning']) {
    check('nút đặc ' + tone, tone + '-solid-foreground', tone + '-solid');
  }
  for (const tone of ['success', 'danger']) {
    check('chữ quyết định chưa chọn ' + tone, tone + '-text', 'card');
    check('viền quyết định chưa chọn ' + tone, tone + '-outline', 'card', 1.3);
  }
  const distance = Math.abs(hue(color('success-text')) - hue(color('primary')));
  // The approved Stone green and teal are at least 40 degrees apart.
  if (Math.min(distance, 360 - distance) < 40) fail++;
  if (
    darkModes.has(mode) &&
    ['sidebar', 'background', 'card', 'surface-raised'].some(
      (surface) => luminance(color(surface)) < 0.006,
    )
  )
    fail++;
}

console.log('fail=' + fail);
process.exitCode = fail ? 1 : 0;
