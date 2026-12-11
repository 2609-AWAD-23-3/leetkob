const savedTheme = localStorage.getItem('leetkob.theme');
const savedFont = localStorage.getItem('leetkob.font');
const savedTextSize = localStorage.getItem('leetkob.textSize');
const savedTextSpacing = localStorage.getItem('leetkob.textSpacing');
document.documentElement.classList.toggle(
  'dark',
  savedTheme === 'dark' ||
    (savedTheme !== 'light' &&
      matchMedia('(prefers-color-scheme: dark)').matches),
);
document.documentElement.dataset.font =
  savedFont === 'serif' || savedFont === 'mono' ? savedFont : 'sans';
document.documentElement.dataset.textSize =
  savedTextSize === 'large' || savedTextSize === 'largest'
    ? savedTextSize
    : 'normal';
document.documentElement.dataset.textSpacing =
  savedTextSpacing === 'wide' || savedTextSpacing === 'widest'
    ? savedTextSpacing
    : 'normal';
