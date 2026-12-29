import type { ComponentProps, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { ChevronDown } from './icons';
import { cn } from './lib/cn';
const fieldButtonVariants = cva(
  [
    'group/field-button relative flex w-full min-w-0 cursor-pointer select-none items-center text-left',
    'bg-mosh-field text-mosh-fg ring-1 ring-inset ring-mosh-field-line',
    'mosh-focus mosh-press transition-[background-color,color,box-shadow,scale] duration-160',
    'hover:bg-mosh-field-hover',
    'data-[state=open]:bg-mosh-invert data-[state=open]:text-mosh-invert-fg data-[state=open]:ring-transparent',
    'aria-expanded:bg-mosh-invert aria-expanded:text-mosh-invert-fg aria-expanded:ring-transparent',
    'disabled:pointer-events-none disabled:opacity-45',
  ],
  {
    variants: {
      size: {
        md: 'h-11 gap-2 rounded-[14px] pl-1.5 pr-2.5',
        lg: 'h-[52px] gap-2.5 rounded-[16px] pl-2 pr-2.5',
      },
      empty: {
        true: 'bg-transparent text-mosh-muted ring-0 outline-dashed outline-1 -outline-offset-1 outline-mosh-line-strong hover:bg-mosh-fg/5 hover:text-mosh-fg',
      },
    },
    defaultVariants: { size: 'lg' },
  },
);
type FieldButtonProps = Omit<ComponentProps<'button'>, 'value'> &
  VariantProps<typeof fieldButtonVariants> & {
    caption: ReactNode;
    value: ReactNode;
    meta?: ReactNode;
    thumb?: ReactNode;
    chevron?: boolean;
  };
function FieldButton({
  caption,
  value,
  meta,
  thumb,
  chevron = true,
  size,
  empty,
  className,
  type,
  ...props
}: FieldButtonProps) {
  return (
    <button
      data-slot="field-button"
      type={type ?? 'button'}
      className={cn(fieldButtonVariants({ size, empty }), className)}
      {...props}
    >
      {thumb ? (
        <span
          data-slot="field-button-thumb"
          aria-hidden
          className={cn(
            'grid shrink-0 place-items-center overflow-hidden [&>img]:size-full [&>img]:object-cover [&_svg]:size-4 [&_svg]:stroke-[2.4]',
            size === 'md' ? 'size-8 rounded-[10px]' : 'size-9 rounded-[11px]',
            empty
              ? 'text-mosh-muted outline-dashed outline-1 -outline-offset-1 outline-mosh-line-strong'
              : 'bg-mosh-ink text-mosh-pink',
          )}
        >
          {thumb}
        </span>
      ) : null}
      <span className={cn('min-w-0 flex-1', !thumb && 'pl-2')}>
        <span className="block truncate text-[9.5px] font-extrabold uppercase leading-none tracking-[0.12em] text-mosh-faint group-data-[state=open]/field-button:text-mosh-invert-fg/55 group-aria-expanded/field-button:text-mosh-invert-fg/55">
          {caption}
        </span>
        <span
          className={cn(
            'mt-1.5 block truncate font-bold leading-none',
            size === 'md' ? 'text-[13px]' : 'text-[13.5px]',
          )}
        >
          {value}
        </span>
      </span>
      {meta ? (
        <span className="shrink-0 text-[11.5px] font-bold tabular-nums text-mosh-faint group-data-[state=open]/field-button:text-mosh-invert-fg/55 group-aria-expanded/field-button:text-mosh-invert-fg/55">
          {meta}
        </span>
      ) : null}
      {chevron ? (
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 opacity-45 transition-[rotate] duration-220 ease-mosh-pop group-data-[state=open]/field-button:rotate-180 group-aria-expanded/field-button:rotate-180"
        />
      ) : null}
    </button>
  );
}
export { FieldButton, fieldButtonVariants };
export type { FieldButtonProps };
