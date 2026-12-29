'use client';
import { createContext, useEffect } from 'react';
interface ThemeContextType {
  actualTheme: 'dark';
  isHydrated: boolean;
}
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.add('dark');
  }, []);
  return (
    <ThemeContext.Provider value={{ actualTheme: 'dark', isHydrated: true }}>{children}</ThemeContext.Provider>
  );
}
