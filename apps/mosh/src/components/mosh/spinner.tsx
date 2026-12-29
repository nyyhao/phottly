import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './lib/cn';
import { LOGO_HEART_PATH } from './lib/logo-paths';
const spinnerVariants = cva('inline-block shrink-0', {
  variants: {
    size: {
      xs: 'size-3',
      sm: 'size-4',
      md: 'size-5',
      lg: 'size-7',
      xl: 'size-10',
    },
  },
  defaultVariants: { size: 'md' },
});
type SpinnerProps = Omit<ComponentProps<'svg'>, 'children'> &
  VariantProps<typeof spinnerVariants> & {
    variant?: 'arc' | 'heart';
    label?: string;
  };
function Spinner({ variant = 'arc', size, label, className, ...props }: SpinnerProps) {
  const a11y = label ? ({ role: 'status', 'aria-label': label } as const) : ({ 'aria-hidden': true } as const);
  if (variant === 'heart') {
    return (
      <svg
        data-slot="spinner"
        viewBox="-10 -2 120 104"
        fill="none"
        className={cn(spinnerVariants({ size }), className)}
        {...a11y}
        {...props}
      >
        <path
          d={LOGO_HEART_PATH}
          pathLength={1}
          stroke="currentColor"
          strokeOpacity={0.22}
          strokeWidth={11}
          strokeLinejoin="round"
        />
        <path
          d={LOGO_HEART_PATH}
          pathLength={1}
          stroke="currentColor"
          strokeWidth={11}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="mosh-heart-run"
        />
      </svg>
    );
  }
  return (
    <svg
      data-slot="spinner"
      viewBox="0 0 24 24"
      fill="none"
      className={cn(spinnerVariants({ size }), 'animate-mosh-spin', className)}
      {...a11y}
      {...props}
    >
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeOpacity={0.22} strokeWidth={3} />
      <path d="M21.25 12A9.25 9.25 0 0 0 12 2.75" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}
export { Spinner, spinnerVariants };
