import { Children, type ComponentProps, type ReactNode } from 'react';
import { Slot, Slottable } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './lib/cn';
import { Spinner } from './spinner';
const buttonVariants = cva(
  [
    'group/button relative inline-flex max-w-full shrink-0 cursor-pointer select-none items-center justify-center whitespace-nowrap rounded-full',
    'font-mosh-body mosh-caps leading-none no-underline',
    'mosh-focus',
    'disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-[1.2em] [&_svg:not([data-slot])]:stroke-[2.6]',
    '[&_[data-icon=trailing]]:transition-[translate] [&_[data-icon=trailing]]:duration-200 [&_[data-icon=trailing]]:ease-mosh-pop hover:[&_[data-icon=trailing]]:translate-x-0.5',
  ],
  {
    variants: {
      variant: {
        primary: [
          'bg-mosh-primary text-mosh-primary-fg hover:bg-mosh-primary-hover hover:text-mosh-primary-hover-fg',
          '[--button-tag-bg:var(--mosh-primary-fg)] [--button-tag-fg:var(--mosh-primary)]',
        ],
        secondary: [
          'bg-mosh-secondary text-mosh-secondary-fg hover:bg-mosh-secondary-hover hover:text-mosh-secondary-hover-fg',
          '[--button-tag-bg:var(--mosh-secondary-fg)] [--button-tag-fg:var(--mosh-secondary)]',
        ],
        outline: [
          'bg-transparent text-mosh-fg shadow-[inset_0_0_0_2px_currentColor] hover:bg-mosh-fg hover:text-mosh-bg hover:shadow-[inset_0_0_0_2px_var(--mosh-fg)]',
          '[--button-tag-bg:var(--mosh-fg)] [--button-tag-fg:var(--mosh-bg)]',
        ],
        soft: [
          'bg-mosh-fg/8 text-mosh-fg hover:bg-mosh-fg/14',
          '[--button-tag-bg:var(--mosh-fg)] [--button-tag-fg:var(--mosh-bg)]',
        ],
        ghost: [
          'bg-transparent text-mosh-fg hover:bg-mosh-fg/8',
          '[--button-tag-bg:var(--mosh-fg)] [--button-tag-fg:var(--mosh-bg)]',
        ],
        danger: [
          'bg-mosh-danger text-mosh-danger-fg hover:brightness-110',
          '[--button-tag-bg:var(--mosh-danger-fg)] [--button-tag-fg:var(--mosh-danger)]',
        ],
        link: [
          'h-auto rounded-md px-0 normal-case tracking-normal font-bold text-mosh-fg underline decoration-mosh-hl decoration-[3px] underline-offset-[5px] hover:decoration-mosh-fg',
          '[--button-tag-bg:var(--mosh-fg)] [--button-tag-fg:var(--mosh-bg)]',
        ],
      },
      size: {
        xs: 'h-7 gap-1.5 px-3 text-[10.5px]',
        sm: 'h-9 gap-1.5 px-4 text-[11.5px]',
        md: 'h-11 gap-2 px-5 text-[12.5px]',
        lg: 'h-14 gap-2.5 px-7 text-[14px] tracking-[0.08em]',
        xl: 'h-16 gap-3 px-9 text-[15px] tracking-[0.08em]',
      },
      motion: {
        lift: 'mosh-lift',
        press: 'mosh-press',
        none: 'transition-[background-color,color,box-shadow,text-decoration-color] duration-160',
      },
      block: {
        true: 'w-full',
      },
    },
    compoundVariants: [{ variant: 'link', className: 'h-auto px-0 text-[1em]' }],
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);
type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    loading?: boolean;
    loadingText?: ReactNode;
    tag?: ReactNode;
  };
function wrapTextRuns(children: ReactNode) {
  const nodes: ReactNode[] = [];
  let run = '';
  const flush = () => {
    if (!run) return;
    nodes.push(
      <span key={`text-${nodes.length}`} className="min-w-0 truncate">
        {run}
      </span>,
    );
    run = '';
  };
  for (const child of Children.toArray(children)) {
    if (typeof child === 'string' || typeof child === 'number') run += child;
    else {
      flush();
      nodes.push(child);
    }
  }
  flush();
  return nodes;
}
function Button({
  className,
  variant,
  size,
  motion,
  block,
  asChild = false,
  loading = false,
  loadingText,
  tag,
  disabled,
  children,
  type,
  onClick,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  const resolvedSize = size ?? 'md';
  const resolvedMotion =
    motion ?? (variant === 'link' ? 'none' : resolvedSize === 'lg' || resolvedSize === 'xl' ? 'lift' : 'press');
  const busy = loading && !asChild;
  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? 'primary'}
      data-loading={busy || undefined}
      type={asChild ? undefined : (type ?? 'button')}
      disabled={asChild ? undefined : disabled}
      aria-busy={busy || undefined}
      onClick={busy ? (event) => event.preventDefault() : onClick}
      className={cn(
        buttonVariants({ variant, size: resolvedSize, motion: resolvedMotion, block }),
        tag != null && 'pr-1.5',
        busy && 'cursor-progress',
        className,
      )}
      {...props}
    >
      {asChild ? (
        <Slottable>{children}</Slottable>
      ) : busy ? (
        loadingText ? (
          <>
            <Spinner size="sm" className="size-[1.25em]" />
            <span>{loadingText}</span>
          </>
        ) : (
          <>
            <span className="invisible inline-flex items-center gap-[inherit]">{children}</span>
            <span className="absolute inset-0 flex items-center justify-center">
              <Spinner size="sm" className="size-[1.35em]" />
            </span>
          </>
        )
      ) : (
        wrapTextRuns(children)
      )}
      {tag != null ? (
        <span
          data-slot="button-tag"
          className="ml-1 inline-flex h-[calc(100%-10px)] shrink-0 items-center rounded-full bg-(color:--button-tag-bg) px-3 text-[0.92em] font-extrabold normal-case tracking-normal tabular-nums text-(color:--button-tag-fg)"
        >
          {tag}
        </span>
      ) : null}
    </Comp>
  );
}
export { Button, buttonVariants };
export type { ButtonProps };
