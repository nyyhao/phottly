'use client';
import { createContext, useContext, useId, type ComponentProps, type ReactNode } from 'react';
import { Slot, Slottable } from '@radix-ui/react-slot';
import { cn } from './lib/cn';
type NavListContextValue = {
  collapsed: boolean;
};
const NavListContext = createContext<NavListContextValue>({ collapsed: false });
type NavListProps = ComponentProps<'nav'> & {
  collapsed?: boolean;
};
function NavList({ collapsed = false, className, 'aria-label': ariaLabel = 'App', ...props }: NavListProps) {
  return (
    <NavListContext.Provider value={{ collapsed }}>
      <nav
        data-slot="nav-list"
        data-collapsed={collapsed || undefined}
        aria-label={ariaLabel}
        className={cn('flex flex-col', collapsed ? 'items-center gap-3' : 'gap-5', className)}
        {...props}
      />
    </NavListContext.Provider>
  );
}
type NavGroupProps = Omit<ComponentProps<'div'>, 'title'> & {
  title?: ReactNode;
};
function NavGroup({ title, className, children, ...props }: NavGroupProps) {
  const { collapsed } = useContext(NavListContext);
  const titleId = useId();
  return (
    <div
      data-slot="nav-group"
      role="group"
      aria-labelledby={title ? titleId : undefined}
      className={cn('flex w-full flex-col', collapsed && 'items-center', className)}
      {...props}
    >
      {title ? (
        <p
          id={titleId}
          className={cn(collapsed ? 'sr-only' : 'mosh-kicker mb-1.5 px-3.5 text-[9.5px] text-mosh-faint')}
        >
          {title}
        </p>
      ) : null}
      {collapsed && title ? (
        <span aria-hidden className="mb-3 h-px w-6 bg-mosh-line [[data-slot=nav-group]:first-child>&]:hidden" />
      ) : null}
      <ul className={cn('flex w-full flex-col gap-0.5', collapsed && 'items-center gap-1')}>{children}</ul>
    </div>
  );
}
type NavItemProps = Omit<ComponentProps<'button'>, 'children'> & {
  icon?: ReactNode;
  active?: boolean;
  badge?: ReactNode;
  count?: number;
  asChild?: boolean;
  label?: string;
  children: ReactNode;
};
function NavItem({
  icon,
  active = false,
  badge,
  count,
  asChild = false,
  label,
  className,
  children,
  type,
  ...props
}: NavItemProps) {
  const { collapsed } = useContext(NavListContext);
  const Comp = asChild ? Slot : 'button';
  const title = label ?? (typeof children === 'string' ? children : undefined);
  return (
    <li data-slot="nav-item" className={cn('flex', collapsed ? 'justify-center' : 'w-full')}>
      <Comp
        data-active={active || undefined}
        aria-current={active ? 'page' : undefined}
        title={collapsed ? title : undefined}
        type={asChild ? undefined : (type ?? 'button')}
        className={cn(
          'mosh-focus-inset mosh-press group/nav relative flex shrink-0 cursor-pointer items-center text-left font-bold',
          '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-[18px] [&_svg:not([data-slot])]:stroke-[2.2]',
          collapsed
            ? cn('size-11 justify-center rounded-full', asChild && 'text-[0px] leading-none')
            : 'h-10 w-full gap-3 rounded-full pl-3.5 pr-2.5 text-[13.5px] pointer-coarse:h-11',
          active
            ? 'bg-mosh-primary text-mosh-primary-fg'
            : 'text-mosh-muted hover:bg-mosh-fg/7 hover:text-mosh-fg',
          className,
        )}
        {...props}
      >
        {icon}
        {asChild ? (
          <Slottable>{children}</Slottable>
        ) : (
          <span className={cn(collapsed ? 'sr-only' : 'min-w-0 flex-1 truncate')}>{children}</span>
        )}
        {!collapsed && badge ? <span className="ml-auto flex shrink-0 items-center">{badge}</span> : null}
        {!collapsed && count != null ? (
          <span
            className={cn(
              'ml-auto min-w-6 shrink-0 rounded-full px-1.5 py-[3px] text-center text-[10.5px] font-extrabold leading-none tabular-nums',
              active ? 'bg-mosh-primary-fg/15 text-mosh-primary-fg' : 'bg-mosh-fg/10 text-mosh-muted',
            )}
          >
            {count}
          </span>
        ) : null}
        {collapsed && (count || badge) ? (
          <span
            aria-hidden
            className="absolute right-2 top-2 size-2 rounded-full bg-mosh-accent-text ring-2 ring-mosh-bg"
          />
        ) : null}
      </Comp>
    </li>
  );
}
export { NavGroup, NavItem, NavList };
export type { NavGroupProps, NavItemProps, NavListProps };
