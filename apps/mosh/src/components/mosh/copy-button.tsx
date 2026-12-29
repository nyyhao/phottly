'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy, X } from './icons';
import { cn } from './lib/cn';
import { Button } from './button';
import { IconButton } from './icon-button';
type CopyState = 'idle' | 'copied' | 'error';
async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {}
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    Object.assign(area.style, { position: 'fixed', top: '0', left: '-9999px', opacity: '0' });
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  } catch {
    return false;
  }
}
const ICON_SIZE = {
  xs: 'size-3.5',
  sm: 'size-4',
  md: 'size-[18px]',
  lg: 'size-[22px]',
  xl: 'size-[22px]',
} as const;
type CopyButtonProps = {
  value: string | (() => string);
  label?: string;
  copiedLabel?: ReactNode;
  iconOnly?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'soft' | 'ghost' | 'overlay';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  timeout?: number;
  onCopy?: (value: string) => void;
  disabled?: boolean;
  className?: string;
};
function CopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  iconOnly = false,
  variant = 'soft',
  size = 'md',
  timeout = 1600,
  onCopy,
  disabled,
  className,
}: CopyButtonProps) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );
  const copy = async () => {
    const text = typeof value === 'function' ? value() : value;
    const ok = await writeClipboard(text);
    setState(ok ? 'copied' : 'error');
    if (ok) onCopy?.(text);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), ok ? timeout : timeout + 1400);
  };
  const icon = (
    <span
      aria-hidden
      data-slot="copy-button-icon"
      className={cn(
        'relative grid shrink-0 place-items-center [&>svg]:[grid-area:1/1] [&>svg]:size-full [&>svg]:transition-[scale,opacity,rotate] [&>svg]:duration-220 [&>svg]:ease-mosh-pop',
        iconOnly ? ICON_SIZE[size] : 'size-[1.2em]',
      )}
    >
      <Copy className={state === 'idle' ? 'scale-100 opacity-100' : '-rotate-45 scale-50 opacity-0'} />
      <Check className={state === 'copied' ? 'rotate-0 scale-100 opacity-100' : 'rotate-45 scale-50 opacity-0'} />
      <X className={state === 'error' ? 'rotate-0 scale-100 opacity-100' : 'rotate-45 scale-50 opacity-0'} />
    </span>
  );
  const announcement =
    state === 'copied'
      ? 'Copied to the clipboard'
      : state === 'error'
        ? 'Couldn’t copy. Select the text and copy it yourself.'
        : '';
  return (
    <>
      {iconOnly ? (
        <IconButton
          aria-label={label}
          data-copy-state={state}
          variant={
            variant === 'secondary' ||
            variant === 'primary' ||
            variant === 'outline' ||
            variant === 'overlay' ||
            variant === 'ghost'
              ? variant
              : 'soft'
          }
          size={size === 'xl' ? 'lg' : size}
          disabled={disabled}
          onClick={copy}
          title={state === 'error' ? 'The browser blocked the clipboard' : undefined}
          className={className}
        >
          {icon}
        </IconButton>
      ) : (
        <Button
          data-copy-state={state}
          variant={variant === 'overlay' ? 'soft' : variant}
          size={size}
          disabled={disabled}
          onClick={copy}
          title={state === 'error' ? 'The browser blocked the clipboard' : undefined}
          className={className}
        >
          {icon}

          <span className="grid">
            <span className={cn('[grid-area:1/1]', state === 'copied' && 'invisible')}>{label}</span>
            <span className={cn('[grid-area:1/1]', state !== 'copied' && 'invisible')}>{copiedLabel}</span>
          </span>
        </Button>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </>
  );
}
export { CopyButton };
export type { CopyButtonProps };
