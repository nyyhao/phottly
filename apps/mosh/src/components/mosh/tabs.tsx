'use client';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cva } from 'class-variance-authority';
import { motion } from 'framer-motion';
import { cn } from './lib/cn';
import { Doodle } from './doodle';
import { observeResize, scrollElementTo } from './lib/env';
import { useControllableState } from './lib/hooks';
import { slotted } from './lib/slot';
import { springs, usePrefersReducedMotion } from './lib/motion';
type TabsVariant = 'pill' | 'underline';
type TabsSize = 'sm' | 'md';
type TabsContextValue = {
  value: string;
  variant: TabsVariant;
  size: TabsSize;
  indicatorId: string;
};
const TabsContext = createContext<TabsContextValue | null>(null);
function useTabsContext(part: string) {
  const context = useContext(TabsContext);
  if (!context) throw new Error(`${part} must be used inside <Tabs>`);
  return context;
}
type TabsProps = Omit<ComponentProps<typeof TabsPrimitive.Root>, 'value' | 'defaultValue' | 'onValueChange'> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: TabsVariant;
  size?: TabsSize;
};
function Tabs({
  value: valueProp,
  defaultValue = '',
  onValueChange,
  variant = 'pill',
  size = 'md',
  className,
  ...props
}: TabsProps) {
  const [value, setValue] = useControllableState({ value: valueProp, defaultValue, onChange: onValueChange });
  const indicatorId = useId();
  return (
    <TabsContext.Provider value={{ value, variant, size, indicatorId }}>
      <TabsPrimitive.Root
        data-slot="tabs"
        data-variant={variant}
        value={value}
        onValueChange={setValue}
        className={cn('flex min-w-0 flex-col gap-5', className)}
        {...props}
      />
    </TabsContext.Provider>
  );
}
const listVariants = cva('relative inline-flex w-max items-center', {
  variants: {
    variant: {
      pill: 'gap-1 rounded-full bg-mosh-fg/8 p-1',
      underline: 'min-w-full items-stretch gap-6 border-b border-mosh-line',
    },
  },
});
function TabsList({ className, children, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  const { variant, value } = useTabsContext('TabsList');
  const reduced = usePrefersReducedMotion();
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const update = () => {
      const max = scroller.scrollWidth - scroller.clientWidth;
      const start = scroller.scrollLeft > 2;
      const end = scroller.scrollLeft < max - 2;
      setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    };
    const stopResize = observeResize([scroller, scroller.firstElementChild], update);
    scroller.addEventListener('scroll', update, { passive: true });
    return () => {
      stopResize();
      scroller.removeEventListener('scroll', update);
    };
  }, []);
  useEffect(() => {
    const scroller = scrollerRef.current;
    const trigger = scroller?.querySelector<HTMLElement>('[data-slot="tabs-trigger"][data-state="active"]');
    if (!scroller || !trigger) return;
    const pad = 32;
    const left = trigger.offsetLeft;
    const right = left + trigger.offsetWidth;
    if (left - pad < scroller.scrollLeft) {
      scrollElementTo(scroller, { left: Math.max(0, left - pad), behavior: reduced ? 'auto' : 'smooth' });
    } else if (right + pad > scroller.scrollLeft + scroller.clientWidth) {
      scrollElementTo(scroller, {
        left: right + pad - scroller.clientWidth,
        behavior: reduced ? 'auto' : 'smooth',
      });
    }
  }, [value, reduced]);
  return (
    <div
      ref={scrollerRef}
      data-slot="tabs-scroller"
      className="mosh-tabs-scroller mosh-no-scrollbar relative max-w-full overflow-x-auto overflow-y-hidden"
      style={
        {
          '--mosh-tabs-fade-start': edges.start ? '32px' : '0px',
          '--mosh-tabs-fade-end': edges.end ? '32px' : '0px',
        } as CSSProperties
      }
    >
      <TabsPrimitive.List data-slot="tabs-list" className={cn(listVariants({ variant }), className)} {...props}>
        {children}
      </TabsPrimitive.List>
    </div>
  );
}
const triggerVariants = cva(
  [
    'group/tab relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center whitespace-nowrap font-bold outline-none',
    'mosh-focus-inset transition-colors duration-160 disabled:pointer-events-none disabled:opacity-40',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4 [&_svg:not([data-slot])]:stroke-[2.4]',
  ],
  {
    variants: {
      variant: {
        pill: 'rounded-full px-4 text-mosh-muted hover:text-mosh-fg data-[state=active]:text-mosh-invert-fg',
        underline: 'rounded-md px-0.5 text-mosh-muted hover:text-mosh-fg data-[state=active]:text-mosh-fg',
      },
      size: { sm: '', md: '' },
    },
    compoundVariants: [
      { variant: 'pill', size: 'sm', className: 'h-7 px-3 text-[12.5px] pointer-coarse:h-9' },
      { variant: 'pill', size: 'md', className: 'h-9 text-[13.5px] pointer-coarse:h-10' },
      { variant: 'underline', size: 'sm', className: 'h-10 text-[13.5px]' },
      { variant: 'underline', size: 'md', className: 'h-12 text-[14.5px]' },
    ],
  },
);
type TabsTriggerProps = ComponentProps<typeof TabsPrimitive.Trigger> & {
  icon?: ReactNode;
  count?: ReactNode;
};
function TabsTrigger({ value, icon, count, asChild, className, children, ...props }: TabsTriggerProps) {
  const { value: activeValue, variant, size, indicatorId } = useTabsContext('TabsTrigger');
  const reduced = usePrefersReducedMotion();
  const active = activeValue === value;
  const transition = reduced ? { duration: 0 } : springs.snap;
  const slot = slotted(asChild, children, (label) => (
    <>
      {active && variant === 'pill' ? (
        <motion.span
          layoutId={indicatorId}
          aria-hidden
          transition={transition}
          className="absolute inset-0 rounded-full bg-mosh-invert shadow-[0_6px_16px_-8px_rgb(0_0_0/0.5)]"
        />
      ) : null}
      {active && variant === 'underline' ? (
        <motion.span
          layoutId={indicatorId}
          aria-hidden
          transition={transition}
          className="absolute inset-x-[-4px] -bottom-[4px] h-[9px] text-mosh-doodle"
        >
          <Doodle kind="underline" stroke={3.5} className="size-full" />
        </motion.span>
      ) : null}
      <span className="relative z-10 inline-flex items-center gap-2">
        {icon}
        {label}
        {count != null ? (
          <span
            data-slot="tabs-count"
            className={cn(
              'rounded-full px-1.5 py-[3px] text-[10.5px] font-extrabold leading-none tabular-nums transition-colors duration-160',
              'bg-mosh-fg/10 text-mosh-muted',
              variant === 'pill'
                ? 'group-data-[state=active]/tab:bg-mosh-invert-fg/12 group-data-[state=active]/tab:text-mosh-invert-fg'
                : 'group-data-[state=active]/tab:bg-mosh-primary group-data-[state=active]/tab:text-mosh-primary-fg',
            )}
          >
            {count}
          </span>
        ) : null}
      </span>
    </>
  ));
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      value={value}
      className={cn(triggerVariants({ variant, size }), className)}
      {...props}
      asChild={slot.asChild}
    >
      {slot.children}
    </TabsPrimitive.Trigger>
  );
}
function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn('mosh-focus min-w-0 rounded-mosh-md data-[state=active]:animate-mosh-fade-in', className)}
      {...props}
    />
  );
}
export { Tabs, TabsContent, TabsList, TabsTrigger };
export type { TabsProps, TabsTriggerProps };
