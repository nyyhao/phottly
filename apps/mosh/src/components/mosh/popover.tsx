'use client';
import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { Slot } from '@radix-ui/react-slot';
import { cn } from './lib/cn';
import { composeRefs } from './lib/hooks';
import type { Ground } from './lib/tokens';
function Popover(props: ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root {...props} />;
}
function PopoverTrigger(props: ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger {...props} />;
}
function PopoverAnchor({
  virtualRef,
  asChild = false,
  ref,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Anchor>) {
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    const timer = window.setTimeout(() => setGeneration(1), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const setRefs = useMemo(() => composeRefs(ref, setNode), [ref]);
  const Comp = asChild ? Slot : 'div';
  return (
    <>
      <PopoverPrimitive.Anchor key={generation} virtualRef={virtualRef ?? { current: node }} />
      {virtualRef ? null : <Comp data-slot="popover-anchor" ref={setRefs} {...props} />}
    </>
  );
}
function PopoverClose(props: ComponentProps<typeof PopoverPrimitive.Close>) {
  return <PopoverPrimitive.Close {...props} />;
}
type PopoverContentProps = ComponentProps<typeof PopoverPrimitive.Content> & {
  ground?: Ground;
  arrow?: boolean;
};
function PopoverContent({
  ground = 'paper',
  arrow = false,
  align = 'center',
  sideOffset = 10,
  collisionPadding = 12,
  className,
  children,
  ...props
}: PopoverContentProps) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        data-ground={ground}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        data-lenis-prevent={arrow ? undefined : true}
        className={cn(
          'mosh-float mosh-ground z-(--mosh-z-popover) w-72 max-w-[calc(100vw-24px)] origin-(--radix-popover-content-transform-origin) rounded-[22px] p-4 font-mosh-body text-[14px] shadow-mosh-float outline-none',
          !arrow &&
            'mosh-scroll max-h-(--radix-popover-content-available-height) overflow-y-auto overscroll-contain',
          className,
        )}
        {...props}
      >
        {children}
        {arrow ? <PopoverPrimitive.Arrow width={18} height={9} className="fill-mosh-bg" /> : null}
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
}
export { Popover, PopoverAnchor, PopoverClose, PopoverContent, PopoverTrigger };
export type { PopoverContentProps };
