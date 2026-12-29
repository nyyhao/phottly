'use client';
import { useId, type ComponentProps, type ReactNode } from 'react';
import * as LabelPrimitive from '@radix-ui/react-label';
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import { cn } from './lib/cn';
import { useFieldControl } from './field';
type RadioGroupProps = ComponentProps<typeof RadioGroupPrimitive.Root>;
function RadioGroup({
  className,
  disabled: disabledProp,
  required: requiredProp,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  ...props
}: RadioGroupProps) {
  const { disabled, required, groupProps } = useFieldControl({
    disabled: disabledProp,
    required: requiredProp,
    'aria-label': ariaLabel,
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
  });
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      disabled={disabled}
      required={required}
      aria-label={ariaLabel}
      {...groupProps}
      className={cn('grid gap-1', className)}
      {...props}
    />
  );
}
type RadioGroupItemProps = ComponentProps<typeof RadioGroupPrimitive.Item> & {
  size?: 'sm' | 'md';
};
function RadioGroupItem({ size = 'md', className, ...props }: RadioGroupItemProps) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        'peer group/radio relative inline-grid shrink-0 cursor-pointer place-items-center rounded-full bg-mosh-field ring-[1.5px] ring-inset ring-mosh-line-strong',
        'transition-[background-color,box-shadow,scale] duration-160 ease-mosh-pop hover:ring-mosh-fg/55 active:scale-90',
        'mosh-focus',
        'data-[state=checked]:bg-mosh-primary data-[state=checked]:ring-mosh-primary',
        'disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100',
        'after:absolute after:-inset-[11px] after:rounded-full after:content-[""]',
        size === 'sm' ? 'size-[18px]' : 'size-[22px]',
        className,
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator
        forceMount
        className={cn(
          'block rounded-full bg-mosh-primary-fg transition-[scale] duration-220 ease-mosh-pop data-[state=unchecked]:scale-0',
          size === 'sm' ? 'size-[7px]' : 'size-2',
        )}
      />
    </RadioGroupPrimitive.Item>
  );
}
type RadioRowProps = Omit<RadioGroupItemProps, 'children'> & {
  label: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
};
function RadioRow({ label, description, meta, id, className, disabled, ...props }: RadioRowProps) {
  const autoId = useId();
  const itemId = id ?? `${autoId}-radio`;
  const descriptionId = description ? `${itemId}-description` : undefined;
  return (
    <div
      data-slot="radio-row"
      data-disabled={disabled || undefined}
      className={cn(
        'relative flex items-start gap-3 rounded-[16px] px-3 py-3 transition-colors hover:bg-mosh-fg/5 data-[disabled]:hover:bg-transparent',
        className,
      )}
    >
      <RadioGroupItem
        id={itemId}
        disabled={disabled}
        aria-describedby={descriptionId}
        {...props}
        className="z-[1] mt-px"
      />
      <div className={cn('min-w-0 flex-1', disabled && 'opacity-45')}>
        <div className="flex items-baseline justify-between gap-3">
          <LabelPrimitive.Root
            htmlFor={itemId}
            className={cn(
              'text-[14px] font-bold leading-tight text-mosh-fg after:absolute after:inset-0 after:rounded-[16px] after:content-[""]',
              disabled ? 'cursor-not-allowed' : 'cursor-pointer',
            )}
          >
            {label}
          </LabelPrimitive.Root>
          {meta != null ? (
            <span className="shrink-0 text-[12.5px] font-bold tabular-nums text-mosh-faint">{meta}</span>
          ) : null}
        </div>
        {description ? (
          <p id={descriptionId} className="mt-1 text-[13px] leading-snug text-mosh-faint">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );
}
export { RadioGroup, RadioGroupItem, RadioRow };
export type { RadioGroupItemProps, RadioGroupProps, RadioRowProps };
