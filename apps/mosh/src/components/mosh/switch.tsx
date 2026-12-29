'use client';
import { useId, type ComponentProps, type ReactNode } from 'react';
import * as LabelPrimitive from '@radix-ui/react-label';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from './lib/cn';
import { useFieldControl } from './field';
type SwitchProps = ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: 'sm' | 'md';
  showStateText?: boolean;
};
function Switch({
  size = 'md',
  showStateText = false,
  className,
  id,
  disabled: disabledProp,
  required: requiredProp,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  ...props
}: SwitchProps) {
  const { disabled, required, controlProps } = useFieldControl({
    id,
    disabled: disabledProp,
    required: requiredProp,
    'aria-describedby': describedBy,
    'aria-invalid': ariaInvalid,
  });
  const md = size === 'md';
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      disabled={disabled}
      required={required}
      {...props}
      {...controlProps}
      className={cn(
        'group/switch peer relative inline-flex shrink-0 cursor-pointer items-center rounded-full p-[3px]',
        'bg-mosh-track transition-[background-color,box-shadow] duration-220 ease-out',
        'data-[state=checked]:bg-mosh-primary',
        'mosh-focus',
        'aria-invalid:ring-2 aria-invalid:ring-mosh-danger-text',
        'disabled:cursor-not-allowed disabled:opacity-45',
        'after:absolute after:-inset-y-[8px] after:-inset-x-[4px] after:content-[""]',
        md ? 'h-[30px] w-[52px]' : 'h-6 w-10',
        className,
      )}
    >
      {showStateText && md ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 flex w-[22px] select-none items-center justify-center text-[8.5px] font-extrabold uppercase leading-none tracking-[0.04em] group-data-[state=checked]/switch:left-[4px] group-data-[state=checked]/switch:text-mosh-primary-fg group-data-[state=unchecked]/switch:right-[4px] group-data-[state=unchecked]/switch:text-mosh-muted"
        >
          <span className="group-data-[state=unchecked]/switch:hidden">on</span>
          <span className="group-data-[state=checked]/switch:hidden">off</span>
        </span>
      ) : null}
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          'pointer-events-none relative z-[1] block rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/0.28),0_0_0_0.5px_rgb(0_0_0/0.08)]',
          'transition-[translate,width,background-color] duration-220 ease-mosh-pop',
          'group-data-[state=checked]/switch:bg-mosh-primary-fg',
          md
            ? 'size-6 group-active/switch:w-[30px] group-data-[state=checked]/switch:translate-x-[22px] group-data-[state=checked]/switch:group-active/switch:translate-x-4'
            : 'size-[18px] group-active/switch:w-[22px] group-data-[state=checked]/switch:translate-x-4 group-data-[state=checked]/switch:group-active/switch:translate-x-3',
        )}
      />
    </SwitchPrimitive.Root>
  );
}
type SwitchRowProps = Omit<SwitchProps, 'children'> & {
  label: ReactNode;
  description?: ReactNode;
};
function SwitchRow({ label, description, id, className, disabled, ...props }: SwitchRowProps) {
  const autoId = useId();
  const switchId = id ?? `${autoId}-switch`;
  const descriptionId = description ? `${switchId}-description` : undefined;
  return (
    <div
      data-slot="switch-row"
      data-disabled={disabled || undefined}
      className={cn(
        'relative flex items-center gap-4 rounded-[16px] px-3 py-3 transition-colors hover:bg-mosh-fg/5 data-[disabled]:hover:bg-transparent',
        className,
      )}
    >
      <div className={cn('min-w-0 flex-1', disabled && 'opacity-45')}>
        <LabelPrimitive.Root
          htmlFor={switchId}
          className={cn(
            'block text-[14px] font-bold leading-tight text-mosh-fg after:absolute after:inset-0 after:rounded-[16px] after:content-[""]',
            disabled ? 'cursor-not-allowed' : 'cursor-pointer',
          )}
        >
          {label}
        </LabelPrimitive.Root>
        {description ? (
          <p id={descriptionId} className="mt-1 text-[13px] leading-snug text-mosh-faint">
            {description}
          </p>
        ) : null}
      </div>
      <Switch id={switchId} disabled={disabled} aria-describedby={descriptionId} {...props} className="z-[1]" />
    </div>
  );
}
export { Switch, SwitchRow };
export type { SwitchProps, SwitchRowProps };
