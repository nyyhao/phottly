'use client';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
export function ModeScreenBody({
  children,
  className,
  scrollRef,
}: {
  children: ReactNode;
  className?: string;
  scrollRef?: (node: HTMLDivElement | null) => void;
}) {
  return (
    <div
      ref={scrollRef}
      className={cn('@container mosh-scroll min-h-0 flex-1 overflow-y-auto px-3 sm:px-4', className)}
      data-lenis-prevent
    >
      <div className="mx-auto w-full min-w-0 max-w-[min(100%,1400px)] pb-8 2xl:max-w-[min(100%,1680px)]">
        {children}
      </div>
    </div>
  );
}
