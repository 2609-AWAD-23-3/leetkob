import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

export type Theme = 'light' | 'dark';
const fontCycle = { sans: 'serif', serif: 'mono', mono: 'sans' } as const;
type Font = keyof typeof fontCycle;
export const fontLabel: Record<Font, string> = {
  mono: 'IBM Plex Mono',
  sans: 'Plus Jakarta Sans',
  serif: 'Source Serif 4',
};
export const textSizes = {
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
};

function getTheme(): Theme {
  const saved = localStorage.getItem(storage.theme);
  return saved === 'dark' || (saved !== 'light' && matchMedia(media).matches)
    ? 'dark'
    : 'light';
}

function getFont(): Font {
  const saved = localStorage.getItem(storage.font);
  return saved === 'serif' || saved === 'mono' ? saved : 'sans';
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

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.dataset.font = font;
    root.dataset.textSize = textSize;
    root.dataset.textSpacing = textSpacing;
  }, [theme, font, textSize, textSpacing]);

  useEffect(() => {
    const query = matchMedia(media);
    function syncSystem() {
      setTheme(getTheme());
      setFont(getFont());
      setTextSize(readOption(storage.textSize, textSizes));
      setTextSpacing(readOption(storage.textSpacing, textSpacings));
    }
    query.addEventListener('change', syncSystem);
    window.addEventListener('storage', syncSystem);
    return () => {
      query.removeEventListener('change', syncSystem);
      window.removeEventListener('storage', syncSystem);
    };
  }, []);

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light';
    localStorage.setItem(storage.theme, next);
    setTheme(next);
  }

  function cycleFont() {
    const next = fontCycle[font];
    localStorage.setItem(storage.font, next);
    setFont(next);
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
