import type { ComponentProps, ReactNode } from 'react';
import { Slot, Slottable } from '@radix-ui/react-slot';
import { cn } from './lib/cn';
type TabBarProps = ComponentProps<'nav'> & {
  position?: 'fixed' | 'static';
};
function TabBar({
  position = 'fixed',
  className,
  children,
  'aria-label': ariaLabel = 'App',
  ...props
}: TabBarProps) {
  return (
    <nav
      data-slot="tab-bar"
      aria-label={ariaLabel}
      className={cn(
        'z-(--mosh-z-nav) border-t border-mosh-line bg-mosh-bg/92 pb-[env(safe-area-inset-bottom)] text-mosh-fg backdrop-blur-xl',
        position === 'fixed' ? 'fixed inset-x-0 bottom-0 lg:hidden' : 'relative w-full',
        className,
      )}
      {...props}
    >
      <ul className="mx-auto grid h-[68px] max-w-lg auto-cols-fr grid-flow-col items-stretch px-1">{children}</ul>
    </nav>
  );
}
type TabBarItemProps = Omit<ComponentProps<'button'>, 'children'> & {
  icon: ReactNode;
  label: ReactNode;
  active?: boolean;
  badge?: number;
  asChild?: boolean;
  children?: ReactNode;
};
function TabBarItem({
  icon,
  label,
  active = false,
  badge,
  asChild = false,
  className,
  children,
  type,
  ...props
}: TabBarItemProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <li data-slot="tab-bar-item" className="flex min-w-0">
      <Comp
        data-active={active || undefined}
        aria-current={active ? 'page' : undefined}
        type={asChild ? undefined : (type ?? 'button')}
        className={cn(
          'mosh-focus-inset group/tabbar relative flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-[18px] outline-none',
          '[&_svg]:pointer-events-none [&_svg]:size-[22px] [&_svg]:shrink-0 [&_svg:not([data-slot])]:stroke-[2.2]',
          active ? 'text-mosh-fg' : 'text-mosh-faint hover:text-mosh-muted',
          className,
        )}
        {...props}
      >
        <span className="relative grid h-8 w-14 place-items-center">
          {active ? (
            <span aria-hidden className="absolute inset-0 animate-mosh-pop-in rounded-full bg-mosh-primary" />
          ) : null}
          <span
            className={cn(
              'relative grid place-items-center transition-[scale] duration-160 ease-mosh-pop group-active/tabbar:scale-90',
              active && 'text-mosh-primary-fg',
            )}
          >
            {icon}
          </span>
          {badge ? (
            <span
              aria-hidden
              className="absolute -top-1 right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-mosh-accent-text px-1 text-[10px] font-extrabold leading-none tabular-nums text-mosh-bg ring-2 ring-mosh-bg"
            >
              {badge > 99 ? '99+' : badge}
            </span>
          ) : null}
        </span>
        {asChild ? <Slottable>{children}</Slottable> : null}
        <span
          className={cn('max-w-full truncate text-[10.5px] leading-none', active ? 'font-extrabold' : 'font-bold')}
        >
          {label}
          {badge ? <span className="sr-only">, {badge} new</span> : null}
        </span>
      </Comp>
    </li>
  );
}
type TabBarActionProps = Omit<ComponentProps<'button'>, 'children'> & {
  icon: ReactNode;
  label: string;
  asChild?: boolean;
  children?: ReactNode;
};
function TabBarAction({ icon, label, asChild = false, className, children, type, ...props }: TabBarActionProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <li data-slot="tab-bar-action" className="flex min-w-0">
      <Comp
        type={asChild ? undefined : (type ?? 'button')}
        className={cn(
          'mosh-focus-inset group/action flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-[18px] outline-none',
          '[&_svg]:pointer-events-none [&_svg]:size-6 [&_svg]:shrink-0 [&_svg:not([data-slot])]:stroke-[2.6]',
          className,
        )}
        {...props}
      >
        <span className="relative h-8 w-14">
          <span className="absolute bottom-0 left-1/2 grid size-14 -translate-x-1/2 place-items-center rounded-full bg-mosh-accent-display text-mosh-ink shadow-mosh-glow ring-4 ring-mosh-bg transition-[scale,rotate] duration-160 ease-mosh-pop group-hover/action:-rotate-6 group-active/action:scale-90">
            {icon}
          </span>
        </span>
        {asChild ? <Slottable>{children}</Slottable> : null}
        <span className="max-w-full truncate text-[10.5px] font-extrabold leading-none text-mosh-fg">{label}</span>
      </Comp>
    </li>
  );
}
export { TabBar, TabBarAction, TabBarItem };
export type { TabBarActionProps, TabBarItemProps, TabBarProps };
