'use client';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { Minus, Plus } from './icons';
import { cn } from './lib/cn';
import { useFieldControl } from './field';
import { useControllableState } from './lib/hooks';
type NumberStepperProps = {
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  values?: readonly number[];
  format?: (value: number) => ReactNode;
  formatValueText?: (value: number) => string;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  className?: string;
};
const SIZE = {
  sm: { shell: 'h-9', button: 'size-7 [&_svg]:size-3', value: 'min-w-[64px] text-[12.5px]' },
  md: { shell: 'h-11', button: 'size-9 [&_svg]:size-3.5', value: 'min-w-[76px] text-[13.5px]' },
  lg: { shell: 'h-13', button: 'size-11 [&_svg]:size-4', value: 'min-w-[92px] text-[15px]' },
} as const;
const HOLD_DELAY = 380;
const HOLD_EVERY = 70;
function NumberStepper({
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  step = 1,
  values,
  format = (n) => n,
  formatValueText,
  size = 'md',
  disabled: disabledProp,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  className,
}: NumberStepperProps) {
  const { disabled, groupProps } = useFieldControl({
    disabled: disabledProp,
    'aria-label': ariaLabel,
    'aria-labelledby': labelledBy,
  });
  const ladder = useMemo(() => (values?.length ? [...new Set(values)].sort((a, b) => a - b) : null), [values]);
  const lowest = ladder ? ladder[0] : min;
  const highest = ladder ? ladder[ladder.length - 1] : max;
  const [current, setCurrent] = useControllableState({
    value,
    defaultValue: defaultValue ?? lowest,
    onChange: onValueChange,
  });
  const latest = useRef(current);
  const timers = useRef<{
    delay?: number;
    repeat?: number;
  }>({});
  const [direction, setDirection] = useState<'up' | 'down' | null>(null);
  useEffect(() => {
    latest.current = current;
  });
  useEffect(
    () => () => {
      window.clearTimeout(timers.current.delay);
      window.clearInterval(timers.current.repeat);
    },
    [],
  );
  const stopHold = () => {
    window.clearTimeout(timers.current.delay);
    window.clearInterval(timers.current.repeat);
    timers.current = {};
  };
  const snap = (n: number) =>
    ladder
      ? ladder.reduce(
          (best, candidate) => (Math.abs(candidate - n) < Math.abs(best - n) ? candidate : best),
          ladder[0],
        )
      : Math.min(max, Math.max(min, Math.round(n / step) * step));
  const stepped = (from: number, times: number) => {
    if (!ladder) return from + times * step;
    const index = ladder.indexOf(snap(from));
    return ladder[Math.min(ladder.length - 1, Math.max(0, index + times))];
  };
  const commit = (next: number) => {
    const clamped = snap(next);
    if (clamped === latest.current) return false;
    setDirection(clamped > latest.current ? 'up' : 'down');
    latest.current = clamped;
    setCurrent(clamped);
    return true;
  };
  const startHold = (times: number) => (event: PointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0) return;
    commit(stepped(latest.current, times));
    stopHold();
    timers.current.delay = window.setTimeout(() => {
      timers.current.repeat = window.setInterval(() => {
        if (!commit(stepped(latest.current, times))) stopHold();
      }, HOLD_EVERY);
    }, HOLD_DELAY);
  };
  const keyboardStep = (times: number) => (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail === 0) commit(stepped(latest.current, times));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    const map: Record<string, number | undefined> = {
      ArrowUp: stepped(latest.current, 1),
      ArrowRight: stepped(latest.current, 1),
      ArrowDown: stepped(latest.current, -1),
      ArrowLeft: stepped(latest.current, -1),
      PageUp: stepped(latest.current, 5),
      PageDown: stepped(latest.current, -5),
      Home: Number.isFinite(lowest) ? lowest : undefined,
      End: Number.isFinite(highest) ? highest : undefined,
    };
    const next = map[event.key];
    if (next === undefined) return;
    event.preventDefault();
    commit(next);
  };
  const formatted = format(current);
  const valueText =
    formatValueText?.(current) ??
    (typeof formatted === 'string' || typeof formatted === 'number' ? String(formatted) : String(current));
  const sizes = SIZE[size];
  const buttonClass = cn(
    'grid shrink-0 cursor-pointer place-items-center rounded-full text-mosh-fg transition-[background-color,scale,opacity] duration-160 ease-mosh-pop hover:bg-mosh-fg/10 active:scale-90',
    'disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:active:scale-100',
    '[&_svg]:stroke-[2.8]',
    sizes.button,
  );
  return (
    <div
      data-slot="number-stepper"
      data-disabled={disabled || undefined}
      className={cn(
        'inline-flex shrink-0 select-none items-center rounded-full bg-mosh-fg/8 p-1 text-mosh-fg ring-1 ring-inset ring-mosh-line',
        disabled && 'opacity-45',
        sizes.shell,
        className,
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Decrease"
        disabled={disabled || current <= lowest}
        onPointerDown={startHold(-1)}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        onClick={keyboardStep(-1)}
        className={buttonClass}
      >
        <Minus />
      </button>
      <span
        role="spinbutton"
        tabIndex={disabled ? -1 : 0}
        aria-valuenow={current}
        aria-valuemin={Number.isFinite(lowest) ? lowest : undefined}
        aria-valuemax={Number.isFinite(highest) ? highest : undefined}
        aria-valuetext={valueText}
        aria-label={ariaLabel}
        aria-disabled={disabled || undefined}
        {...groupProps}
        onKeyDown={disabled ? undefined : onKeyDown}
        className={cn(
          'mosh-focus relative grid h-full place-items-center overflow-hidden rounded-full px-1 font-bold tabular-nums',
          sizes.value,
        )}
      >
        <span
          key={current}
          data-direction={direction ?? undefined}
          className="mosh-stepper-tick block whitespace-nowrap"
        >
          {formatted}
        </span>
      </span>
      <button
        type="button"
        tabIndex={-1}
        aria-label="Increase"
        disabled={disabled || current >= highest}
        onPointerDown={startHold(1)}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        onClick={keyboardStep(1)}
        className={buttonClass}
      >
        <Plus />
      </button>
    </div>
  );
}
export { NumberStepper };
export type { NumberStepperProps };
