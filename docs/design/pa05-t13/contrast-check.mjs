import { readFileSync } from 'node:fs';

const appFile = new URL('../../../web/src/theme/tokens.css', import.meta.url);
const designFile = new URL('./tokens.css', import.meta.url);
const css = readFileSync(appFile, 'utf8');
if (css !== readFileSync(designFile, 'utf8')) {
  throw new Error('Token thiết kế và token web khác nhau');
}

function declarations(block) {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]));
}

const roots = [...css.matchAll(/^:root(\.dark)? \{([^}]+)\}/gm)];
const light = Object.assign({}, ...roots.filter(([, dark]) => !dark).map(([, , block]) => declarations(block)));
const dark = Object.assign({}, light, ...roots.filter(([, dark]) => dark).map(([, , block]) => declarations(block)));

function rgb(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Màu không hợp lệ: ' + hex);
  return [1,3,5].map((offset) => parseInt(hex.slice(offset,offset + 2),16) / 255);
}

function luminance(rgbValue) {
  const [r,g,b] = rgbValue.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126*r + 0.7152*g + 0.0722*b;
}

function mix(a, fraction, b) {
  return a.map((channel,index) => channel * fraction + b[index] * (1 - fraction));
}

function hue([r,g,b]) {
  const max = Math.max(r,g,b);
  const range = max - Math.min(r,g,b);
  if (!range) return 0;
  const angle = max === r ? (g-b)/range : max === g ? (b-r)/range+2 : (r-g)/range+4;
  return (angle*60+360)%360;
}

let fail = 0;
for (const [mode, palette] of Object.entries({ light, dark })) {
  function fraction(value) {
    const alias = /^var\(--([\w-]+)\)$/.exec(value);
    const percent = alias ? palette[alias[1]] : value;
    if (!/^\d+(?:\.\d+)?%$/.test(percent)) {
      throw new Error('Tỷ lệ màu không hợp lệ: ' + value);
    }
    return Number.parseFloat(percent) / 100;
  }

  function color(name) {
    const value = palette[name];
    if (!value) throw new Error('Thiếu token ' + name);
    const alias = /^var\(--([\w-]+)\)$/.exec(value);
    if (alias) return color(alias[1]);
    const blend = /^color-mix\(\s*in srgb,\s*var\(--([\w-]+)\)\s+(\d+%|var\(--[\w-]+\)),\s*var\(--([\w-]+)\)\s*\)$/.exec(value);
    return blend ? mix(color(blend[1]),fraction(blend[2]),color(blend[3])) : rgb(value);
  }

  function check(label, fg, bg, minimum = 4.5) {
    const a = luminance(typeof fg === 'string' ? color(fg) : fg);
    const b = luminance(typeof bg === 'string' ? color(bg) : bg);
    const ratio = (Math.max(a,b) + 0.05) / (Math.min(a,b) + 0.05);
    const ok = ratio >= minimum;
    if (!ok) fail++;
    console.log(mode, label, ratio.toFixed(2), ok ? 'đạt' : 'trượt');
  }

  for (const surface of ['background','card','muted','accent','sidebar']) {
    check('chữ phụ / ' + surface,'muted-foreground',surface);
  }
  check('chữ chính / nền','foreground','background');
  check('chữ / card','card-foreground','card');
  check('chữ / popover','popover-foreground','popover');
  check('sidebar','sidebar-foreground','sidebar');
  check('sidebar đang chọn','sidebar-accent-foreground','sidebar-accent');
  check('nút chính','primary-foreground','primary');
  check('gradient nút chính','primary-foreground',mix(color('primary'),.93,color('c-white')));
  check('nút phụ','secondary-foreground','secondary');
  check('nút nguy hiểm','destructive-foreground','destructive');
  check('vòng focus','ring','background',3);
  check('viền ô nhập','input','card',3);
  check('chữ / evidence','foreground','evidence-bg');
  check('vạch evidence','evidence-marker','evidence-bg',3);
  check('chữ / dòng được chọn','foreground','line-selected-bg');
  check('lỗi theo slug','destructive-text','destructive-soft');
  check('chữ nhấn','primary-text','primary-soft');
  const fillWeight = fraction(palette['badge-fill-weight']);
  const borderWeight = fraction(palette['badge-border-weight']);
  for (const token of Object.keys(palette).filter((name) => /^(status|constraint|appeal)-/.test(name) || name === 'deduction')) {
    const fill = mix(color(token),fillWeight,color('card'));
    check(token,token,fill);
    if (mode === 'dark') {
      const edge = mix(color(token),borderWeight,color('card'));
      check('viền ' + token + ' / card',edge,'card',3);
      check('viền ' + token + ' / nền badge',edge,fill,3);
    }
  }
  check('chữ ở chip đếm','status-neutral','neutral-count-bg');
  if (mode === 'dark') {
    check('viền chip đếm / card','neutral-count-border','card',3);
    check('viền chip đếm / nền chip','neutral-count-border','neutral-count-bg',3);
  }
  for (const token of ['constraint-pass','constraint-violation']) {
    check('thẻ đang chọn ' + token,token,mix(color(token),.10,color('card')));
    check('viền thẻ ' + token,token,'card',3);
  }
  const distance = Math.abs(hue(color('status-ac'))-hue(color('primary')));
  if (Math.min(distance,360-distance) < 50) fail++;
  if (mode === 'dark' && ['sidebar','background','card','popover'].some((surface) => luminance(color(surface)) < .006)) fail++;
}

console.log('fail=' + fail);
process.exitCode = fail ? 1 : 0;
