import type { ComponentProps, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './lib/cn';
import { Doodle, type DoodleKind } from './doodle';
const emptyStateVariants = cva('@container flex w-full min-w-0 flex-col items-center text-center', {
  variants: {
    variant: {
      plain: '',
      dashed: 'rounded-mosh-xl border-2 border-dashed border-mosh-line-strong',
    },
    size: {
      sm: 'gap-2 px-5 py-8',
      md: 'gap-3 px-6 py-12 sm:py-16',
    },
  },
  defaultVariants: { variant: 'plain', size: 'md' },
});
type EmptyStateProps = Omit<ComponentProps<'div'>, 'title'> &
  VariantProps<typeof emptyStateVariants> & {
    doodle?: DoodleKind;
    illustration?: ReactNode;
    title: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    draw?: boolean;
  };
function EmptyState({
  doodle = 'heart-barbed',
  illustration,
  title,
  description,
  actions,
  draw = true,
  variant,
  size,
  className,
  children,
  ...props
}: EmptyStateProps) {
  const small = size === 'sm';
  return (
    <div data-slot="empty-state" className={cn(emptyStateVariants({ variant, size }), className)} {...props}>
      <div aria-hidden className={cn('text-mosh-doodle', small ? 'mb-1' : 'mb-3')}>
        {illustration ?? (
          <Doodle
            kind={doodle}
            draw={draw}
            drawDuration={900}
            stroke={small ? 3 : 4}
            className={small ? 'h-12 w-14' : 'h-20 w-24 @md:h-24 @md:w-28'}
          />
        )}
      </div>
      <h3
        className={cn(
          'mosh-display text-balance text-mosh-fg',
          small ? 'text-[22px]' : 'text-[28px] @md:text-[36px]',
        )}
      >
        {title}
      </h3>
      {description ? (
        <p
          className={cn(
            'max-w-[42ch] text-pretty text-mosh-muted',
            small ? 'text-[13.5px] leading-snug' : 'text-[15px] leading-relaxed',
          )}
        >
          {description}
        </p>
      ) : null}
      {children}
      {actions ? (
        <div
          className={cn(
            'flex w-full flex-col items-stretch gap-2 @xs:w-auto @xs:flex-row @xs:flex-wrap @xs:items-center @xs:justify-center',
            small ? 'mt-3' : 'mt-5',
          )}
        >
          {actions}
        </div>
      ) : null}
    </div>
  );
}
export { EmptyState, emptyStateVariants };
export type { EmptyStateProps };
