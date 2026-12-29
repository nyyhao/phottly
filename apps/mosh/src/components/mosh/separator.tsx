import type { ComponentProps, ReactNode } from 'react';
import { cn } from './lib/cn';
import { Doodle } from './doodle';
type SeparatorProps = Omit<ComponentProps<'div'>, 'children'> & {
  orientation?: 'horizontal' | 'vertical';
  variant?: 'line' | 'strong' | 'scribble';
  label?: ReactNode;
  decorative?: boolean;
};
function Separator({
  orientation = 'horizontal',
  variant = 'line',
  label,
  decorative = true,
  className,
  ...props
}: SeparatorProps) {
  const vertical = orientation === 'vertical';
  const a11y = decorative
    ? { role: 'none' as const }
    : { role: 'separator' as const, 'aria-orientation': orientation };
  const lineColor = variant === 'strong' ? 'bg-mosh-line-strong' : 'bg-mosh-line';
  if (label && !vertical) {
    return (
      <div
        data-slot="separator"
        data-variant={variant}
        {...a11y}
        className={cn('flex w-full items-center gap-3', className)}
        {...props}
      >
        <span aria-hidden className={cn('h-px min-w-4 flex-1', lineColor)} />
        <span className="shrink-0 text-[11px] font-extrabold uppercase tracking-[0.14em] text-mosh-faint">
          {label}
        </span>
        <span aria-hidden className={cn('h-px min-w-4 flex-1', lineColor)} />
      </div>
    );
  }
  if (variant === 'scribble' && !vertical) {
    return (
      <div
        data-slot="separator"
        data-variant={variant}
        {...a11y}
        className={cn('h-3 w-full text-mosh-doodle', className)}
        {...props}
      >
        <Doodle kind="scribble" stroke={3} className="size-full" />
      </div>
    );
  }
  return (
    <div
      data-slot="separator"
      data-variant={variant}
      data-orientation={orientation}
      {...a11y}
      className={cn('shrink-0', lineColor, vertical ? 'w-px self-stretch' : 'h-px w-full', className)}
      {...props}
    />
  );
}
export { Separator };
export type { SeparatorProps };
