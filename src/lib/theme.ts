export const themes = ['light', 'dark', 'mosh'] as const;
export type Theme = (typeof themes)[number];
export const themeKey = 'phottly.theme';

export function parseTheme(value: string | null): Theme {
  return themes.find((theme) => theme === value) ?? 'light';
}

// Apply the saved palette before the browser paints the loading screen.
// Only fixed theme names can become attributes on the document.
export const themeScript = `try {
  const saved = localStorage.getItem('${themeKey}');
  if (${JSON.stringify(themes)}.includes(saved)) document.documentElement.dataset.theme = saved;
} catch {}`;
