export const GROUNDS = ['ink', 'pink', 'paper', 'white'] as const;
export type Ground = (typeof GROUNDS)[number];
export const GROUND_LABEL: Record<Ground, string> = {
  ink: 'Ink',
  pink: 'Pink',
  paper: 'Paper',
  white: 'White',
};
export const brand = {
  ink: '#0a0a0a',
  ink2: '#131313',
  ink3: '#1c1c1c',
  ink4: '#262626',
  pink: '#ff2d9b',
  pinkHi: '#ff5cb0',
  pinkDeep: '#d4127a',
  blush: '#ffd3e8',
  paper: '#fff5fa',
  paper2: '#ffe6f2',
  white: '#ffffff',
  red: '#ff4d5e',
  redDeep: '#e0263f',
  amber: '#ffb020',
} as const;
export const groundBackground: Record<Ground, string> = {
  ink: brand.ink,
  pink: brand.pink,
  paper: brand.paper,
  white: brand.white,
};
export const ease = {
  pop: 'cubic-bezier(0.2, 0.9, 0.3, 1.3)',
  out: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
  in: 'cubic-bezier(0.6, 0, 0.8, 0.3)',
} as const;
export const easeArray = {
  pop: [0.2, 0.9, 0.3, 1.3],
  out: [0.2, 0.9, 0.3, 1],
  in: [0.6, 0, 0.8, 0.3],
} as const;
export const duration = {
  press: 160,
  state: 220,
  enter: 320,
  exit: 160,
} as const;
export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  '2xl': 34,
} as const;
export const zIndex = {
  sticky: 40,
  nav: 50,
  overlay: 80,
  modal: 90,
  popover: 95,
  toast: 100,
  tooltip: 110,
} as const;
export const breakpoint = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
} as const;
