'use client';
import { useId, type ComponentProps, type ReactNode } from 'react';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import * as LabelPrimitive from '@radix-ui/react-label';
import { cn } from './lib/cn';
import { useFieldControl } from './field';
type CheckboxProps = ComponentProps<typeof CheckboxPrimitive.Root> & {
  size?: 'sm' | 'md';
};
function Checkbox({
  size = 'md',
  className,
  id,
  disabled: disabledProp,
  required: requiredProp,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  ...props
}: CheckboxProps) {
  const { disabled, required, controlProps } = useFieldControl({
    id,
    disabled: disabledProp,
    required: requiredProp,
    'aria-describedby': describedBy,
    'aria-invalid': ariaInvalid,
  });
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      data-size={size}
      disabled={disabled}
      required={required}
      {...props}
      {...controlProps}
      className={cn(
        'peer group/checkbox relative inline-grid shrink-0 cursor-pointer place-items-center bg-mosh-field ring-[1.5px] ring-inset ring-mosh-line-strong',
        'transition-[background-color,box-shadow,scale] duration-160 ease-mosh-pop hover:ring-mosh-fg/55 active:scale-90',
        'mosh-focus',
        'data-[state=checked]:bg-mosh-primary data-[state=checked]:ring-mosh-primary data-[state=indeterminate]:bg-mosh-primary data-[state=indeterminate]:ring-mosh-primary',
        'aria-invalid:ring-2 aria-invalid:ring-mosh-danger-text',
        'disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100',
        'after:absolute after:-inset-[11px] after:content-[""]',
        size === 'sm' ? 'size-[18px] rounded-[6px]' : 'size-[22px] rounded-[7px]',
        className,
      )}
    >
      <CheckboxPrimitive.Indicator
        forceMount
        className="pointer-events-none grid size-full place-items-center text-mosh-primary-fg"
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden className="size-[78%] overflow-visible">
          <path
            className="mosh-checkbox-check"
            d="M4.6 12.6C6.6 14 8.1 15.9 9.7 18.5C12.5 12.8 15.5 8.9 19.6 5.4"
            pathLength={1}
            stroke="currentColor"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="mosh-checkbox-dash"
            d="M5.6 12.5C9.4 11.9 14.4 12.2 18.4 11.7"
            pathLength={1}
            stroke="currentColor"
            strokeWidth={3.2}
            strokeLinecap="round"
          />
        </svg>
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
type CheckboxRowProps = Omit<CheckboxProps, 'children'> & {
  label: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
};
function CheckboxRow({ label, description, meta, id, className, disabled, ...props }: CheckboxRowProps) {
  const autoId = useId();
  const checkboxId = id ?? `${autoId}-checkbox`;
  const descriptionId = description ? `${checkboxId}-description` : undefined;
  return (
    <div
      data-slot="checkbox-row"
      data-disabled={disabled || undefined}
      className={cn(
        'relative flex items-start gap-3 rounded-[16px] px-3 py-3 transition-colors hover:bg-mosh-fg/5 data-[disabled]:hover:bg-transparent',
        className,
      )}
    >
      <Checkbox
        id={checkboxId}
        disabled={disabled}
        aria-describedby={descriptionId}
        {...props}
        className="z-[1] mt-px"
      />
      <div className={cn('min-w-0 flex-1', disabled && 'opacity-45')}>
        <div className="flex items-baseline justify-between gap-3">
          <LabelPrimitive.Root
            htmlFor={checkboxId}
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
export { Checkbox, CheckboxRow };
export type { CheckboxProps, CheckboxRowProps };
