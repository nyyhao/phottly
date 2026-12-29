'use client';
import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { Pause, Play } from './icons';
import { cn } from './lib/cn';
import { IconButton } from './icon-button';
import { observeResize, supportsIntersectionObserver } from './lib/env';
type MarqueeProps = Omit<ComponentProps<'div'>, 'children'> & {
  children: ReactNode;
  direction?: 'left' | 'right' | 'up' | 'down';
  speed?: number;
  duration?: number;
  gap?: number | string;
  pauseOnHover?: boolean;
  pauseWhenHidden?: boolean;
  fade?: boolean | number;
  paused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  pauseButton?: boolean;
  pausePlacement?: 'end' | 'overlay';
  label?: string;
};
const DEFAULT_SPEED = 40;
const FALLBACK_SECONDS = 40;
function Marquee({
  children,
  direction = 'left',
  speed = DEFAULT_SPEED,
  duration,
  gap = 16,
  pauseOnHover = false,
  pauseWhenHidden = true,
  fade = false,
  paused,
  onPausedChange,
  pauseButton = false,
  pausePlacement,
  label,
  className,
  style,
  ...props
}: MarqueeProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const groupRef = useRef<HTMLDivElement | null>(null);
  const [measuredSeconds, setMeasuredSeconds] = useState<number | null>(null);
  const [innerPaused, setInnerPaused] = useState(false);
  const axis = direction === 'up' || direction === 'down' ? 'y' : 'x';
  useEffect(() => {
    const group = groupRef.current;
    if (!group || duration) return;
    return observeResize(group, ([entry]) => {
      const box = entry.borderBoxSize?.[0];
      const length =
        axis === 'x' ? (box?.inlineSize ?? group.offsetWidth) : (box?.blockSize ?? group.offsetHeight);
      if (length > 0) setMeasuredSeconds(Math.max(4, length / Math.max(speed, 1)));
    });
  }, [axis, speed, duration]);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !pauseWhenHidden || !supportsIntersectionObserver()) return;
    const observer = new IntersectionObserver(([entry]) => {
      root.toggleAttribute('data-offscreen', !entry.isIntersecting);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      root.removeAttribute('data-offscreen');
    };
  }, [pauseWhenHidden]);
  const seconds = duration ?? measuredSeconds ?? FALLBACK_SECONDS;
  const fadeLength = fade === true ? 48 : typeof fade === 'number' ? fade : 0;
  const mask = fadeLength
    ? `linear-gradient(${axis === 'x' ? 'to right' : 'to bottom'}, transparent, #000 ${fadeLength}px, #000 calc(100% - ${fadeLength}px), transparent)`
    : undefined;
  const isPaused = paused ?? innerPaused;
  const placement = pausePlacement ?? (axis === 'x' ? 'end' : 'overlay');
  const togglePaused = () => {
    const next = !isPaused;
    if (paused === undefined) setInnerPaused(next);
    onPausedChange?.(next);
  };
  return (
    <div
      ref={rootRef}
      data-slot="marquee"
      data-axis={axis}
      data-reverse={direction === 'right' || direction === 'down' ? '' : undefined}
      data-pause-on-hover={pauseOnHover ? '' : undefined}
      data-paused={isPaused ? '' : undefined}
      data-pause-placement={pauseButton ? placement : undefined}
      role={label ? 'region' : undefined}
      aria-roledescription={label ? 'marquee' : undefined}
      aria-label={label}
      className={cn('mosh-marquee', className)}
      style={
        {
          '--mosh-marquee-duration': `${seconds.toFixed(2)}s`,
          '--mosh-marquee-gap': typeof gap === 'number' ? `${gap}px` : gap,
          ...style,
        } as CSSProperties
      }
      {...props}
    >
      <div
        data-slot="marquee-viewport"
        className="mosh-marquee-viewport"
        style={{ maskImage: mask, WebkitMaskImage: mask }}
      >
        <div data-slot="marquee-track" className="mosh-marquee-track">
          <div ref={groupRef} data-slot="marquee-group" className="mosh-marquee-group">
            {children}
          </div>
          <div data-slot="marquee-group" data-clone="" aria-hidden inert className="mosh-marquee-group">
            {children}
          </div>
        </div>
      </div>
      {pauseButton ? (
        <IconButton
          aria-label="Pause"
          aria-pressed={isPaused}
          variant="overlay"
          size="sm"
          onClick={togglePaused}
          className={cn(
            'mosh-marquee-pause z-10',
            placement === 'overlay' ? 'absolute bottom-3 right-3' : 'mx-2 shrink-0 self-center',
          )}
        >
          {isPaused ? <Play className="fill-current" /> : <Pause className="fill-current" />}
        </IconButton>
      ) : null}
    </div>
  );
}
export { Marquee };
export type { MarqueeProps };
