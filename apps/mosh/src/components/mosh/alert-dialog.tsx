'use client';
import {
  createContext,
  useContext,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Info, TriangleAlert } from './icons';
import { cn } from './lib/cn';
import { Button, type ButtonProps } from './button';
import { useControllableState } from './lib/hooks';
import type { Ground } from './lib/tokens';
type AlertDialogContextValue = {
  close: () => void;
  cancelRef: RefObject<HTMLButtonElement | null>;
  tone: 'danger' | 'neutral';
  phrase: string | null;
  typed: string;
  setTyped: (value: string) => void;
};
const AlertDialogContext = createContext<AlertDialogContextValue | null>(null);
function useAlertDialog(part: string) {
  const context = useContext(AlertDialogContext);
  if (!context) throw new Error(`${part} must be used inside <AlertDialog>`);
  return context;
}
type AlertDialogProps = Omit<ComponentProps<typeof DialogPrimitive.Root>, 'modal'> & {
  tone?: 'danger' | 'neutral';
  confirmPhrase?: string;
};
function AlertDialog({
  open,
  defaultOpen,
  onOpenChange,
  tone = 'danger',
  confirmPhrase,
  children,
  ...props
}: AlertDialogProps) {
  const [isOpen, setOpen] = useControllableState({
    value: open,
    defaultValue: defaultOpen ?? false,
    onChange: onOpenChange,
  });
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const [typed, setTyped] = useState('');
  const changeOpen = (next: boolean) => {
    if (!next) setTyped('');
    setOpen(next);
  };
  return (
    <AlertDialogContext.Provider
      value={{ close: () => changeOpen(false), cancelRef, tone, phrase: confirmPhrase ?? null, typed, setTyped }}
    >
      <DialogPrimitive.Root open={isOpen} onOpenChange={changeOpen} modal {...props}>
        {children}
      </DialogPrimitive.Root>
    </AlertDialogContext.Provider>
  );
}
function AlertDialogTrigger(props: ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger {...props} />;
}
type AlertDialogContentProps = ComponentProps<typeof DialogPrimitive.Content> & {
  ground?: Ground;
  icon?: ReactNode | null;
};
function AlertDialogContent({
  ground = 'ink',
  icon,
  className,
  children,
  onOpenAutoFocus,
  ...props
}: AlertDialogContentProps) {
  const { cancelRef, tone } = useAlertDialog('AlertDialogContent');
  const glyph = icon === undefined ? tone === 'danger' ? <TriangleAlert /> : <Info /> : icon;
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="mosh-scrim fixed inset-0 z-(--mosh-z-modal) bg-mosh-ink/70 backdrop-blur-[3px]" />
      <DialogPrimitive.Content
        role="alertdialog"
        data-slot="alert-dialog-content"
        data-ground={ground}
        data-lenis-prevent
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          onOpenAutoFocus?.(event);
          if (event.defaultPrevented) return;
          event.preventDefault();
          cancelRef.current?.focus();
        }}
        className={cn(
          'mosh-dialog mosh-ground mosh-scroll fixed z-(--mosh-z-modal) flex flex-col overflow-y-auto overscroll-contain font-mosh-body shadow-mosh-sheet outline-none',
          'inset-x-0 bottom-0 max-h-[calc(100dvh-20px)] w-full rounded-t-[28px] px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-6',
          'sm:inset-0 sm:m-auto sm:h-fit sm:max-h-[calc(100dvh-48px)] sm:w-[calc(100%-48px)] sm:max-w-[440px] sm:rounded-[28px] sm:p-7',
          className,
        )}
        {...props}
      >
        {glyph ? (
          <span
            aria-hidden
            className={cn(
              'mb-5 grid size-12 shrink-0 place-items-center rounded-full [&_svg]:size-[22px] [&_svg]:stroke-[2.4]',
              tone === 'danger' ? 'bg-mosh-danger text-mosh-danger-fg' : 'bg-mosh-fg/10 text-mosh-fg',
            )}
          >
            {glyph}
          </span>
        ) : null}
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
function AlertDialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn('mosh-display text-balance text-[28px] text-mosh-fg sm:text-[30px]', className)}
      {...props}
    />
  );
}
function AlertDialogDescription({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn('mt-3 text-pretty text-[14.5px] leading-relaxed text-mosh-muted', className)}
      {...props}
    />
  );
}
function AlertDialogConfirmPhrase({ className }: { className?: string }) {
  const { typed, setTyped, phrase } = useAlertDialog('AlertDialogConfirmPhrase');
  const id = useId();
  if (!phrase) return null;
  const matches = typed.trim() === phrase;
  return (
    <div data-slot="alert-dialog-confirm-phrase" className={cn('mt-5', className)}>
      <label htmlFor={id} className="block text-[13px] font-bold text-mosh-fg">
        Type <span className="rounded-md bg-mosh-fg/10 px-1.5 py-0.5 font-mono text-[12.5px]">{phrase}</span> to
        confirm
      </label>
      <input
        id={id}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        aria-invalid={typed.length > 0 && !matches ? true : undefined}
        className={cn(
          'mt-2 h-12 w-full rounded-[16px] bg-mosh-field px-4 font-mono text-[15px] font-semibold text-mosh-fg ring-1 ring-inset ring-mosh-field-line transition-[box-shadow,background-color] duration-160 placeholder:text-mosh-faint',
          'hover:bg-mosh-field-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-mosh-focus',
          matches && 'ring-2 ring-mosh-focus',
        )}
        placeholder={phrase}
      />
    </div>
  );
}
function AlertDialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn('mt-7 flex flex-col gap-2 sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto', className)}
      {...props}
    />
  );
}
function AlertDialogCancel({ children = 'Cancel', variant = 'soft', onClick, ...props }: ButtonProps) {
  const { cancelRef, close } = useAlertDialog('AlertDialogCancel');
  return (
    <Button
      ref={cancelRef}
      variant={variant}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) close();
      }}
      {...props}
    >
      {children}
    </Button>
  );
}
type AlertDialogActionProps = Omit<ButtonProps, 'onClick'> & {
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  onConfirm?: () => unknown;
};
function AlertDialogAction({ onConfirm, onClick, loading, disabled, variant, ...props }: AlertDialogActionProps) {
  const { close, tone, phrase, typed } = useAlertDialog('AlertDialogAction');
  const [pending, setPending] = useState(false);
  const locked = phrase !== null && typed.trim() !== phrase;
  const run = async (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (!onConfirm) {
      close();
      return;
    }
    setPending(true);
    try {
      await onConfirm();
      close();
    } catch {
    } finally {
      setPending(false);
    }
  };
  return (
    <Button
      variant={variant ?? (tone === 'danger' ? 'danger' : 'primary')}
      loading={loading || pending}
      disabled={disabled || locked}
      onClick={run}
      {...props}
    />
  );
}
export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogConfirmPhrase,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
};
export type { AlertDialogActionProps, AlertDialogContentProps, AlertDialogProps };
