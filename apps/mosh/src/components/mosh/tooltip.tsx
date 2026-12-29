'use client';
import { createContext, useContext, type ComponentProps, type ReactNode } from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cn } from './lib/cn';
import { Kbd, KbdGroup } from './kbd';
import type { Ground } from './lib/tokens';
const InsideProvider = createContext(false);
function TooltipProvider({
  delayDuration = 250,
  skipDelayDuration = 400,
  ...props
}: ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <InsideProvider.Provider value>
      <TooltipPrimitive.Provider delayDuration={delayDuration} skipDelayDuration={skipDelayDuration} {...props} />
    </InsideProvider.Provider>
  );
}
function Tooltip(props: ComponentProps<typeof TooltipPrimitive.Root>) {
  const inside = useContext(InsideProvider);
  const root = <TooltipPrimitive.Root {...props} />;
  return inside ? root : <TooltipProvider>{root}</TooltipProvider>;
}
function TooltipTrigger(props: ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger {...props} />;
}
type TooltipContentProps = ComponentProps<typeof TooltipPrimitive.Content> & {
  ground?: Ground;
  shortcut?: string[];
};
function TooltipContent({
  ground = 'ink',
  shortcut,
  sideOffset = 8,
  collisionPadding = 8,
  className,
  children,
  ...props
}: TooltipContentProps) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        data-ground={ground}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          'mosh-tip mosh-ground z-(--mosh-z-tooltip) flex max-w-[260px] origin-(--radix-tooltip-content-transform-origin) select-none items-center gap-2 rounded-[14px] px-3 py-1.5 font-mosh-body text-[12px] font-bold leading-snug shadow-mosh-pop ring-1 ring-inset ring-mosh-line',
          className,
        )}
        {...props}
      >
        <span className="min-w-0">{children}</span>
        {shortcut?.length ? (
          <KbdGroup className="-mr-1 shrink-0">
            {shortcut.map((key) => (
              <Kbd key={key} className="h-[18px] min-w-[18px] text-[10.5px]">
                {key}
              </Kbd>
            ))}
          </KbdGroup>
        ) : null}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}
type TipProps = {
  label: ReactNode;
  shortcut?: string[];
  side?: TooltipContentProps['side'];
  align?: TooltipContentProps['align'];
  ground?: Ground;
  children: ReactNode;
};
function Tip({ label, shortcut, side, align, ground, children }: TipProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} align={align} ground={ground} shortcut={shortcut}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
export { Tip, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
export type { TipProps, TooltipContentProps };
