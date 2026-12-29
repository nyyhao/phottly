'use client';
import { useId, type ComponentProps, type ReactNode } from 'react';
import * as ProgressPrimitive from '@radix-ui/react-progress';
import { cva } from 'class-variance-authority';
import { cn } from './lib/cn';
const trackVariants = cva('relative w-full overflow-hidden rounded-full bg-mosh-track', {
  variants: {
    size: {
      sm: 'h-1.5',
      md: 'h-2.5',
      lg: 'h-4',
    },
  },
  defaultVariants: { size: 'md' },
});
type ProgressProps = Omit<ComponentProps<typeof ProgressPrimitive.Root>, 'value' | 'children'> & {
  value?: number | null;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  label?: ReactNode;
  showValue?: boolean | ((value: number, max: number) => ReactNode);
  striped?: boolean;
};
function Progress({
  value = null,
  max = 100,
  size,
  label,
  showValue = false,
  striped = false,
  className,
  getValueLabel,
  ...props
}: ProgressProps) {
  const labelId = useId();
  const indeterminate = value == null;
  const clamped = indeterminate ? 0 : Math.min(Math.max(value, 0), max);
  const percent = max > 0 ? (clamped / max) * 100 : 0;
  const valueText =
    !indeterminate && showValue
      ? typeof showValue === 'function'
        ? showValue(clamped, max)
        : `${Math.round(percent)}%`
      : null;
  return (
    <div data-slot="progress" className={cn('w-full min-w-0', className)}>
      {label || valueText ? (
        <div className="mb-2 flex items-baseline justify-between gap-3 text-[13px] font-bold leading-tight">
          {label ? (
            <span id={labelId} className="min-w-0 truncate text-mosh-fg">
              {label}
            </span>
          ) : (
            <span />
          )}
          {valueText != null ? <span className="shrink-0 tabular-nums text-mosh-muted">{valueText}</span> : null}
        </div>
      ) : null}
      <ProgressPrimitive.Root
        data-slot="progress-track"
        value={indeterminate ? null : clamped}
        max={max}
        aria-labelledby={label ? labelId : undefined}
        getValueLabel={getValueLabel ?? ((current, total) => `${Math.round((current / total) * 100)}%`)}
        className={trackVariants({ size })}
        {...props}
      >
        <ProgressPrimitive.Indicator
          data-slot="progress-indicator"
          data-striped={striped || undefined}
          data-indeterminate={indeterminate || undefined}
          className={cn(
            'h-full rounded-full bg-mosh-primary',
            !indeterminate &&
              'w-full transition-[translate] duration-500 ease-mosh-out motion-reduce:transition-none',
          )}
          style={indeterminate ? undefined : { translate: `${percent - 100}% 0` }}
        />
      </ProgressPrimitive.Root>
    </div>
  );
}
const RING = {
  sm: { box: 40, stroke: 4.5, text: 'text-[11px]' },
  md: { box: 64, stroke: 6, text: 'text-[17px]' },
  lg: { box: 96, stroke: 8, text: 'text-[26px]' },
  xl: { box: 136, stroke: 10, text: 'text-[38px]' },
} as const;
type ProgressRingProps = Omit<ComponentProps<'div'>, 'children'> & {
  value?: number | null;
  max?: number;
  size?: keyof typeof RING;
  'aria-label': string;
  children?: ReactNode;
};
function ProgressRing({ value = null, max = 100, size = 'md', className, children, ...props }: ProgressRingProps) {
  const ring = RING[size];
  const indeterminate = value == null;
  const clamped = indeterminate ? 0 : Math.min(Math.max(value, 0), max);
  const percent = max > 0 ? (clamped / max) * 100 : 0;
  const radius = (ring.box - ring.stroke) / 2;
  const center = ring.box / 2;
  return (
    <div
      data-slot="progress-ring"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={indeterminate ? undefined : clamped}
      aria-valuetext={indeterminate ? undefined : `${Math.round(percent)}%`}
      className={cn('relative inline-grid shrink-0 place-items-center', className)}
      style={{ width: ring.box, height: ring.box }}
      {...props}
    >
      <svg
        viewBox={`0 0 ${ring.box} ${ring.box}`}
        aria-hidden
        className={cn('absolute inset-0 -rotate-90', indeterminate && 'animate-mosh-spin')}
        fill="none"
      >
        <circle cx={center} cy={center} r={radius} stroke="var(--mosh-track)" strokeWidth={ring.stroke} />
        <circle
          cx={center}
          cy={center}
          r={radius}
          pathLength={100}
          stroke="var(--mosh-primary)"
          strokeWidth={ring.stroke}
          strokeLinecap="round"
          strokeDasharray={indeterminate ? '26 74' : '100 100'}
          strokeDashoffset={indeterminate ? 0 : 100 - percent}
          className="transition-[stroke-dashoffset] duration-700 ease-mosh-out motion-reduce:transition-none"
        />
      </svg>
      {children !== null && !indeterminate ? (
        <span className={cn('mosh-display relative leading-none tabular-nums text-mosh-fg', ring.text)}>
          {children ?? (
            <>
              {Math.round(percent)}
              <span className="text-[0.55em]">%</span>
            </>
          )}
        </span>
      ) : null}
    </div>
  );
}
export { Progress, ProgressRing };
export type { ProgressProps, ProgressRingProps };
