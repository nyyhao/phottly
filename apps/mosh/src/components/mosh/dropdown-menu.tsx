'use client';
import type { ComponentProps, ReactNode } from 'react';
import * as MenuPrimitive from '@radix-ui/react-dropdown-menu';
import { ChevronRight } from './icons';
import { cn } from './lib/cn';
import { Kbd, KbdGroup } from './kbd';
import { slotted } from './lib/slot';
import type { Ground } from './lib/tokens';
function DropdownMenu(props: ComponentProps<typeof MenuPrimitive.Root>) {
  return <MenuPrimitive.Root {...props} />;
}
function DropdownMenuTrigger(props: ComponentProps<typeof MenuPrimitive.Trigger>) {
  return <MenuPrimitive.Trigger {...props} />;
}
function DropdownMenuGroup(props: ComponentProps<typeof MenuPrimitive.Group>) {
  return <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />;
}
function DropdownMenuSub(props: ComponentProps<typeof MenuPrimitive.Sub>) {
  return <MenuPrimitive.Sub {...props} />;
}
function DropdownMenuRadioGroup(props: ComponentProps<typeof MenuPrimitive.RadioGroup>) {
  return <MenuPrimitive.RadioGroup data-slot="dropdown-menu-radio-group" {...props} />;
}
const SURFACE =
  'mosh-float mosh-ground mosh-scroll z-(--mosh-z-popover) min-w-[220px] max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain rounded-[20px] p-1.5 font-mosh-body shadow-mosh-float outline-none';
const ROW =
  'group/row relative flex w-full cursor-default select-none items-center gap-2.5 rounded-[12px] px-3 text-left text-[14px] font-semibold text-mosh-fg outline-none min-h-10 pointer-coarse:min-h-12 data-disabled:pointer-events-none data-disabled:opacity-40 data-highlighted:bg-mosh-accent-soft [&_svg:not([data-slot])]:size-4 [&_svg:not([data-slot])]:shrink-0 [&_svg:not([data-slot])]:stroke-[2.2]';
type DropdownMenuContentProps = ComponentProps<typeof MenuPrimitive.Content> & {
  ground?: Ground;
};
function DropdownMenuContent({
  ground = 'paper',
  sideOffset = 8,
  collisionPadding = 12,
  className,
  ...props
}: DropdownMenuContentProps) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content
        data-slot="dropdown-menu-content"
        data-ground={ground}
        data-lenis-prevent
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          SURFACE,
          'max-h-(--radix-dropdown-menu-content-available-height) origin-(--radix-dropdown-menu-content-transform-origin)',
          className,
        )}
        {...props}
      />
    </MenuPrimitive.Portal>
  );
}
type DropdownMenuItemProps = ComponentProps<typeof MenuPrimitive.Item> & {
  icon?: ReactNode;
  description?: ReactNode;
  shortcut?: string[];
  variant?: 'default' | 'danger';
  inset?: boolean;
};
function DropdownMenuItem({
  icon,
  description,
  shortcut,
  variant = 'default',
  inset,
  asChild,
  className,
  children,
  ...props
}: DropdownMenuItemProps) {
  const slot = slotted(asChild, children, (label) => (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-[12px] font-medium leading-snug text-mosh-muted group-data-[variant=danger]/row:text-mosh-danger-text/80">
            {description}
          </span>
        ) : null}
      </span>
      {shortcut?.length ? <DropdownMenuShortcut keys={shortcut} /> : null}
    </>
  ));
  return (
    <MenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-variant={variant}
      className={cn(
        ROW,
        description ? 'py-2' : null,
        inset && !icon && 'pl-9.5',
        variant === 'danger' && 'text-mosh-danger-text data-highlighted:bg-mosh-danger-soft',
        className,
      )}
      {...props}
      asChild={slot.asChild}
    >
      {slot.children}
    </MenuPrimitive.Item>
  );
}
type DropdownMenuCheckboxItemProps = ComponentProps<typeof MenuPrimitive.CheckboxItem> & {
  icon?: ReactNode;
  description?: ReactNode;
};
function DropdownMenuCheckboxItem({
  icon,
  description,
  asChild,
  className,
  children,
  onSelect,
  ...props
}: DropdownMenuCheckboxItemProps) {
  const slot = slotted(asChild, children, (label) => (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-[12px] font-medium leading-snug text-mosh-muted">{description}</span>
        ) : null}
      </span>
      <span
        aria-hidden
        className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase leading-[1.3] tracking-[0.08em] text-mosh-faint ring-1 ring-inset ring-mosh-line-strong transition-colors duration-160 group-data-[state=checked]/row:bg-mosh-pink group-data-[state=checked]/row:text-mosh-ink group-data-[state=checked]/row:ring-mosh-pink"
      >
        <span className="group-data-[state=checked]/row:hidden">off</span>
        <span className="hidden group-data-[state=checked]/row:inline">on</span>
      </span>
    </>
  ));
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      onSelect={(event) => {
        onSelect?.(event);
        if (!event.defaultPrevented) event.preventDefault();
      }}
      className={cn(ROW, description ? 'py-2' : null, className)}
      {...props}
      asChild={slot.asChild}
    >
      {slot.children}
    </MenuPrimitive.CheckboxItem>
  );
}
type DropdownMenuRadioItemProps = ComponentProps<typeof MenuPrimitive.RadioItem> & {
  icon?: ReactNode;
};
function DropdownMenuRadioItem({ icon, asChild, className, children, ...props }: DropdownMenuRadioItemProps) {
  const slot = slotted(asChild, children, (label) => (
    <>
      <span
        aria-hidden
        className="grid size-[18px] shrink-0 place-items-center rounded-full ring-2 ring-inset ring-mosh-line-strong transition-[box-shadow] duration-160 group-data-[state=checked]/row:ring-mosh-fg"
      >
        <MenuPrimitive.ItemIndicator>
          <span className="block size-2 animate-mosh-pop-in rounded-full bg-mosh-fg" />
        </MenuPrimitive.ItemIndicator>
      </span>
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </>
  ));
  return (
    <MenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      className={cn(ROW, className)}
      {...props}
      asChild={slot.asChild}
    >
      {slot.children}
    </MenuPrimitive.RadioItem>
  );
}
function DropdownMenuLabel({
  className,
  inset,
  ...props
}: ComponentProps<typeof MenuPrimitive.Label> & {
  inset?: boolean;
}) {
  return (
    <MenuPrimitive.Label
      data-slot="dropdown-menu-label"
      className={cn('mosh-kicker px-3 pb-1.5 pt-2.5 text-[10px] text-mosh-faint', inset && 'pl-9.5', className)}
      {...props}
    />
  );
}
function DropdownMenuSeparator({ className, ...props }: ComponentProps<typeof MenuPrimitive.Separator>) {
  return (
    <MenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn('-mx-1.5 my-1.5 h-px bg-mosh-line', className)}
      {...props}
    />
  );
}
type DropdownMenuShortcutProps = ComponentProps<'span'> & {
  keys?: string[];
};
function DropdownMenuShortcut({ keys, className, children, ...props }: DropdownMenuShortcutProps) {
  return (
    <span data-slot="dropdown-menu-shortcut" className={cn('ml-auto shrink-0 pl-3', className)} {...props}>
      {keys?.length ? (
        <KbdGroup>
          {keys.map((key) => (
            <Kbd key={key}>{key}</Kbd>
          ))}
        </KbdGroup>
      ) : (
        <span className="text-[12px] font-bold text-mosh-faint">{children}</span>
      )}
    </span>
  );
}
type DropdownMenuSubTriggerProps = ComponentProps<typeof MenuPrimitive.SubTrigger> & {
  icon?: ReactNode;
  inset?: boolean;
};
function DropdownMenuSubTrigger({
  icon,
  inset,
  asChild,
  className,
  children,
  ...props
}: DropdownMenuSubTriggerProps) {
  const slot = slotted(asChild, children, (label) => (
    <>
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <ChevronRight className="-mr-1 ml-auto text-mosh-faint" />
    </>
  ));
  return (
    <MenuPrimitive.SubTrigger
      data-slot="dropdown-menu-sub-trigger"
      className={cn(ROW, 'data-[state=open]:bg-mosh-accent-soft', inset && !icon && 'pl-9.5', className)}
      {...props}
      asChild={slot.asChild}
    >
      {slot.children}
    </MenuPrimitive.SubTrigger>
  );
}
function DropdownMenuSubContent({
  ground = 'paper',
  className,
  ...props
}: ComponentProps<typeof MenuPrimitive.SubContent> & {
  ground?: Ground;
}) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.SubContent
        data-slot="dropdown-menu-sub-content"
        data-ground={ground}
        data-lenis-prevent
        sideOffset={6}
        collisionPadding={12}
        className={cn(
          SURFACE,
          'max-h-(--radix-dropdown-menu-content-available-height) origin-(--radix-dropdown-menu-content-transform-origin)',
          className,
        )}
        {...props}
      />
    </MenuPrimitive.Portal>
  );
}
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
};
export type { DropdownMenuContentProps, DropdownMenuItemProps };
