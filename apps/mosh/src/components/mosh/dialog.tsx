'use client';
import { createContext, useContext, useRef, type ComponentProps, type ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from './icons';
import { cn } from './lib/cn';
import { IconButton } from './icon-button';
import { composeRefs, useControllableState, useScrollEdges } from './lib/hooks';
import { useSheetDrag } from './lib/overlays-drag';
import type { Ground } from './lib/tokens';
const NARROW = '(max-width: 639.98px)';
type DialogContextValue = {
  close: () => void;
  grab: ReturnType<typeof useSheetDrag> | null;
};
const DialogContext = createContext<DialogContextValue>({ close: () => {}, grab: null });
type DialogProps = ComponentProps<typeof DialogPrimitive.Root>;
function Dialog({ open, defaultOpen, onOpenChange, ...props }: DialogProps) {
  const [isOpen, setOpen] = useControllableState({
    value: open,
    defaultValue: defaultOpen ?? false,
    onChange: onOpenChange,
  });
  return (
    <DialogContext.Provider value={{ close: () => setOpen(false), grab: null }}>
      <DialogPrimitive.Root open={isOpen} onOpenChange={setOpen} {...props} />
    </DialogContext.Provider>
  );
}
function DialogTrigger(props: ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger {...props} />;
}
function DialogClose(props: ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close {...props} />;
}
function DialogOverlay({ className, ...props }: ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn('mosh-scrim fixed inset-0 z-(--mosh-z-modal) bg-mosh-ink/70 backdrop-blur-[3px]', className)}
      {...props}
    />
  );
}
const dialogContentVariants = cva(
  [
    'mosh-dialog mosh-ground mosh-scroll fixed z-(--mosh-z-modal) flex flex-col overflow-x-hidden overflow-y-auto overscroll-contain font-mosh-body shadow-mosh-sheet outline-none',
    'inset-x-0 bottom-0 max-h-[calc(100dvh-20px)] w-full rounded-t-[28px] pb-[env(safe-area-inset-bottom)]',
    'sm:inset-0 sm:m-auto sm:h-fit sm:max-h-[calc(100dvh-48px)] sm:w-[calc(100%-48px)] sm:rounded-[28px] sm:pb-0',
  ],
  {
    variants: {
      size: {
        sm: 'sm:max-w-[420px]',
        md: 'sm:max-w-[560px]',
        lg: 'sm:max-w-[760px]',
      },
    },
    defaultVariants: { size: 'md' },
  },
);
type DialogContentProps = ComponentProps<typeof DialogPrimitive.Content> &
  VariantProps<typeof dialogContentVariants> & {
    ground?: Ground;
    showClose?: boolean;
    draggable?: boolean;
  };
function DialogContent({
  className,
  size,
  ground = 'ink',
  showClose = true,
  draggable = true,
  children,
  ref,
  ...props
}: DialogContentProps) {
  const { close } = useContext(DialogContext);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const grab = useSheetDrag({ contentRef, onDismiss: close, when: NARROW, disabled: !draggable });
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={composeRefs(contentRef, ref)}
        data-slot="dialog-content"
        data-ground={ground}
        className={cn(dialogContentVariants({ size }), className)}
        {...props}
      >
        <DialogContext.Provider value={{ close, grab: draggable ? grab : null }}>
          <div
            data-slot="dialog-handle"
            aria-hidden
            className={cn(
              'flex shrink-0 touch-none justify-center pb-1 pt-2.5 sm:hidden',
              draggable ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none',
            )}
            {...(draggable ? grab : null)}
          >
            <span className="h-1.5 w-11 rounded-full bg-mosh-fg/20" />
          </div>
          {children}
          {showClose ? (
            <DialogPrimitive.Close asChild>
              <IconButton
                aria-label="Close"
                variant="ghost"
                size="sm"
                className="absolute right-3 top-4 sm:right-4 sm:top-4"
              >
                <X />
              </IconButton>
            </DialogPrimitive.Close>
          ) : null}
        </DialogContext.Provider>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
type DialogHeaderProps = ComponentProps<'div'> & {
  kicker?: ReactNode;
};
function DialogHeader({ kicker, className, children, ...props }: DialogHeaderProps) {
  const { grab } = useContext(DialogContext);
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        'shrink-0 px-6 pb-4 pr-14 pt-3 sm:px-7 sm:pb-5 sm:pr-16 sm:pt-7',
        grab && 'max-sm:touch-none',
        className,
      )}
      {...(grab ?? null)}
      {...props}
    >
      {kicker ? <p className="mosh-kicker mb-2.5 text-[11px] text-mosh-accent-text">{kicker}</p> : null}
      {children}
    </div>
  );
}
function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('mosh-display text-balance text-[28px] text-mosh-fg sm:text-[32px]', className)}
      {...props}
    />
  );
}
function DialogDescription({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('mt-2.5 max-w-[52ch] text-pretty text-[14.5px] leading-relaxed text-mosh-muted', className)}
      {...props}
    />
  );
}
function DialogBody({ className, ref, ...props }: ComponentProps<'div'>) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const edges = useScrollEdges(bodyRef);
  return (
    <div
      ref={composeRefs(bodyRef, ref)}
      data-slot="dialog-body"
      data-lenis-prevent
      data-edge-top={edges.top ? '' : undefined}
      data-edge-bottom={edges.bottom ? '' : undefined}
      className={cn(
        'mosh-dialog-body mosh-scroll min-h-[min(9rem,40dvh)] flex-1 overflow-y-auto overscroll-contain px-6 pb-2 sm:px-7',
        className,
      )}
      {...props}
    />
  );
}
function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        'flex shrink-0 flex-col gap-2 px-6 pb-5 pt-4 sm:flex-row sm:items-center sm:justify-end sm:px-7 sm:pb-7',
        '[&>*]:w-full sm:[&>*]:w-auto',
        className,
      )}
      {...props}
    />
  );
}
export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
  dialogContentVariants,
};
export type { DialogContentProps, DialogHeaderProps, DialogProps };
