'use client';
import {
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Eye, EyeOff } from './icons';
import { cn } from './lib/cn';
import { useFieldControl } from './field';
import { IconButton } from './icon-button';
import { composeRefs } from './lib/hooks';
import { fieldInset, fieldNativeInput, fieldSurfaceVariants, type FieldSize } from './lib/forms-styles';
type InputProps = Omit<ComponentProps<'input'>, 'size'> & {
  size?: FieldSize;
  leading?: ReactNode;
  trailing?: ReactNode;
  inputClassName?: string;
};
function Affix({ children, side }: { children: ReactNode; side: 'leading' | 'trailing' }) {
  return (
    <span
      data-slot="input-affix"
      data-side={side}
      className={cn(
        'flex shrink-0 items-center text-mosh-faint',
        typeof children === 'string' && 'select-none text-[0.88em] font-bold tabular-nums',
      )}
    >
      {children}
    </span>
  );
}
function Input({
  size = 'md',
  leading,
  trailing,
  className,
  inputClassName,
  type = 'text',
  ref,
  id,
  disabled: disabledProp,
  required: requiredProp,
  readOnly,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  ...props
}: InputProps) {
  const { invalid, disabled, required, controlProps } = useFieldControl({
    id,
    disabled: disabledProp,
    required: requiredProp,
    'aria-describedby': describedBy,
    'aria-invalid': ariaInvalid,
  });
  const [revealed, setRevealed] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const setRefs = useMemo(() => composeRefs(inputRef, ref), [ref]);
  const isPassword = type === 'password';
  const focusFromShell = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('input, button, a, [role="button"]')) return;
    event.preventDefault();
    inputRef.current?.focus();
  };
  return (
    <div
      data-slot="input"
      data-size={size}
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      data-readonly={readOnly || undefined}
      onPointerDown={focusFromShell}
      className={cn(
        fieldSurfaceVariants({ size }),
        fieldInset[size],
        'cursor-text items-center data-[readonly=true]:bg-mosh-fg/4 data-[readonly=true]:hover:bg-mosh-fg/4',
        isPassword && 'pr-1.5',
        className,
      )}
    >
      {leading != null ? <Affix side="leading">{leading}</Affix> : null}
      <input
        ref={setRefs}
        type={isPassword && revealed ? 'text' : type}
        disabled={disabled}
        required={required}
        readOnly={readOnly}
        {...props}
        {...controlProps}
        className={cn(fieldNativeInput, inputClassName)}
      />
      {trailing != null ? <Affix side="trailing">{trailing}</Affix> : null}
      {isPassword ? (
        <IconButton
          variant="ghost"
          size="xs"
          aria-label={revealed ? 'Hide password' : 'Show password'}
          aria-pressed={revealed}
          disabled={disabled}
          onClick={() => setRevealed((value) => !value)}
          className="shrink-0 aria-pressed:bg-transparent aria-pressed:text-mosh-fg"
        >
          {revealed ? <EyeOff /> : <Eye />}
        </IconButton>
      ) : null}
    </div>
  );
}
export { Input };
export type { InputProps };
