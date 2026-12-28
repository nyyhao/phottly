'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { parseTheme, themeKey, type Theme } from '@/lib/theme';

type ThemeState = { theme: Theme; choose: (theme: Theme) => void };
const ThemeContext = createContext<ThemeState | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>('light');

  function apply(next: Theme) {
    document.documentElement.dataset.theme = next;
    setTheme(next);
  }

  useEffect(() => {
    try {
      apply(parseTheme(localStorage.getItem(themeKey)));
    } catch {
      // The switch still works in memory when the browser blocks storage.
    }
    function sync(event: StorageEvent) {
      if (event.key === themeKey || event.key === null) apply(parseTheme(event.newValue));
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function choose(next: Theme) {
    apply(next);
    try {
      localStorage.setItem(themeKey, next);
    } catch {
      // Keep the current selection for this page.
    }
  }

  return (
    <ThemeContext.Provider value={{ theme, choose }}>
      <link rel="icon" href={theme === 'mosh' ? '/mosh.svg' : '/icon.svg'} type="image/svg+xml" />
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('ThemeProvider is required.');
  return value;
}
