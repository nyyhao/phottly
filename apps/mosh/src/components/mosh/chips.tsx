'use client';
import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group';
import { cva, type VariantProps } from 'class-variance-authority';
import { Check, X } from './icons';
import { cn } from './lib/cn';
import { useFieldControl } from './field';
import { useControllableState } from './lib/hooks';
const chipVariants = cva(
  [
    'group/chip relative inline-flex shrink-0 cursor-pointer select-none items-center gap-(--chip-gap) whitespace-nowrap rounded-full font-bold leading-none',
    'bg-mosh-fg/8 text-mosh-fg ring-1 ring-inset ring-mosh-line',
    'transition-[background-color,color,box-shadow,scale] duration-160 ease-mosh-pop hover:bg-mosh-fg/13 active:scale-[0.96]',
    'mosh-focus',
    'aria-pressed:bg-mosh-invert aria-pressed:text-mosh-invert-fg aria-pressed:ring-transparent',
    'data-[state=on]:bg-mosh-invert data-[state=on]:text-mosh-invert-fg data-[state=on]:ring-transparent',
    'disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100',
    '[&_svg]:shrink-0',
  ],
  {
    variants: {
      size: {
        sm: 'h-8 px-3 text-[12px] [--chip-gap:6px] [--chip-check:14px] [&_svg]:size-3.5',
        md: 'h-10 px-4 text-[13px] [--chip-gap:8px] [--chip-check:16px] after:absolute after:-inset-y-0.5 after:inset-x-0 after:content-[""] [&_svg]:size-4',
      },
    },
    defaultVariants: { size: 'md' },
  },
);
type ChipContentProps = {
  icon?: ReactNode;
  count?: ReactNode;
  children?: ReactNode;
};
function ChipContent({ icon, count, children }: ChipContentProps) {
  return (
    <>
      <span
        aria-hidden
        className="mr-[calc(var(--chip-gap)*-1)] grid w-0 place-items-center overflow-hidden opacity-0 transition-[width,opacity,margin] duration-220 ease-mosh-pop group-aria-pressed/chip:mr-0 group-aria-pressed/chip:w-(--chip-check) group-aria-pressed/chip:opacity-100 group-data-[state=on]/chip:mr-0 group-data-[state=on]/chip:w-(--chip-check) group-data-[state=on]/chip:opacity-100"
      >
        <Check />
      </span>
      {icon != null ? (
        <span className="flex items-center group-aria-pressed/chip:hidden group-data-[state=on]/chip:hidden">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
      {count != null ? (
        <span className="-mr-1 rounded-full bg-mosh-fg/10 px-1.5 py-0.5 text-[0.85em] font-extrabold tabular-nums group-aria-pressed/chip:bg-mosh-invert-fg/12 group-data-[state=on]/chip:bg-mosh-invert-fg/12">
          {count}
        </span>
      ) : null}
    </>
  );
}
type ChipProps = Omit<ComponentProps<'button'>, 'children'> &
  VariantProps<typeof chipVariants> &
  ChipContentProps & {
    pressed?: boolean;
    defaultPressed?: boolean;
    onPressedChange?: (pressed: boolean) => void;
  };
function Chip({
  size,
  icon,
  count,
  children,
  pressed,
  defaultPressed = false,
  onPressedChange,
  onClick,
  className,
  ...props
}: ChipProps) {
  const [on, setOn] = useControllableState({
    value: pressed,
    defaultValue: defaultPressed,
    onChange: onPressedChange,
  });
  return (
    <button
      type="button"
      data-slot="chip"
      aria-pressed={on}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) setOn(!on);
      }}
      className={cn(chipVariants({ size }), className)}
      {...props}
    >
      <ChipContent icon={icon} count={count}>
        {children}
      </ChipContent>
    </button>
  );
}
type ChipGroupProps = ComponentProps<typeof ToggleGroupPrimitive.Root> & {
  scroll?: boolean;
};
function ChipGroup({
  scroll = false,
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  ...props
}: ChipGroupProps) {
  const { groupProps } = useFieldControl({ 'aria-label': ariaLabel, 'aria-labelledby': labelledBy });
  return (
    <ToggleGroupPrimitive.Root
      data-slot="chip-group"
      aria-label={ariaLabel}
      {...groupProps}
      className={cn(
        'flex gap-2',
        scroll
          ? 'mosh-no-scrollbar mosh-fade-x -mx-2 -my-2 overflow-x-auto px-2 py-2 [--mosh-fade:20px]'
          : 'flex-wrap',
        className,
      )}
      {...props}
    />
  );
}
type ChipGroupItemProps = Omit<ComponentProps<typeof ToggleGroupPrimitive.Item>, 'children'> &
  VariantProps<typeof chipVariants> &
  ChipContentProps;
function ChipGroupItem({ size, icon, count, children, className, ...props }: ChipGroupItemProps) {
  return (
    <ToggleGroupPrimitive.Item
      data-slot="chip-group-item"
      className={cn(chipVariants({ size }), className)}
      {...props}
    >
      <ChipContent icon={icon} count={count}>
        {children}
      </ChipContent>
    </ToggleGroupPrimitive.Item>
  );
}
type TagChipProps = ComponentProps<'span'> & {
  icon?: ReactNode;
  onRemove?: () => void;
  removeLabel?: string;
};
function TagChip({ icon, onRemove, removeLabel, children, className, ...props }: TagChipProps) {
  const label = removeLabel ?? (typeof children === 'string' ? `Remove ${children}` : 'Remove');
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      onRemove?.();
    }
  };
  return (
    <span
      data-slot="tag-chip"
      className={cn(
        'inline-flex h-8 max-w-full shrink-0 items-center gap-1.5 rounded-full bg-mosh-fg/8 text-[12.5px] font-bold leading-none text-mosh-fg ring-1 ring-inset ring-mosh-line [&_svg]:size-3.5 [&_svg]:shrink-0',
        onRemove ? 'pl-3 pr-1' : 'px-3',
        className,
      )}
      {...props}
    >
      {icon != null ? <span className="flex items-center text-mosh-muted">{icon}</span> : null}
      <span className="truncate">{children}</span>
      {onRemove ? (
        <button
          type="button"
          aria-label={label}
          onClick={onRemove}
          onKeyDown={onKeyDown}
          className="relative grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-mosh-faint transition-[background-color,color,scale] duration-160 ease-mosh-pop after:absolute after:-inset-2 after:content-[''] hover:bg-mosh-danger hover:text-mosh-danger-fg active:scale-90 mosh-focus"
        >
          <X />
        </button>
      ) : null}
    </span>
  );
}
export { Chip, ChipGroup, ChipGroupItem, TagChip, chipVariants };
export type { ChipGroupItemProps, ChipGroupProps, ChipProps, TagChipProps };
