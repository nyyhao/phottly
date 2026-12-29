import type { ComponentProps, CSSProperties } from 'react';
import { cn } from './lib/cn';
type RevealElement =
  'div' | 'section' | 'article' | 'header' | 'footer' | 'aside' | 'ul' | 'ol' | 'li' | 'p' | 'span' | 'figure';
type RevealBaseProps = {
  variant?: 'rise' | 'pop' | 'fade' | 'wipe';
  when?: 'scroll' | 'mount';
  delay?: number;
  offset?: number;
  distance?: number;
  as?: RevealElement;
};
type RevealProps = Omit<ComponentProps<'div'>, 'ref'> & RevealBaseProps;
function revealStyle(
  { delay, offset, distance }: Pick<RevealBaseProps, 'delay' | 'offset' | 'distance'>,
  style?: CSSProperties,
) {
  return {
    ...(delay ? { '--mosh-reveal-delay': `${delay}ms` } : null),
    ...(offset ? { '--mosh-reveal-offset': `${offset}px` } : null),
    ...(distance ? { '--mosh-reveal-distance': `${distance}px` } : null),
    ...style,
  } as CSSProperties;
}
function Reveal({
  variant = 'rise',
  when = 'scroll',
  delay,
  offset,
  distance,
  as = 'div',
  className,
  style,
  ...props
}: RevealProps) {
  const Tag = as as 'div';
  return (
    <Tag
      data-slot="reveal"
      data-variant={variant}
      data-when={when}
      className={cn('mosh-reveal', className)}
      style={revealStyle({ delay, offset, distance }, style)}
      {...props}
    />
  );
}
type RevealStaggerProps = RevealProps & {
  stagger?: number;
  step?: number;
};
function RevealStagger({
  variant = 'rise',
  when = 'scroll',
  delay,
  offset,
  distance,
  stagger,
  step,
  as = 'div',
  className,
  style,
  ...props
}: RevealStaggerProps) {
  const Tag = as as 'div';
  return (
    <Tag
      data-slot="reveal-stagger"
      data-variant={variant}
      data-when={when}
      className={cn('mosh-reveal-stagger', className)}
      style={revealStyle({ delay, offset, distance }, {
        ...(stagger ? { '--mosh-reveal-stagger-ms': `${stagger}ms` } : null),
        ...(step ? { '--mosh-reveal-step': `${step}px` } : null),
        ...style,
      } as CSSProperties)}
      {...props}
    />
  );
}
export { Reveal, RevealStagger };
export type { RevealProps, RevealStaggerProps };
