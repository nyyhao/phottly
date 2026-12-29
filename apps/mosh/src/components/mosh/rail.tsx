'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { ArrowLeft, ArrowRight } from './icons';
import { cn } from './lib/cn';
import { IconButton } from './icon-button';
import { observeResize, prefersReducedMotion, scrollElementBy, scrollElementTo } from './lib/env';
type RailState = {
  atStart: boolean;
  atEnd: boolean;
  page: number;
  pages: number;
};
type RailContextValue = {
  viewportId: string;
  viewport: HTMLElement | null;
  setViewport: (node: HTMLElement | null) => void;
  state: RailState;
  scrollByPage: (direction: 1 | -1) => void;
  scrollToPage: (page: number) => void;
};
const RailContext = createContext<RailContextValue | null>(null);
function useRail(part: string) {
  const context = useContext(RailContext);
  if (!context) throw new Error(`<${part}> must be inside <Rail>`);
  return context;
}
const smooth = (): ScrollBehavior => (prefersReducedMotion() ? 'auto' : 'smooth');
function Rail({ className, ...props }: ComponentProps<'div'>) {
  const viewportId = useId();
  const [viewport, setViewport] = useState<HTMLElement | null>(null);
  const [state, setState] = useState<RailState>({ atStart: true, atEnd: false, page: 0, pages: 1 });
  useEffect(() => {
    if (!viewport) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const { scrollLeft, scrollWidth, clientWidth } = viewport;
      const max = Math.max(0, scrollWidth - clientWidth);
      const pages = max <= 1 ? 1 : Math.max(2, Math.ceil(scrollWidth / clientWidth - 0.1));
      const next: RailState = {
        atStart: scrollLeft <= 2,
        atEnd: scrollLeft >= max - 2,
        page: max <= 1 ? 0 : Math.round((scrollLeft / max) * (pages - 1)),
        pages,
      };
      setState((prev) =>
        prev.atStart === next.atStart &&
        prev.atEnd === next.atEnd &&
        prev.page === next.page &&
        prev.pages === next.pages
          ? prev
          : next,
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const stopResize = observeResize(viewport, schedule);
    viewport.addEventListener('scroll', schedule, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      stopResize();
      viewport.removeEventListener('scroll', schedule);
    };
  }, [viewport]);
  const scrollByPage = useCallback(
    (direction: 1 | -1) => {
      if (!viewport) return;
      scrollElementBy(viewport, { left: direction * viewport.clientWidth * 0.85, behavior: smooth() });
    },
    [viewport],
  );
  const scrollToPage = useCallback(
    (page: number) => {
      if (!viewport) return;
      const max = viewport.scrollWidth - viewport.clientWidth;
      const left = state.pages <= 1 ? 0 : (max / (state.pages - 1)) * page;
      scrollElementTo(viewport, { left, behavior: smooth() });
    },
    [viewport, state.pages],
  );
  const value = useMemo(
    () => ({ viewportId, viewport, setViewport, state, scrollByPage, scrollToPage }),
    [viewportId, viewport, state, scrollByPage, scrollToPage],
  );
  return (
    <RailContext.Provider value={value}>
      <div data-slot="rail" className={cn('mosh-rail relative min-w-0', className)} {...props} />
    </RailContext.Provider>
  );
}
type RailViewportProps = ComponentProps<'ul'> & {
  label: string;
  snap?: 'start' | 'center';
  gap?: number | string;
  fade?: boolean;
};
function RailViewport({
  label,
  snap = 'start',
  gap = 12,
  fade = true,
  className,
  style,
  onKeyDown,
  ...props
}: RailViewportProps) {
  const { viewportId, setViewport, state } = useRail('RailViewport');
  const handleKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || event.target !== event.currentTarget) return;
    const list = event.currentTarget;
    const items = Array.from(list.children) as HTMLElement[];
    const left = list.scrollLeft;
    const behavior = smooth();
    if (event.key === 'ArrowRight') {
      const next = items.find((item) => item.offsetLeft - list.offsetLeft > left + 4);
      if (next) scrollElementTo(list, { left: next.offsetLeft - list.offsetLeft, behavior });
    } else if (event.key === 'ArrowLeft') {
      const previous = [...items].reverse().find((item) => item.offsetLeft - list.offsetLeft < left - 4);
      scrollElementTo(list, { left: previous ? previous.offsetLeft - list.offsetLeft : 0, behavior });
    } else if (event.key === 'Home') {
      scrollElementTo(list, { left: 0, behavior });
    } else if (event.key === 'End') {
      scrollElementTo(list, { left: list.scrollWidth, behavior });
    } else {
      return;
    }
    event.preventDefault();
  };
  return (
    <ul
      ref={setViewport}
      id={viewportId}
      data-slot="rail-viewport"
      data-snap={snap}
      data-fade={fade ? undefined : 'off'}
      data-at-start={state.atStart ? '' : undefined}
      data-at-end={state.atEnd ? '' : undefined}
      aria-label={label}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className={cn(
        'mosh-rail-viewport flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain outline-none',
        className,
      )}
      style={{ gap: typeof gap === 'number' ? `${gap}px` : gap, ...style } as CSSProperties}
      {...props}
    />
  );
}
function RailItem({ className, ...props }: ComponentProps<'li'>) {
  return <li data-slot="rail-item" className={cn('mosh-rail-item min-w-0 shrink-0', className)} {...props} />;
}
type RailControlsProps = ComponentProps<'div'> & {
  size?: 'xs' | 'sm' | 'md';
  variant?: 'soft' | 'ghost' | 'outline' | 'overlay';
};
function RailControls({ size = 'sm', variant = 'soft', className, ...props }: RailControlsProps) {
  const { viewportId, state, scrollByPage } = useRail('RailControls');
  if (state.atStart && state.atEnd) return null;
  return (
    <div
      data-slot="rail-controls"
      className={cn('hidden items-center gap-1.5 [@media(hover:hover)]:flex', className)}
      {...props}
    >
      <IconButton
        aria-label="Scroll back"
        aria-controls={viewportId}
        size={size}
        variant={variant}
        disabled={state.atStart}
        onClick={() => scrollByPage(-1)}
      >
        <ArrowLeft />
      </IconButton>
      <IconButton
        aria-label="Scroll forward"
        aria-controls={viewportId}
        size={size}
        variant={variant}
        disabled={state.atEnd}
        onClick={() => scrollByPage(1)}
      >
        <ArrowRight />
      </IconButton>
    </div>
  );
}
function RailDots({ className, ...props }: ComponentProps<'div'>) {
  const { viewportId, state, scrollToPage } = useRail('RailDots');
  if (state.pages < 2) return null;
  return (
    <div
      data-slot="rail-dots"
      role="group"
      aria-label="Pages"
      className={cn('flex items-center justify-center', className)}
      {...props}
    >
      {Array.from({ length: state.pages }, (_, page) => {
        const current = page === state.page;
        return (
          <button
            key={page}
            type="button"
            aria-label={`Page ${page + 1} of ${state.pages}`}
            aria-current={current ? 'true' : undefined}
            aria-controls={viewportId}
            onClick={() => scrollToPage(page)}
            className="mosh-focus group/dot relative grid size-6 place-items-center rounded-full"
          >
            <span
              aria-hidden
              className={cn(
                'size-2 rounded-full bg-mosh-fg/30 transition-[opacity,scale] duration-220 ease-mosh-pop group-hover/dot:bg-mosh-fg/60',
                current ? 'scale-50 opacity-0' : 'scale-100 opacity-100',
              )}
            />
            <span
              aria-hidden
              className={cn(
                'absolute h-2 w-5 rounded-full bg-mosh-primary transition-[opacity,scale] duration-220 ease-mosh-pop',
                current ? 'scale-100 opacity-100' : 'scale-x-40 opacity-0',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
export { Rail, RailControls, RailDots, RailItem, RailViewport };
export type { RailControlsProps, RailViewportProps };
