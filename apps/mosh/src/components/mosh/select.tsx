'use client';
import type { ComponentProps, ReactNode } from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from './icons';
import { cn } from './lib/cn';
import { useFieldControl } from './field';
import { fieldInset, fieldSurfaceVariants, type FieldSize } from './lib/forms-styles';
import type { Ground } from './lib/tokens';
const Select = SelectPrimitive.Root;
const SelectGroup = SelectPrimitive.Group;
function SelectValue({ className, ...props }: ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" className={className} {...props} />;
}
type SelectTriggerProps = ComponentProps<typeof SelectPrimitive.Trigger> & {
  size?: FieldSize;
  leading?: ReactNode;
};
function SelectTrigger({
  size = 'md',
  leading,
  className,
  children,
  id,
  disabled: disabledProp,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  ...props
}: SelectTriggerProps) {
  const { invalid, disabled, controlProps } = useFieldControl({
    id,
    disabled: disabledProp,
    'aria-describedby': describedBy,
    'aria-invalid': ariaInvalid,
  });
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      disabled={disabled}
      {...props}
      {...controlProps}
      className={cn(
        fieldSurfaceVariants({ size }),
        fieldInset[size],
        'group/select cursor-pointer items-center text-left font-semibold outline-none',
        'data-[placeholder]:font-normal data-[placeholder]:text-mosh-faint data-[state=open]:ring-2 data-[state=open]:ring-mosh-focus',
        '[&>span[data-slot=select-value]]:min-w-0 [&>span[data-slot=select-value]]:flex-1 [&>span[data-slot=select-value]]:truncate',
        className,
      )}
    >
      {leading != null ? (
        <span data-slot="select-affix" className="flex shrink-0 items-center text-mosh-faint">
          {leading}
        </span>
      ) : null}
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 text-mosh-faint transition-[rotate] duration-220 ease-mosh-pop group-data-[state=open]/select:rotate-180"
        />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}
type SelectContentProps = ComponentProps<typeof SelectPrimitive.Content> & {
  ground?: Ground;
};
function SelectContent({
  className,
  children,
  position = 'popper',
  sideOffset = 8,
  ground = 'paper',
  ...props
}: SelectContentProps) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        data-ground={ground}
        position={position}
        sideOffset={position === 'popper' ? sideOffset : undefined}
        className={cn(
          'mosh-ground mosh-select-content relative z-(--mosh-z-popover) flex max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) flex-col overflow-hidden rounded-[20px] font-mosh-body shadow-mosh-float ring-1 ring-inset ring-mosh-raised-line',
          'origin-(--radix-select-content-transform-origin)',
          position === 'popper' && 'max-w-[min(420px,calc(100vw-24px))]',
          className,
        )}
        {...props}
      >
        <SelectPrimitive.ScrollUpButton className="flex h-7 shrink-0 cursor-default items-center justify-center text-mosh-faint">
          <ChevronUp className="size-4" />
        </SelectPrimitive.ScrollUpButton>
        <SelectPrimitive.Viewport className="mosh-scroll p-1.5" data-lenis-prevent>
          {children}
        </SelectPrimitive.Viewport>
        <SelectPrimitive.ScrollDownButton className="flex h-7 shrink-0 cursor-default items-center justify-center text-mosh-faint">
          <ChevronDown className="size-4" />
        </SelectPrimitive.ScrollDownButton>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}
type SelectItemProps = ComponentProps<typeof SelectPrimitive.Item> & {
  description?: ReactNode;
  meta?: ReactNode;
  leading?: ReactNode;
};
function SelectItem({ className, children, description, meta, leading, ...props }: SelectItemProps) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        'relative flex min-h-10 w-full cursor-pointer select-none items-center gap-3 rounded-[12px] py-2 pl-3 pr-9 text-[14px] font-semibold text-mosh-fg outline-none pointer-coarse:min-h-12',
        'data-[highlighted]:bg-mosh-blush data-[highlighted]:text-mosh-ink',
        'data-[state=checked]:font-extrabold',
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-45',
        className,
      )}
      {...props}
    >
      {leading != null ? <span className="flex shrink-0 items-center [&_svg]:size-4">{leading}</span> : null}
      <span className="min-w-0 flex-1">
        <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
        {description ? (
          <span className="mt-0.5 block text-[12.5px] font-medium leading-snug opacity-65">{description}</span>
        ) : null}
      </span>
      {meta != null ? (
        <span className="shrink-0 text-[12px] font-bold tabular-nums opacity-60">{meta}</span>
      ) : null}
      <span className="absolute right-3 flex size-4 items-center justify-center text-mosh-accent-text">
        <SelectPrimitive.ItemIndicator>
          <Check className="size-4" />
        </SelectPrimitive.ItemIndicator>
      </span>
    </SelectPrimitive.Item>
  );
}
function SelectLabel({ className, ...props }: ComponentProps<typeof SelectPrimitive.Label>) {
  return (
    <SelectPrimitive.Label
      data-slot="select-label"
      className={cn('mosh-kicker px-3 pb-1.5 pt-2.5 text-[10px] text-mosh-faint', className)}
      {...props}
    />
  );
}
function SelectSeparator({ className, ...props }: ComponentProps<typeof SelectPrimitive.Separator>) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn('mx-2 my-1.5 h-px bg-mosh-line', className)}
      {...props}
    />
  );
}
export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
export type { SelectContentProps, SelectItemProps, SelectTriggerProps };
