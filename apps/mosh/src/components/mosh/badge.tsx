import type { ComponentProps } from 'react';
import { Slot, Slottable } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './lib/cn';
const badgeVariants = cva(
  [
    'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full font-mosh-body font-extrabold uppercase leading-none tracking-[0.08em] tabular-nums',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-[1.15em]',
  ],
  {
    variants: {
      variant: {
        solid: 'bg-mosh-invert text-mosh-invert-fg',
        pink: 'bg-mosh-brand text-mosh-brand-fg',
        soft: 'bg-mosh-fg/10 text-mosh-fg',
        outline: 'text-mosh-muted ring-1 ring-inset ring-mosh-line-strong',
        danger: 'bg-mosh-danger-soft text-mosh-danger-text',
        warn: 'bg-mosh-warn-soft text-mosh-warn-text',
        overlay: 'bg-mosh-ink/60 text-white ring-1 ring-inset ring-white/15 backdrop-blur-md',
      },
      size: {
        sm: 'h-5 px-2 text-[9.5px]',
        md: 'h-6 px-2.5 text-[10.5px]',
        lg: 'h-7 px-3 text-[11.5px]',
      },
    },
    defaultVariants: { variant: 'soft', size: 'md' },
  },
);
type BadgeProps = ComponentProps<'span'> &
  VariantProps<typeof badgeVariants> & {
    dot?: boolean | 'live';
    asChild?: boolean;
  };
function Badge({ className, variant, size, dot, asChild = false, children, ...props }: BadgeProps) {
  const Comp = asChild ? Slot : 'span';
  return (
    <Comp data-slot="badge" className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {dot ? (
        <span
          aria-hidden
          className={cn('size-1.5 shrink-0 rounded-full bg-current', dot === 'live' && 'animate-mosh-pulse')}
        />
      ) : null}
      <Slottable>{children}</Slottable>
    </Comp>
  );
}
export { Badge, badgeVariants };
export type { BadgeProps };
