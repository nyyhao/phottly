import type { ComponentProps } from 'react';
import { cn } from './lib/cn';
function Kbd({ className, ...props }: ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'inline-flex h-5 min-w-5 select-none items-center justify-center gap-0.5 rounded-[6px] bg-mosh-fg/10 px-1.5 font-mosh-body text-[11px] font-bold not-italic leading-none text-mosh-muted shadow-[inset_0_-1.5px_0_var(--mosh-line-strong)] [&_svg]:size-3',
        className,
      )}
      {...props}
    />
  );
}
function KbdGroup({ className, ...props }: ComponentProps<'span'>) {
  return <span data-slot="kbd-group" className={cn('inline-flex items-center gap-1', className)} {...props} />;
}
export { Kbd, KbdGroup };
