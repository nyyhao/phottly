import type { ComponentProps, CSSProperties } from 'react';
import { cn } from './lib/cn';
type CheckerProps = Omit<ComponentProps<'div'>, 'children'> & {
  colors?: 'brand' | 'ground' | readonly [string, string];
  size?: number;
  shape?: 'band' | 'block';
  rows?: number;
  tilt?: number;
  animate?: boolean;
  speed?: number;
  reverse?: boolean;
};
function resolveColors(colors: CheckerProps['colors']): [string, string] {
  if (colors === 'ground') return ['var(--mosh-fg)', 'var(--mosh-bg)'];
  if (Array.isArray(colors)) return [colors[0], colors[1]];
  return ['var(--mosh-ink)', 'var(--mosh-pink)'];
}
function Checker({
  colors = 'brand',
  size = 16,
  shape = 'band',
  rows = 2,
  tilt = 0,
  animate = false,
  speed = 1.6,
  reverse = false,
  className,
  style,
  ...props
}: CheckerProps) {
  const [a, b] = resolveColors(colors);
  const tiltStyle = tilt
    ? ({ rotate: `${tilt}deg`, width: '130%', marginInlineStart: '-15%' } satisfies CSSProperties)
    : null;
  return (
    <div
      aria-hidden
      data-slot="checker"
      data-shape={shape}
      data-animate={animate ? '' : undefined}
      data-reverse={reverse ? '' : undefined}
      className={cn('mosh-checker-band', shape === 'block' && 'size-full', className)}
      style={
        {
          '--mosh-checker-a': a,
          '--mosh-checker-b': b,
          '--mosh-checker-tile': `${size * 2}px`,
          '--mosh-checker-duration': `${speed}s`,
          ...(shape === 'band' ? { height: size * rows } : null),
          ...tiltStyle,
          ...style,
        } as CSSProperties
      }
      {...props}
    />
  );
}
export { Checker };
export type { CheckerProps };
