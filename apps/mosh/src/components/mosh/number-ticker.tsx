'use client';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type TransitionEvent,
} from 'react';
import { cn } from './lib/cn';
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
type Direction = 'up' | 'down';
const STRIP = Array.from({ length: 30 }, (_, index) => index % 10);
const wrap = (position: number) => ((position % 10) + 10) % 10;
function place(strip: HTMLElement, position: number, instant: boolean) {
  if (instant) strip.style.transition = 'none';
  strip.style.setProperty('--mosh-ticker-p', String(position));
  if (instant) {
    void strip.offsetHeight;
    strip.style.transition = '';
  }
}
function DigitColumn({ digit, direction, fromZero }: { digit: number; direction: Direction; fromZero: boolean }) {
  const stripRef = useRef<HTMLSpanElement | null>(null);
  const position = useRef<number | null>(null);
  const [initial] = useState(() => (fromZero ? 10 : 10 + digit));
  useIsomorphicLayoutEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    if (position.current === null) {
      const rollIn = fromZero || strip.closest('[data-ticker-ready]') !== null;
      if (rollIn && digit !== 0) {
        place(strip, 10, true);
        position.current = 10 + digit;
        place(strip, position.current, false);
      } else {
        position.current = initial;
      }
      return;
    }
    let current = position.current;
    if (wrap(current) === digit) return;
    let next =
      direction === 'up'
        ? current + ((digit - wrap(current) + 10) % 10)
        : current - ((wrap(current) - digit + 10) % 10);
    if (next < 0 || next > STRIP.length - 1) {
      current = 10 + wrap(current);
      place(strip, current, true);
      next =
        direction === 'up'
          ? current + ((digit - wrap(current) + 10) % 10)
          : current - ((wrap(current) - digit + 10) % 10);
    }
    position.current = next;
    place(strip, next, false);
  }, [digit, direction, fromZero, initial]);
  const onTransitionEnd = (event: TransitionEvent<HTMLSpanElement>) => {
    if (event.propertyName !== 'translate') return;
    const strip = stripRef.current;
    const current = position.current;
    if (!strip || current === null) return;
    const resting = 10 + wrap(current);
    if (resting === current) return;
    position.current = resting;
    place(strip, resting, true);
  };
  return (
    <span className="mosh-ticker-col">
      <span
        ref={stripRef}
        className="mosh-ticker-strip"
        style={{ '--mosh-ticker-p': initial } as CSSProperties}
        onTransitionEnd={onTransitionEnd}
      >
        {STRIP.map((value, index) => (
          <span key={index}>{value}</span>
        ))}
      </span>
    </span>
  );
}
type NumberTickerProps = {
  value: number;
  format?: Intl.NumberFormatOptions;
  locale?: string;
  duration?: number;
  display?: boolean;
  animateOnMount?: boolean;
  prefix?: string;
  suffix?: string;
  lineHeight?: string;
  className?: string;
};
function NumberTicker({
  value,
  format,
  locale = 'en-US',
  duration = 900,
  display = false,
  animateOnMount = false,
  prefix = '',
  suffix = '',
  lineHeight,
  className,
}: NumberTickerProps) {
  const rootRef = useRef<HTMLSpanElement | null>(null);
  const formatter = useMemo(() => new Intl.NumberFormat(locale, format), [locale, format]);
  const formatted = formatter.format(value);
  const [previous, setPrevious] = useState(value);
  const [direction, setDirection] = useState<Direction>('up');
  if (previous !== value) {
    setPrevious(value);
    setDirection(value > previous ? 'up' : 'down');
  }
  const [announced, setAnnounced] = useState(formatted);
  useEffect(() => {
    const id = window.setTimeout(() => setAnnounced(formatted), duration);
    return () => window.clearTimeout(id);
  }, [formatted, duration]);
  useEffect(() => {
    rootRef.current?.setAttribute('data-ticker-ready', '');
  }, []);
  const items = useMemo(() => {
    const chars = [...formatted];
    let digits = 0;
    let others = 0;
    const keyed: Array<{
      key: string;
      digit: number | null;
      char: string;
    }> = [];
    for (let index = chars.length - 1; index >= 0; index -= 1) {
      const char = chars[index];
      if (/[0-9]/.test(char)) keyed.push({ key: `d${digits++}`, digit: Number(char), char });
      else keyed.push({ key: `s${others++}`, digit: null, char });
    }
    return keyed.reverse();
  }, [formatted]);
  return (
    <span
      ref={rootRef}
      data-slot="number-ticker"
      className={cn('relative inline-block whitespace-nowrap tabular-nums', display && 'mosh-display', className)}
      style={
        {
          '--mosh-ticker-lh': lineHeight ?? (display ? '1em' : '1.15em'),
          '--mosh-ticker-duration': `${duration}ms`,
          lineHeight: 'var(--mosh-ticker-lh)',
        } as CSSProperties
      }
    >
      <span aria-hidden className="invisible">
        {prefix}
        {formatted}
        {suffix}
      </span>
      <span aria-hidden className="absolute inset-0 flex items-start">
        {prefix ? <span className="mosh-ticker-char whitespace-pre">{prefix}</span> : null}
        {items.map((item) =>
          item.digit === null ? (
            <span key={item.key} className="mosh-ticker-char whitespace-pre">
              {item.char}
            </span>
          ) : (
            <DigitColumn key={item.key} digit={item.digit} direction={direction} fromZero={animateOnMount} />
          ),
        )}
        {suffix ? <span className="mosh-ticker-char whitespace-pre">{suffix}</span> : null}
      </span>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {prefix}
        {announced}
        {suffix}
      </span>
    </span>
  );
}
export { NumberTicker };
export type { NumberTickerProps };
