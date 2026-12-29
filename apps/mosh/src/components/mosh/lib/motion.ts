'use client';
import { useReducedMotion, type Transition, type Variants } from 'framer-motion';
import { easeArray } from './tokens';
export const springs = {
  snap: { type: 'spring', stiffness: 700, damping: 38, mass: 0.7 },
  pop: { type: 'spring', stiffness: 520, damping: 28 },
  sheet: { type: 'spring', stiffness: 320, damping: 34 },
  bounce: { type: 'spring', stiffness: 380, damping: 14 },
} as const satisfies Record<string, Transition>;
export const tweens = {
  enter: { duration: 0.32, ease: easeArray.out },
  exit: { duration: 0.16, ease: easeArray.in },
  fade: { duration: 0.18, ease: 'easeOut' },
} as const satisfies Record<string, Transition>;
export const popVariants: Variants = {
  hidden: { opacity: 0, scale: 0.9, rotate: -3 },
  visible: { opacity: 1, scale: 1, rotate: 0, transition: springs.pop },
  exit: { opacity: 0, scale: 0.96, transition: tweens.exit },
};
export const riseVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: tweens.enter },
  exit: { opacity: 0, y: 12, transition: tweens.exit },
};
export function staggerVariants(stagger = 0.06, delayChildren = 0): Variants {
  return {
    hidden: {},
    visible: { transition: { staggerChildren: stagger, delayChildren } },
  };
}
export function usePrefersReducedMotion() {
  return useReducedMotion() ?? false;
}
