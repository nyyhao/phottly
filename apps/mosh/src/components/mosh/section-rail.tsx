'use client';
import { useEffect, useState, type ComponentProps, type RefObject } from 'react';
import { cn } from './lib/cn';
import { scrollElementTo, scrollIntoViewSafe, supportsIntersectionObserver } from './lib/env';
import { usePrefersReducedMotion } from './lib/motion';
export type RailSection = {
  id: string;
  label: string;
};
type SectionRailProps = Omit<ComponentProps<'nav'>, 'children'> & {
  sections: RailSection[];
  position?: 'fixed' | 'static';
  side?: 'left' | 'right';
  hideBelow?: 'lg' | 'md' | 'none';
  hideOnFirst?: boolean;
  scrollContainer?: RefObject<HTMLElement | null>;
};
type LenisLike = {
  scrollTo: (target: HTMLElement) => void;
};
function SectionRail({
  sections,
  position = 'fixed',
  side = 'right',
  hideBelow = 'lg',
  hideOnFirst = false,
  scrollContainer,
  className,
  'aria-label': ariaLabel = 'Page sections',
  ...props
}: SectionRailProps) {
  const [active, setActive] = useState(0);
  const reduced = usePrefersReducedMotion();
  useEffect(() => {
    if (!supportsIntersectionObserver()) return;
    const root = scrollContainer?.current ?? null;
    const elements = sections.map((section) => document.getElementById(section.id));
    const crossing = new Set<number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const index = elements.indexOf(entry.target as HTMLElement);
          if (entry.isIntersecting) crossing.add(index);
          else crossing.delete(index);
        }
        if (crossing.size) setActive(Math.max(...crossing));
      },
      { root, rootMargin: '-45% 0px -55% 0px' },
    );
    elements.forEach((element) => element && observer.observe(element));
    return () => observer.disconnect();
  }, [sections, scrollContainer]);
  const go = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    const container = scrollContainer?.current;
    const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth';
    if (container) {
      const top = target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
      scrollElementTo(container, { top, behavior });
      return;
    }
    const lenis = (
      window as Window & {
        __lenis?: LenisLike;
      }
    ).__lenis;
    if (lenis && !reduced) lenis.scrollTo(target);
    else scrollIntoViewSafe(target, { behavior, block: 'start' });
  };
  const shown = !hideOnFirst || active > 0;
  return (
    <nav
      data-slot="section-rail"
      data-ground="ink"
      aria-label={ariaLabel}
      className={cn(
        'z-(--mosh-z-sticky) transition-[opacity,translate,visibility] duration-500 ease-mosh-out',
        position === 'fixed' && 'fixed top-1/2 -translate-y-1/2',
        position === 'fixed' && (side === 'right' ? 'right-2 2xl:right-6' : 'left-2 2xl:left-6'),
        hideBelow === 'lg' && 'max-lg:hidden',
        hideBelow === 'md' && 'max-md:hidden',
        !shown && (side === 'right' ? 'invisible translate-x-4 opacity-0' : 'invisible -translate-x-4 opacity-0'),
        className,
      )}
      {...props}
    >
      <ul className="flex flex-col items-center rounded-full bg-mosh-ink/80 p-[3px] shadow-[0_8px_24px_rgb(10_10_10/0.25)] ring-1 ring-white/10 backdrop-blur-md">
        {sections.map((section, index) => {
          const current = index === active;
          return (
            <li key={section.id}>
              <button
                type="button"
                onClick={() => go(section.id)}
                aria-label={section.label}
                aria-current={current ? 'location' : undefined}
                className="group/rail relative flex h-6 w-5 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-mosh-pink pointer-coarse:h-8 pointer-coarse:w-7"
              >
                <span
                  className={cn(
                    'block w-1.5 rounded-full transition-[height,background-color] duration-500 ease-mosh-out motion-reduce:transition-none',
                    current ? 'h-5 bg-mosh-pink' : 'h-1.5 bg-white/40 group-hover/rail:bg-white',
                  )}
                />
                <span
                  aria-hidden
                  className={cn(
                    'pointer-events-none absolute whitespace-nowrap rounded-full bg-mosh-ink px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-white opacity-0 ring-1 ring-white/10 transition-[opacity,translate] duration-200',
                    side === 'right'
                      ? 'right-8 translate-x-1 group-hover/rail:translate-x-0 group-focus-visible/rail:translate-x-0'
                      : 'left-8 -translate-x-1 group-hover/rail:translate-x-0 group-focus-visible/rail:translate-x-0',
                    'group-hover/rail:opacity-100 group-focus-visible/rail:opacity-100',
                  )}
                >
                  {section.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
export { SectionRail };
export type { SectionRailProps };
