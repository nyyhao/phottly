'use client';
import { useId, type CSSProperties, type ReactNode } from 'react';
import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group';
import { motion } from 'framer-motion';
import { cn } from './lib/cn';
import { useFieldControl } from './field';
import { useControllableState } from './lib/hooks';
import { springs, usePrefersReducedMotion } from './lib/motion';
type SegmentedOption<T extends string> = {
  value: T;
  label: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  'aria-label'?: string;
};
type SegmentedProps<T extends string> = {
  options: ReadonlyArray<SegmentedOption<T>>;
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  variant?: 'pill' | 'block';
  size?: 'sm' | 'md' | 'lg';
  fit?: 'fill' | 'content';
  disabled?: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  className?: string;
  style?: CSSProperties;
};
const ITEM_SIZE = {
  pill: { sm: 'h-9 text-[10.5px]', md: 'h-11 text-[11.5px]', lg: 'h-12 text-[12.5px]' },
  block: { sm: 'h-11 text-[10.5px]', md: 'h-[52px] text-[11px]', lg: 'h-[60px] text-[12px]' },
} as const;
function Segmented<T extends string>({
  options,
  value,
  defaultValue,
  onValueChange,
  variant = 'pill',
  size = 'md',
  fit = 'fill',
  disabled: disabledProp,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  className,
  style,
}: SegmentedProps<T>) {
  const { disabled, groupProps } = useFieldControl({
    disabled: disabledProp,
    'aria-label': ariaLabel,
    'aria-labelledby': labelledBy,
  });
  const [current, setCurrent] = useControllableState<T | undefined>({
    value,
    defaultValue: defaultValue ?? options[0]?.value,
    onChange: (next) => {
      if (next !== undefined) onValueChange?.(next);
    },
  });
  const indicatorId = useId();
  const reduceMotion = usePrefersReducedMotion();
  const radius = variant === 'pill' ? 'rounded-full' : 'rounded-[14px]';
  return (
    <ToggleGroupPrimitive.Root
      data-slot="segmented"
      data-variant={variant}
      type="single"
      value={current ?? ''}
      onValueChange={(next) => {
        if (next) setCurrent(next as T);
      }}
      disabled={disabled}
      aria-label={ariaLabel}
      {...groupProps}
      className={cn(
        'gap-1 bg-mosh-fg/8 p-1',
        fit === 'fill' ? 'grid w-full' : 'inline-flex w-max max-w-full',
        variant === 'pill' ? 'rounded-full' : 'rounded-[18px]',
        disabled && 'opacity-45',
        className,
      )}
      style={
        fit === 'fill' ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`, ...style } : style
      }
    >
      {options.map((option) => {
        const selected = option.value === current;
        return (
          <ToggleGroupPrimitive.Item
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            aria-label={option['aria-label']}
            className={cn(
              'group/segment relative isolate flex min-w-0 cursor-pointer select-none items-center justify-center gap-1.5 font-extrabold uppercase leading-none tracking-[0.07em]',
              fit === 'fill' ? 'px-2' : 'flex-auto px-4',
              'text-mosh-muted transition-[color,scale] duration-160 ease-mosh-pop hover:text-mosh-fg active:scale-[0.97]',
              'data-[state=on]:text-mosh-invert-fg data-[state=on]:hover:text-mosh-invert-fg',
              'mosh-focus disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100',
              '[&_svg]:size-[1.35em] [&_svg]:shrink-0',
              variant === 'block' && 'flex-col gap-1',
              radius,
              ITEM_SIZE[variant][size],
            )}
          >
            {selected ? (
              <motion.span
                layoutId={indicatorId}
                transition={reduceMotion ? { duration: 0 } : springs.snap}
                className={cn(
                  'absolute inset-0 -z-10 bg-mosh-invert shadow-[0_6px_16px_-8px_rgb(0_0_0/0.55)]',
                  radius,
                )}
              />
            ) : null}
            {option.icon ? <span className="flex items-center">{option.icon}</span> : null}
            {variant === 'block' ? (
              <>
                <span className="max-w-full truncate">{option.label}</span>
                {option.sub != null ? (
                  <span className="max-w-full truncate text-[0.92em] font-bold normal-case tracking-normal tabular-nums opacity-60">
                    {option.sub}
                  </span>
                ) : null}
              </>
            ) : (
              <span className="max-w-full truncate tabular-nums">{option.label}</span>
            )}
          </ToggleGroupPrimitive.Item>
        );
      })}
    </ToggleGroupPrimitive.Root>
  );
}
export { Segmented };
export type { SegmentedOption, SegmentedProps };
