import type { ComponentProps, ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from './icons';
import { cn } from './lib/cn';
import { Doodle } from './doodle';
type TableProps = ComponentProps<'table'> & {
  variant?: 'plain' | 'boxed';
  density?: 'comfortable' | 'compact';
  stickyFirstColumn?: boolean;
  minWidth?: number;
  containerClassName?: string;
};
function Table({
  variant = 'plain',
  density = 'comfortable',
  stickyFirstColumn = false,
  minWidth,
  className,
  containerClassName,
  style,
  ...props
}: TableProps) {
  return (
    <div
      data-slot="table-container"
      data-variant={variant}
      className={cn(
        'relative w-full min-w-0',
        variant === 'boxed'
          ? 'overflow-hidden rounded-[26px] border-2 border-mosh-fg bg-mosh-raised [--mosh-table-paint:var(--mosh-raised)]'
          : '[--mosh-table-paint:transparent]',
        containerClassName,
      )}
    >
      <div
        data-slot="table-scroll"
        data-sticky-first={stickyFirstColumn || undefined}
        data-lenis-prevent
        tabIndex={0}
        className="mosh-table-scroll mosh-scroll mosh-focus-inset w-full overflow-x-auto"
      >
        <table
          data-slot="table"
          data-variant={variant}
          data-density={density}
          className={cn(
            'group/table w-full caption-bottom border-collapse text-left text-[14.5px] text-mosh-fg',
            className,
          )}
          style={minWidth ? { minWidth, ...style } : style}
          {...props}
        />
      </div>
    </div>
  );
}
function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
  return (
    <thead
      data-slot="table-header"
      className={cn(
        '[&_tr]:border-b-2 [&_tr]:border-mosh-line-strong [&_tr]:hover:bg-transparent group-data-[variant=boxed]/table:[&_tr]:border-mosh-fg',
        className,
      )}
      {...props}
    />
  );
}
function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
  return <tbody data-slot="table-body" className={cn('[&_tr:last-child]:border-0', className)} {...props} />;
}
function TableFooter({ className, ...props }: ComponentProps<'tfoot'>) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        'border-t-2 border-mosh-line-strong font-bold [&_tr]:border-0 group-data-[variant=boxed]/table:border-mosh-fg',
        className,
      )}
      {...props}
    />
  );
}
function TableRow({ className, ...props }: ComponentProps<'tr'>) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        'border-b border-mosh-line transition-colors hover:bg-mosh-fg/[0.035] data-[state=selected]:bg-mosh-accent-soft',
        className,
      )}
      {...props}
    />
  );
}
const ALIGN = { start: 'text-left', center: 'text-center', end: 'text-right' } as const;
type TableHeadProps = Omit<ComponentProps<'th'>, 'align'> & {
  sort?: 'asc' | 'desc' | false;
  onSort?: () => void;
  highlight?: boolean;
  align?: keyof typeof ALIGN;
};
function TableHead({
  sort,
  onSort,
  highlight = false,
  align = 'start',
  className,
  children,
  scope = 'col',
  ...props
}: TableHeadProps) {
  const sortable = sort !== undefined && Boolean(onSort);
  const SortIcon = sort === 'asc' ? ArrowUp : sort === 'desc' ? ArrowDown : ArrowUpDown;
  return (
    <th
      data-slot="table-head"
      scope={scope}
      aria-sort={sortable ? (sort === 'asc' ? 'ascending' : sort === 'desc' ? 'descending' : 'none') : undefined}
      className={cn(
        'h-12 whitespace-nowrap px-4 align-middle text-[11px] font-extrabold uppercase tracking-[0.12em] text-mosh-faint',
        'group-data-[density=compact]/table:h-10 group-data-[variant=boxed]/table:px-5',
        ALIGN[align],
        highlight && 'bg-mosh-secondary text-mosh-secondary-fg',
        className,
      )}
      {...props}
    >
      {sortable ? (
        <button
          type="button"
          onClick={onSort}
          className={cn(
            'mosh-focus -mx-1.5 inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 uppercase tracking-[inherit] transition-colors hover:text-mosh-fg',
            sort && 'text-mosh-fg',
          )}
        >
          {children}
          <SortIcon aria-hidden className={cn('size-3.5 shrink-0', !sort && 'opacity-50')} />
        </button>
      ) : (
        children
      )}
    </th>
  );
}
type TableCellProps = Omit<ComponentProps<'td'>, 'align'> & {
  highlight?: boolean;
  align?: keyof typeof ALIGN;
};
function TableCell({ highlight = false, align = 'start', className, ...props }: TableCellProps) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        'px-4 py-3.5 align-middle leading-snug group-data-[density=compact]/table:py-2 group-data-[variant=boxed]/table:px-5',
        ALIGN[align],
        highlight && 'bg-mosh-accent-soft',
        className,
      )}
      {...props}
    />
  );
}
function TableCaption({ className, ...props }: ComponentProps<'caption'>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn('mt-4 text-left text-[13px] font-medium text-mosh-faint', className)}
      {...props}
    />
  );
}
type TableCheckProps = {
  value: boolean | ReactNode;
  yesLabel?: string;
  noLabel?: string;
  className?: string;
};
function TableCheck({ value, yesLabel = 'Included', noLabel = 'Not included', className }: TableCheckProps) {
  if (value === true) {
    return (
      <span data-slot="table-check" className={cn('inline-flex align-middle text-mosh-accent-text', className)}>
        <Doodle kind="check" stroke={3.5} className="size-5" />
        <span className="sr-only">{yesLabel}</span>
      </span>
    );
  }
  if (value === false || value === null || value === undefined) {
    return (
      <span data-slot="table-check" className={cn('text-mosh-faint', className)}>
        <span aria-hidden>—</span>
        <span className="sr-only">{noLabel}</span>
      </span>
    );
  }
  return (
    <span data-slot="table-check" className={cn('font-semibold', className)}>
      {value}
    </span>
  );
}
export { Table, TableBody, TableCaption, TableCell, TableCheck, TableFooter, TableHead, TableHeader, TableRow };
export type { TableCellProps, TableHeadProps, TableProps };
