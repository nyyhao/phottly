import type { ComponentProps, ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Ellipsis } from './icons';
import { cn } from './lib/cn';
export type PaginationEntry = number | 'start-ellipsis' | 'end-ellipsis';
type RangeOptions = {
  page: number;
  pageCount: number;
  siblings?: number;
  boundaries?: number;
};
const span = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
function usePaginationRange({ page, pageCount, siblings = 1, boundaries = 1 }: RangeOptions): PaginationEntry[] {
  if (pageCount <= 0) return [];
  const current = Math.min(Math.max(1, page), pageCount);
  const startPages = span(1, Math.min(boundaries, pageCount));
  const endPages = span(Math.max(pageCount - boundaries + 1, boundaries + 1), pageCount);
  const siblingsStart = Math.max(
    Math.min(current - siblings, pageCount - boundaries - siblings * 2 - 1),
    boundaries + 2,
  );
  const siblingsEnd = Math.min(
    Math.max(current + siblings, boundaries + siblings * 2 + 2),
    endPages.length > 0 ? endPages[0] - 2 : pageCount - 1,
  );
  return [
    ...startPages,
    ...(siblingsStart > boundaries + 2
      ? (['start-ellipsis'] as const)
      : boundaries + 1 < pageCount - boundaries
        ? [boundaries + 1]
        : []),
    ...span(siblingsStart, siblingsEnd),
    ...(siblingsEnd < pageCount - boundaries - 1
      ? (['end-ellipsis'] as const)
      : pageCount - boundaries > boundaries
        ? [pageCount - boundaries]
        : []),
    ...endPages,
  ];
}
type PaginationProps = Omit<ComponentProps<'nav'>, 'children'> & {
  page: number;
  pageCount: number;
  onPageChange?: (page: number) => void;
  getHref?: (page: number) => string;
  siblings?: number;
  boundaries?: number;
};
const pageClass =
  'mosh-focus mosh-press grid size-10 shrink-0 place-items-center rounded-full text-[14px] font-bold tabular-nums pointer-coarse:size-11';
function Pagination({
  page,
  pageCount,
  onPageChange,
  getHref,
  siblings = 1,
  boundaries = 1,
  className,
  'aria-label': ariaLabel = 'Pagination',
  ...props
}: PaginationProps) {
  const current = Math.min(Math.max(1, page), Math.max(1, pageCount));
  const entries = usePaginationRange({ page: current, pageCount, siblings, boundaries });
  if (pageCount <= 1) return null;
  const control = (
    target: number,
    content: ReactNode,
    extra: {
      className: string;
      label: string;
      current?: boolean;
      disabled?: boolean;
    },
  ) => {
    const common = {
      'aria-label': extra.label,
      'aria-current': extra.current ? ('page' as const) : undefined,
      className: extra.className,
    };
    if (extra.disabled) {
      return (
        <span aria-disabled="true" {...common} className={cn(extra.className, 'pointer-events-none opacity-35')}>
          {content}
        </span>
      );
    }
    if (getHref) {
      return (
        <a href={getHref(target)} {...common}>
          {content}
        </a>
      );
    }
    return (
      <button type="button" onClick={() => onPageChange?.(target)} {...common}>
        {content}
      </button>
    );
  };
  const stepClass =
    'mosh-focus mosh-press inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full text-[12px] font-extrabold uppercase tracking-[0.07em] text-mosh-fg ring-1 ring-inset ring-mosh-line hover:bg-mosh-fg/8 max-sm:size-11 sm:h-10 sm:px-4 sm:pointer-coarse:h-11 [&_svg]:size-4 [&_svg]:stroke-[2.6]';
  return (
    <nav
      data-slot="pagination"
      aria-label={ariaLabel}
      className={cn('flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-center', className)}
      {...props}
    >
      {control(
        current - 1,
        <>
          <ArrowLeft />
          <span className="max-sm:sr-only">Prev</span>
        </>,
        { className: stepClass, label: 'Previous page', disabled: current <= 1 },
      )}

      <p className="text-[13.5px] font-bold tabular-nums text-mosh-muted sm:hidden">
        Page <span className="text-mosh-fg">{current}</span> of {pageCount}
      </p>

      <ul className="hidden items-center gap-1 sm:flex">
        {entries.map((entry) =>
          typeof entry === 'number' ? (
            <li key={entry}>
              {control(entry, entry, {
                label: `Page ${entry}`,
                current: entry === current,
                className: cn(
                  pageClass,
                  entry === current ? 'bg-mosh-primary text-mosh-primary-fg' : 'text-mosh-fg hover:bg-mosh-fg/8',
                ),
              })}
            </li>
          ) : (
            <li key={entry} aria-hidden className="grid size-10 place-items-center text-mosh-faint">
              <Ellipsis className="size-4" />
            </li>
          ),
        )}
      </ul>

      {control(
        current + 1,
        <>
          <span className="max-sm:sr-only">Next</span>
          <ArrowRight />
        </>,
        { className: stepClass, label: 'Next page', disabled: current >= pageCount },
      )}
    </nav>
  );
}
export { Pagination, usePaginationRange };
export type { PaginationProps };
