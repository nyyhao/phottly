import { Fragment, type ComponentProps, type ReactNode } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { Ellipsis } from './icons';
import { cn } from './lib/cn';
export type BreadcrumbEntry = {
  label: ReactNode;
  href?: string;
};
type BreadcrumbsProps = ComponentProps<'nav'> & {
  items?: BreadcrumbEntry[];
};
function Breadcrumbs({
  items,
  className,
  children,
  'aria-label': ariaLabel = 'Breadcrumb',
  ...props
}: BreadcrumbsProps) {
  return (
    <nav data-slot="breadcrumbs" aria-label={ariaLabel} className={cn('min-w-0', className)} {...props}>
      {items ? <BreadcrumbTrail items={items} /> : children}
    </nav>
  );
}
function BreadcrumbList({ className, ...props }: ComponentProps<'ol'>) {
  return (
    <ol
      data-slot="breadcrumb-list"
      className={cn(
        'flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[13.5px] font-semibold leading-tight text-mosh-muted',
        className,
      )}
      {...props}
    />
  );
}
function BreadcrumbItem({ className, ...props }: ComponentProps<'li'>) {
  return (
    <li
      data-slot="breadcrumb-item"
      className={cn('inline-flex min-w-0 items-center gap-1.5', className)}
      {...props}
    />
  );
}
type BreadcrumbLinkProps = ComponentProps<'a'> & {
  asChild?: boolean;
};
function BreadcrumbLink({ asChild = false, className, ...props }: BreadcrumbLinkProps) {
  const Comp = asChild ? Slot : 'a';
  return (
    <Comp
      data-slot="breadcrumb-link"
      className={cn(
        'mosh-focus inline-block max-w-[min(20ch,100%)] truncate rounded-md align-bottom underline-offset-[5px] transition-colors duration-160 hover:text-mosh-fg hover:underline hover:decoration-mosh-hl hover:decoration-2',
        className,
      )}
      {...props}
    />
  );
}
function BreadcrumbPage({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="breadcrumb-page"
      role="link"
      aria-disabled="true"
      aria-current="page"
      className={cn('inline-block max-w-[min(24ch,100%)] truncate align-bottom font-bold text-mosh-fg', className)}
      {...props}
    />
  );
}
function BreadcrumbSeparator({ className, children, ...props }: ComponentProps<'li'>) {
  return (
    <li
      data-slot="breadcrumb-separator"
      role="presentation"
      aria-hidden
      className={cn('select-none font-extrabold text-mosh-accent-text', className)}
      {...props}
    >
      {children ?? <span className="inline-block rotate-[14deg]">/</span>}
    </li>
  );
}
function BreadcrumbEllipsis({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="breadcrumb-ellipsis"
      aria-hidden
      className={cn('inline-flex h-5 w-6 items-center justify-center text-mosh-faint', className)}
      {...props}
    >
      <Ellipsis className="size-4" />
    </span>
  );
}
function BreadcrumbTrail({ items }: { items: BreadcrumbEntry[] }) {
  const foldable = items.length > 3;
  const isFolded = (index: number) => foldable && index > 0 && index < items.length - 2;
  return (
    <BreadcrumbList className="flex-nowrap">
      {items.map((item, index) => {
        const last = index === items.length - 1;
        const folded = isFolded(index);
        return (
          <Fragment key={index}>
            {index > 0 ? <BreadcrumbSeparator className={folded ? 'max-sm:hidden' : undefined} /> : null}
            {index === 1 && foldable ? (
              <>
                <BreadcrumbSeparator className="sm:hidden" />
                <li aria-hidden className="inline-flex items-center sm:hidden">
                  <BreadcrumbEllipsis />
                </li>
              </>
            ) : null}
            <BreadcrumbItem className={cn(folded && 'max-sm:sr-only', last && 'min-w-0 shrink')}>
              {last || !item.href ? (
                <BreadcrumbPage>{item.label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <a href={item.href}>{item.label}</a>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </Fragment>
        );
      })}
    </BreadcrumbList>
  );
}
export {
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  Breadcrumbs,
  BreadcrumbSeparator,
};
