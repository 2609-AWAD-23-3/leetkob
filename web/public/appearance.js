const savedTheme = localStorage.getItem('leetkob.theme');
const savedFont = localStorage.getItem('leetkob.font');
const savedTextSize = localStorage.getItem('leetkob.textSize');
const savedTextSpacing = localStorage.getItem('leetkob.textSpacing');
const savedMotion = localStorage.getItem('leetkob.motion');
const theme = ['light', 'dark', 'paper', 'navy', 'contrast'].includes(
  savedTheme,
)
  ? savedTheme
  : matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
document.documentElement.classList.toggle(
  'dark',
  theme === 'dark' || theme === 'navy',
);
document.documentElement.dataset.theme = theme;
document.documentElement.dataset.font =
  savedFont === 'serif' || savedFont === 'mono' ? savedFont : 'sans';
document.documentElement.dataset.textSize =
  savedTextSize === 'small' ||
  savedTextSize === 'large' ||
  savedTextSize === 'largest'
    ? savedTextSize
    : 'normal';
document.documentElement.dataset.textSpacing =
  savedTextSpacing === 'wide' || savedTextSpacing === 'widest'
    ? savedTextSpacing
    : 'normal';
document.documentElement.dataset.motion =
  savedMotion === 'on' || savedMotion === 'off'
    ? savedMotion
    : matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'off'
      : 'on';
