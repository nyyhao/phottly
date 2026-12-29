'use client';
import { createContext, useContext, type ComponentProps } from 'react';
import * as AccordionPrimitive from '@radix-ui/react-accordion';
import { Plus } from './icons';
import { cn } from './lib/cn';
import { slotted } from './lib/slot';
type AccordionVariant = 'lines' | 'cards';
const AccordionVariantContext = createContext<AccordionVariant>('lines');
type AccordionProps = ComponentProps<typeof AccordionPrimitive.Root> & {
  variant?: AccordionVariant;
};
function Accordion({ variant = 'lines', className, ...props }: AccordionProps) {
  return (
    <AccordionVariantContext.Provider value={variant}>
      <AccordionPrimitive.Root
        data-slot="accordion"
        data-variant={variant}
        className={cn(
          'w-full',
          variant === 'cards' ? 'flex flex-col gap-2.5' : 'border-t border-mosh-line',
          className,
        )}
        {...props}
      />
    </AccordionVariantContext.Provider>
  );
}
function AccordionItem({ className, ...props }: ComponentProps<typeof AccordionPrimitive.Item>) {
  const variant = useContext(AccordionVariantContext);
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn(
        variant === 'cards'
          ? 'overflow-hidden rounded-mosh-lg bg-mosh-raised ring-1 ring-inset ring-mosh-raised-line'
          : 'border-b border-mosh-line',
        className,
      )}
      {...props}
    />
  );
}
function AccordionTrigger({
  asChild,
  className,
  children,
  ...props
}: ComponentProps<typeof AccordionPrimitive.Trigger>) {
  const variant = useContext(AccordionVariantContext);
  const cards = variant === 'cards';
  const slot = slotted(asChild, children, (label) => (
    <>
      <span className="min-w-0 text-pretty">{label}</span>
      <span
        aria-hidden
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-full transition-[background-color,color] duration-220',
          cards
            ? 'bg-mosh-fg/8 group-data-[state=open]/trigger:bg-mosh-primary-fg group-data-[state=open]/trigger:text-mosh-primary'
            : 'bg-mosh-fg/8 group-hover/trigger:bg-mosh-fg/14 group-data-[state=open]/trigger:bg-mosh-primary group-data-[state=open]/trigger:text-mosh-primary-fg',
        )}
      >
        <Plus className="size-4 transition-[rotate] duration-[600ms] ease-mosh-spring-pop group-data-[state=open]/trigger:rotate-45 motion-reduce:transition-none" />
      </span>
    </>
  ));
  return (
    <AccordionPrimitive.Header data-slot="accordion-header" className="flex">
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={cn(
          'group/trigger flex flex-1 cursor-pointer items-center justify-between gap-4 text-left text-[17px] font-bold leading-snug text-mosh-fg transition-colors duration-220 disabled:pointer-events-none disabled:opacity-45',
          cards
            ? 'mosh-focus-inset px-5 py-4 data-[state=open]:bg-mosh-primary data-[state=open]:text-mosh-primary-fg sm:px-6'
            : 'mosh-focus rounded-md py-5 hover:text-mosh-accent-text',
          className,
        )}
        {...props}
        asChild={slot.asChild}
      >
        {slot.children}
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
}
function AccordionContent({ className, children, ...props }: ComponentProps<typeof AccordionPrimitive.Content>) {
  const variant = useContext(AccordionVariantContext);
  return (
    <AccordionPrimitive.Content
      data-slot="accordion-content"
      className="mosh-accordion-content overflow-hidden"
      {...props}
    >
      <div
        className={cn(
          'text-pretty text-[15px] leading-relaxed text-mosh-muted',
          variant === 'cards' ? 'px-5 pb-5 pt-4 sm:px-6' : 'max-w-[68ch] pb-5 pr-12',
          className,
        )}
      >
        {children}
      </div>
    </AccordionPrimitive.Content>
  );
}
export { Accordion, AccordionContent, AccordionItem, AccordionTrigger };
export type { AccordionProps };
