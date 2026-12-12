import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

export const themes = {
  light: 'Sáng',
  dark: 'Tối',
  paper: 'Giấy',
  navy: 'Đêm xanh',
  contrast: 'Tương phản cao',
} as const;
export type Theme = keyof typeof themes;
/** Theme nền tối: bật lớp `dark` để dùng thang màu tối làm gốc. */
const darkThemes: ReadonlySet<Theme> = new Set(['dark', 'navy']);
export const fonts = { sans: 'Sans', serif: 'Serif', mono: 'Mono' } as const;
export type Font = keyof typeof fonts;
export const fontLabel: Record<Font, string> = {
  mono: 'IBM Plex Mono',
  sans: 'Plus Jakarta Sans',
  serif: 'Source Serif 4',
};
export const textSizes = {
  small: 'Nhỏ',
  normal: 'Vừa',
  large: 'Lớn',
  largest: 'Rất lớn',
} as const;
export const textSpacings = {
  normal: 'Mặc định',
  wide: 'Rộng',
  widest: 'Rất rộng',
} as const;
type TextSize = keyof typeof textSizes;
type TextSpacing = keyof typeof textSpacings;
const media = '(prefers-color-scheme: dark)';
const storage = {
  theme: 'leetkob.theme',
  font: 'leetkob.font',
  textSize: 'leetkob.textSize',
  textSpacing: 'leetkob.textSpacing',
  motion: 'leetkob.motion',
};
const reducedMotion = '(prefers-reduced-motion: reduce)';

function getTheme(): Theme {
  const saved = localStorage.getItem(storage.theme);
  if (saved && Object.hasOwn(themes, saved)) return saved as Theme;
  // Giấy là mặc định (góp ý của Vỹ, vòng 10); máy đặt chế độ tối vẫn mở bằng Tối.
  return matchMedia(media).matches ? 'dark' : 'paper';
}

function getFont(): Font {
  const saved = localStorage.getItem(storage.font);
  return saved === 'serif' || saved === 'mono' ? saved : 'sans';
}

/** Nền động bật mặc định, trừ khi hệ điều hành yêu cầu giảm chuyển động. */
function getMotion(): boolean {
  const saved = localStorage.getItem(storage.motion);
  if (saved === 'on' || saved === 'off') return saved === 'on';
  return !matchMedia(reducedMotion).matches;
}

function readOption<Key extends string>(
  key: string,
  options: Record<Key, string>,
): Key | 'normal' {
  const saved = localStorage.getItem(key);
  return (
    (Object.keys(options) as Key[]).find((option) => option === saved) ??
    'normal'
  );
}

function usePreferences() {
  const [theme, setTheme] = useState(getTheme);
  const [font, setFont] = useState(getFont);
  const [textSize, setTextSize] = useState(() =>
    readOption(storage.textSize, textSizes),
  );
  const [textSpacing, setTextSpacing] = useState(() =>
    readOption(storage.textSpacing, textSpacings),
  );
  const [motion, setMotion] = useState(getMotion);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkThemes.has(theme));
    root.dataset.theme = theme;
    root.dataset.font = font;
    root.dataset.textSize = textSize;
    root.dataset.textSpacing = textSpacing;
    root.dataset.motion = motion ? 'on' : 'off';
  }, [theme, font, textSize, textSpacing, motion]);

  useEffect(() => {
    const query = matchMedia(media);
    function syncSystem() {
      setTheme(getTheme());
      setFont(getFont());
      setTextSize(readOption(storage.textSize, textSizes));
      setTextSpacing(readOption(storage.textSpacing, textSpacings));
      setMotion(getMotion());
    }
    query.addEventListener('change', syncSystem);
    window.addEventListener('storage', syncSystem);
    return () => {
      query.removeEventListener('change', syncSystem);
      window.removeEventListener('storage', syncSystem);
    };
  }, []);

  function changeTheme(next: Theme) {
    localStorage.setItem(storage.theme, next);
    setTheme(next);
  }

  function changeFont(next: Font) {
    localStorage.setItem(storage.font, next);
    setFont(next);
  }

  /** Về mặc định: theme theo hệ thống, Sans, cỡ và khoảng cách chuẩn, nền động theo hệ thống. */
  function reset() {
    for (const key of Object.values(storage)) localStorage.removeItem(key);
    setTheme(getTheme());
    setFont(getFont());
    setTextSize('normal');
    setTextSpacing('normal');
    setMotion(getMotion());
  }

  /** Ctrl K và trang component: đổi nhanh giữa nhóm sáng và nhóm tối. */
  function toggleTheme() {
    changeTheme(darkThemes.has(theme) ? 'paper' : 'dark');
  }

  function cycleFont() {
    changeFont(font === 'sans' ? 'serif' : font === 'serif' ? 'mono' : 'sans');
  }

  function changeMotion(next: boolean) {
    localStorage.setItem(storage.motion, next ? 'on' : 'off');
    setMotion(next);
  }

  function changeTextSize(next: TextSize) {
    localStorage.setItem(storage.textSize, next);
    setTextSize(next);
  }

  function changeTextSpacing(next: TextSpacing) {
    localStorage.setItem(storage.textSpacing, next);
    setTextSpacing(next);
  }

  return {
    theme,
    font,
    textSize,
    textSpacing,
    motion,
    dark: darkThemes.has(theme),
    changeTheme,
    changeFont,
    changeMotion,
    reset,
    toggleTheme,
    cycleFont,
    changeTextSize,
    changeTextSpacing,
  };
}

export type Appearance = ReturnType<typeof usePreferences>;
const AppearanceContext = createContext<Appearance | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const appearance = usePreferences();
  return (
    <AppearanceContext.Provider value={appearance}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  const appearance = useContext(AppearanceContext);
  if (!appearance) throw new Error('Missing AppearanceProvider');
  return appearance;
}
