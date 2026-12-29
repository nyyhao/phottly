'use client';
import { createContext, useContext, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Check, CircleAlert, Info, Megaphone, TriangleAlert, X } from './icons';
import { cn } from './lib/cn';
import { IconButton } from './icon-button';
type AlertVariant = 'info' | 'success' | 'warn' | 'danger' | 'promo';
const AlertContext = createContext<AlertVariant>('info');
const alertVariants = cva(
  [
    '@container/alert relative flex w-full items-start gap-3 rounded-mosh-lg p-4 text-left text-mosh-fg',
    'transition-[opacity,scale] duration-160 ease-mosh-in data-[state=closing]:scale-[0.98] data-[state=closing]:opacity-0',
  ],
  {
    variants: {
      variant: {
        info: 'bg-mosh-raised ring-1 ring-inset ring-mosh-raised-line',
        success: 'bg-mosh-accent-soft',
        warn: 'bg-mosh-warn-soft',
        danger: 'bg-mosh-danger-soft',
        promo: 'items-center bg-mosh-blush py-2.5 pl-4 pr-2.5 text-mosh-ink',
      },
    },
    defaultVariants: { variant: 'info' },
  },
);
type AlertProps = ComponentProps<'div'> &
  VariantProps<typeof alertVariants> & {
    urgent?: boolean;
    dismissible?: boolean;
    onDismiss?: () => void;
  };
function Alert({ variant, urgent, dismissible = false, onDismiss, className, children, ...props }: AlertProps) {
  const resolved: AlertVariant = variant ?? 'info';
  const [state, setState] = useState<'open' | 'closing' | 'closed'>('open');
  const timer = useRef<number | null>(null);
  if (state === 'closed') return null;
  const dismiss = () => {
    setState('closing');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setState('closed');
      onDismiss?.();
    }, 170);
  };
  const role = (urgent ?? resolved === 'danger') ? 'alert' : 'status';
  return (
    <AlertContext.Provider value={resolved}>
      <div
        data-slot="alert"
        data-variant={resolved}
        data-state={state}
        role={role}
        data-ground={resolved === 'promo' ? 'paper' : undefined}
        className={cn(
          alertVariants({ variant: resolved }),
          dismissible && resolved !== 'promo' && 'pr-12',
          className,
        )}
        {...props}
      >
        {children}
        {dismissible ? (
          <IconButton
            aria-label="Dismiss"
            variant="ghost"
            size="xs"
            onClick={dismiss}
            className={cn(resolved === 'promo' ? 'relative shrink-0 self-center' : 'absolute right-2.5 top-2.5')}
          >
            <X />
          </IconButton>
        ) : null}
      </div>
    </AlertContext.Provider>
  );
}
const ICON_BY_VARIANT: Record<AlertVariant, ReactNode> = {
  info: <Info />,
  success: <Check />,
  warn: <TriangleAlert />,
  danger: <CircleAlert />,
  promo: <Megaphone />,
};
const iconDisc: Record<AlertVariant, string> = {
  info: 'bg-mosh-fg/10 text-mosh-fg',
  success: 'bg-mosh-primary text-mosh-primary-fg',
  warn: 'bg-mosh-warn-text text-mosh-bg',
  danger: 'bg-mosh-danger text-mosh-danger-fg',
  promo: 'bg-mosh-ink text-mosh-pink',
};
function AlertIcon({ className, children, ...props }: ComponentProps<'span'>) {
  const variant = useContext(AlertContext);
  return (
    <span
      data-slot="alert-icon"
      aria-hidden
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-full [&_svg]:size-4 [&_svg:not([data-slot])]:stroke-[2.6]',
        variant === 'promo' && 'size-7 [&_svg]:size-3.5',
        iconDisc[variant],
        className,
      )}
      {...props}
    >
      {children ?? ICON_BY_VARIANT[variant]}
    </span>
  );
}
function AlertContent({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="alert-content" className={cn('min-w-0 flex-1 pt-[5px]', className)} {...props} />;
}
function AlertTitle({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p data-slot="alert-title" className={cn('text-[14.5px] font-extrabold leading-snug', className)} {...props} />
  );
}
function AlertDescription({ className, ...props }: ComponentProps<'p'>) {
  const variant = useContext(AlertContext);
  return (
    <p
      data-slot="alert-description"
      className={cn(
        'text-[13.5px] leading-snug [[data-slot=alert-title]+&]:mt-1',
        variant === 'promo' ? 'font-bold text-mosh-ink' : 'text-mosh-muted',
        className,
      )}
      {...props}
    />
  );
}
function AlertActions({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-actions"
      className={cn(
        'flex flex-wrap items-center gap-2 [[data-slot=alert-content]_&]:mt-3 [[data-slot=alert]>&]:shrink-0 [[data-slot=alert]>&]:self-center',
        className,
      )}
      {...props}
    />
  );
}
export { Alert, AlertActions, AlertContent, AlertDescription, AlertIcon, AlertTitle, alertVariants };
export type { AlertProps };
