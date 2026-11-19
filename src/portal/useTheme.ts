import { useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'urbaser-theme';

/**
 * Theme preference, unchanged in behaviour from the original portal: the
 * visitor's choice is remembered in this browser, and a first visit follows
 * `portal.default_theme` (which may itself say "follow the device").
 */
export function useTheme(defaultTheme: 'light' | 'dark' | 'system') {
  const [theme, setTheme] = useState<Theme>(() => read(defaultTheme));

  // The option arrives after the first render, so a visitor who has not chosen
  // yet picks up the configured default once it loads.
  useEffect(() => {
    if (storedTheme()) return;
    setTheme(resolve(defaultTheme));
  }, [defaultTheme]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* private browsing — the choice simply will not persist */
    }
  }, [theme]);

  return [theme, setTheme] as const;
}

function storedTheme(): Theme | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

function read(defaultTheme: 'light' | 'dark' | 'system'): Theme {
  return storedTheme() ?? resolve(defaultTheme);
}

function resolve(defaultTheme: 'light' | 'dark' | 'system'): Theme {
  if (defaultTheme === 'light' || defaultTheme === 'dark') return defaultTheme;
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}
