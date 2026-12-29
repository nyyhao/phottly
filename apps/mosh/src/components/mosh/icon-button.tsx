import type { ComponentProps } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './lib/cn';
import { Spinner } from './spinner';
const iconButtonVariants = cva(
  [
    'relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center rounded-full',
    'mosh-focus mosh-press',
    'disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([data-slot])]:stroke-[2.4]',
    'aria-pressed:bg-mosh-invert aria-pressed:text-mosh-invert-fg aria-expanded:bg-mosh-invert aria-expanded:text-mosh-invert-fg data-[state=open]:bg-mosh-invert data-[state=open]:text-mosh-invert-fg',
  ],
  {
    variants: {
      variant: {
        soft: 'bg-mosh-fg/8 text-mosh-fg ring-1 ring-inset ring-mosh-line hover:bg-mosh-fg/14',
        ghost: 'bg-transparent text-mosh-muted hover:bg-mosh-fg/8 hover:text-mosh-fg',
        primary:
          'bg-mosh-primary text-mosh-primary-fg hover:bg-mosh-primary-hover hover:text-mosh-primary-hover-fg',
        secondary:
          'bg-mosh-secondary text-mosh-secondary-fg hover:bg-mosh-secondary-hover hover:text-mosh-secondary-hover-fg',
        outline:
          'bg-transparent text-mosh-fg shadow-[inset_0_0_0_2px_currentColor] hover:bg-mosh-fg hover:text-mosh-bg',
        overlay: 'bg-mosh-ink/70 text-white backdrop-blur-md hover:bg-mosh-ink/85',
        danger: 'bg-transparent text-mosh-muted hover:bg-mosh-danger hover:text-mosh-danger-fg',
      },
      size: {
        xs: 'size-7 [&_svg:not([class*=size-])]:size-3.5',
        sm: 'size-9 [&_svg:not([class*=size-])]:size-4',
        md: 'size-11 [&_svg:not([class*=size-])]:size-[18px]',
        lg: 'size-14 [&_svg:not([class*=size-])]:size-[22px]',
      },
    },
    defaultVariants: { variant: 'soft', size: 'md' },
  },
);
type IconButtonProps = Omit<ComponentProps<'button'>, 'aria-label'> &
  VariantProps<typeof iconButtonVariants> & {
    'aria-label': string;
    asChild?: boolean;
    loading?: boolean;
  };
function IconButton({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  children,
  type,
  ...props
}: IconButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      data-slot="icon-button"
      type={asChild ? undefined : (type ?? 'button')}
      aria-busy={loading || undefined}
      className={cn(iconButtonVariants({ variant, size }), loading && 'pointer-events-none', className)}
      {...props}
    >
      {loading && !asChild ? <Spinner size="sm" /> : children}
    </Comp>
  );
}
export { IconButton, iconButtonVariants };
export type { IconButtonProps };
