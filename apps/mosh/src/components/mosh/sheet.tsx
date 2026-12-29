'use client';
import { createContext, useContext, useRef, type ComponentProps, type ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from './icons';
import { cn } from './lib/cn';
import { IconButton } from './icon-button';
import { composeRefs, useControllableState, useIsNarrow, useScrollEdges } from './lib/hooks';
import { useSheetDrag } from './lib/overlays-drag';
import type { Ground } from './lib/tokens';
type SheetContextValue = {
  close: () => void;
  grab: ReturnType<typeof useSheetDrag> | null;
};
const SheetContext = createContext<SheetContextValue>({ close: () => {}, grab: null });
type SheetProps = ComponentProps<typeof DialogPrimitive.Root>;
function Sheet({ open, defaultOpen, onOpenChange, ...props }: SheetProps) {
  const [isOpen, setOpen] = useControllableState({
    value: open,
    defaultValue: defaultOpen ?? false,
    onChange: onOpenChange,
  });
  return (
    <SheetContext.Provider value={{ close: () => setOpen(false), grab: null }}>
      <DialogPrimitive.Root open={isOpen} onOpenChange={setOpen} {...props} />
    </SheetContext.Provider>
  );
}
function SheetTrigger(props: ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger {...props} />;
}
function SheetClose(props: ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close {...props} />;
}
const sheetContentVariants = cva(
  'mosh-sheet mosh-ground mosh-scroll fixed z-(--mosh-z-modal) flex flex-col overflow-x-hidden overflow-y-auto overscroll-contain font-mosh-body shadow-mosh-sheet outline-none',
  {
    variants: {
      side: {
        right:
          'inset-y-0 right-0 h-dvh w-[calc(100vw-40px)] rounded-l-[28px] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]',
        left: 'inset-y-0 left-0 h-dvh w-[calc(100vw-40px)] rounded-r-[28px] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]',
        top: 'inset-x-0 top-0 max-h-[85dvh] w-full rounded-b-[28px] pt-[env(safe-area-inset-top)]',
        bottom:
          'inset-x-0 bottom-0 mx-auto max-h-[calc(100dvh-20px)] w-full rounded-t-[28px] pb-[env(safe-area-inset-bottom)]',
      },
      size: {
        sm: '',
        md: '',
        lg: '',
        full: '',
      },
    },
    compoundVariants: [
      { side: ['left', 'right'], size: 'sm', className: 'max-w-[360px]' },
      { side: ['left', 'right'], size: 'md', className: 'max-w-[420px]' },
      { side: ['left', 'right'], size: 'lg', className: 'max-w-[580px]' },
      { side: ['left', 'right'], size: 'full', className: 'w-screen max-w-none rounded-none' },
      { side: ['top', 'bottom'], size: 'sm', className: 'sm:max-w-[480px]' },
      { side: ['top', 'bottom'], size: 'md', className: 'sm:max-w-[680px]' },
      { side: ['top', 'bottom'], size: 'lg', className: 'sm:max-w-[960px]' },
      { side: ['top', 'bottom'], size: 'full', className: 'max-w-none' },
    ],
    defaultVariants: { side: 'right', size: 'md' },
  },
);
type SheetSide = NonNullable<VariantProps<typeof sheetContentVariants>['side']>;
type SheetContentProps = ComponentProps<typeof DialogPrimitive.Content> &
  Omit<VariantProps<typeof sheetContentVariants>, 'side'> & {
    side?: SheetSide | 'auto';
    ground?: Ground;
    showClose?: boolean;
    draggable?: boolean;
  };
function SheetContent({
  side = 'right',
  size,
  ground = 'ink',
  showClose = true,
  draggable = true,
  className,
  children,
  ref,
  ...props
}: SheetContentProps) {
  const { close } = useContext(SheetContext);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const narrow = useIsNarrow();
  const resolvedSide: SheetSide = side === 'auto' ? (narrow ? 'bottom' : 'right') : (side ?? 'right');
  const canDrag = resolvedSide === 'bottom' && draggable;
  const grab = useSheetDrag({ contentRef, onDismiss: close, disabled: !canDrag });
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="sheet-overlay"
        className="mosh-scrim fixed inset-0 z-(--mosh-z-modal) bg-mosh-ink/70 backdrop-blur-[3px]"
      />
      <DialogPrimitive.Content
        ref={composeRefs(contentRef, ref)}
        data-slot="sheet-content"
        data-side={resolvedSide}
        data-ground={ground}
        className={cn(sheetContentVariants({ side: resolvedSide, size }), className)}
        {...props}
      >
        <SheetContext.Provider value={{ close, grab: canDrag ? grab : null }}>
          {resolvedSide === 'bottom' ? (
            <div
              data-slot="sheet-handle"
              aria-hidden
              className={cn(
                'flex shrink-0 touch-none justify-center pb-1 pt-2.5',
                canDrag ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none',
              )}
              {...(canDrag ? grab : null)}
            >
              <span className="h-1.5 w-11 rounded-full bg-mosh-fg/20" />
            </div>
          ) : null}
          {children}
          {showClose ? (
            <DialogPrimitive.Close asChild>
              <IconButton
                aria-label="Close"
                variant="ghost"
                size="sm"
                className={cn(
                  'absolute right-3 sm:right-4',
                  resolvedSide === 'bottom' ? 'top-4' : 'top-[calc(env(safe-area-inset-top)+16px)]',
                )}
              >
                <X />
              </IconButton>
            </DialogPrimitive.Close>
          ) : null}
        </SheetContext.Provider>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
type SheetHeaderProps = ComponentProps<'div'> & {
  kicker?: ReactNode;
};
function SheetHeader({ kicker, className, children, ...props }: SheetHeaderProps) {
  const { grab } = useContext(SheetContext);
  return (
    <div
      data-slot="sheet-header"
      className={cn('shrink-0 px-6 pb-4 pr-14 pt-6', grab && 'touch-none pt-2', className)}
      {...(grab ?? null)}
      {...props}
    >
      {kicker ? <p className="mosh-kicker mb-2.5 text-[11px] text-mosh-accent-text">{kicker}</p> : null}
      {children}
    </div>
  );
}
function SheetTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="sheet-title"
      className={cn('mosh-display text-[26px] text-mosh-fg sm:text-[28px]', className)}
      {...props}
    />
  );
}
function SheetDescription({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="sheet-description"
      className={cn('mt-2 text-pretty text-[14px] leading-relaxed text-mosh-muted', className)}
      {...props}
    />
  );
}
function SheetBody({ className, ref, ...props }: ComponentProps<'div'>) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const edges = useScrollEdges(bodyRef);
  return (
    <div
      ref={composeRefs(bodyRef, ref)}
      data-slot="sheet-body"
      data-lenis-prevent
      data-edge-top={edges.top ? '' : undefined}
      data-edge-bottom={edges.bottom ? '' : undefined}
      className={cn(
        'mosh-dialog-body mosh-scroll min-h-[min(9rem,40dvh)] flex-1 overflow-y-auto overscroll-contain px-6 pb-4',
        className,
      )}
      {...props}
    />
  );
}
function SheetFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn(
        'flex shrink-0 items-center gap-2 border-t border-mosh-line px-6 pb-5 pt-4 [&>*]:flex-1',
        className,
      )}
      {...props}
    />
  );
}
export {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  sheetContentVariants,
};
export type { SheetContentProps, SheetHeaderProps, SheetProps };
