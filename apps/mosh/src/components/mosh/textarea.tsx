'use client';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { cn } from './lib/cn';
import { useFieldControl } from './field';
import { composeRefs } from './lib/hooks';
import { fieldSurfaceVariants, type FieldSize } from './lib/forms-styles';
type TextareaProps = Omit<ComponentProps<'textarea'>, 'rows'> & {
  size?: FieldSize;
  minRows?: number;
  maxRows?: number;
  showCount?: boolean;
  warnAt?: number;
  footer?: ReactNode;
  textareaClassName?: string;
};
const PADDING: Record<FieldSize, string> = {
  sm: 'px-3 pt-2 pb-2 text-[13px] leading-[1.55] pointer-coarse:text-[16px]',
  md: 'px-4 pt-3 pb-3 text-[15px] leading-[1.6] pointer-coarse:text-[16px]',
  lg: 'px-4.5 pt-3.5 pb-3.5 text-[16px] leading-[1.6]',
};
function Textarea({
  size = 'md',
  minRows = 2,
  maxRows = 8,
  showCount = true,
  warnAt = 0.9,
  footer,
  className,
  textareaClassName,
  ref,
  id,
  disabled: disabledProp,
  required: requiredProp,
  maxLength,
  value,
  defaultValue,
  onChange,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  ...props
}: TextareaProps) {
  const { invalid, disabled, required, controlProps } = useFieldControl({
    id,
    disabled: disabledProp,
    required: requiredProp,
    'aria-describedby': describedBy,
    'aria-invalid': ariaInvalid,
  });
  const innerRef = useRef<HTMLTextAreaElement | null>(null);
  const setRefs = useMemo(() => composeRefs(innerRef, ref), [ref]);
  const [uncontrolledLength, setUncontrolledLength] = useState(() => String(defaultValue ?? '').length);
  const length = value !== undefined ? String(value).length : uncontrolledLength;
  const resize = useCallback(() => {
    const node = innerRef.current;
    if (!node) return;
    const style = window.getComputedStyle(node);
    const lineHeight = parseFloat(style.lineHeight) || 24;
    const chrome = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    node.style.height = 'auto';
    const min = minRows * lineHeight + chrome;
    const max = maxRows * lineHeight + chrome;
    const next = Math.min(Math.max(node.scrollHeight, min), max);
    node.style.height = `${next}px`;
    node.style.overflowY = node.scrollHeight > max + 1 ? 'auto' : 'hidden';
  }, [minRows, maxRows]);
  useLayoutEffect(() => {
    resize();
  }, [resize, value]);
  useEffect(() => {
    const node = innerRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    let width = node.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (node.offsetWidth === width) return;
      width = node.offsetWidth;
      resize();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [resize]);
  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    if (value === undefined) setUncontrolledLength(event.target.value.length);
    onChange?.(event);
    resize();
  };
  const counting = showCount && maxLength != null;
  const tone = !counting ? null : length >= maxLength ? 'danger' : length >= maxLength * warnAt ? 'warn' : 'idle';
  return (
    <div
      data-slot="textarea"
      data-size={size}
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      className={cn(
        fieldSurfaceVariants({ size }),
        'flex-col items-stretch',
        size === 'sm' ? 'rounded-[14px]' : size === 'md' ? 'rounded-[18px]' : 'rounded-[20px]',
        className,
      )}
    >
      <textarea
        ref={setRefs}
        rows={minRows}
        disabled={disabled}
        required={required}
        maxLength={maxLength}
        value={value}
        defaultValue={defaultValue}
        onChange={handleChange}
        {...props}
        {...controlProps}
        className={cn(
          'mosh-scroll block w-full resize-none bg-transparent font-medium text-mosh-fg outline-none placeholder:font-normal placeholder:text-mosh-faint disabled:cursor-not-allowed',
          PADDING[size],
          textareaClassName,
        )}
      />
      {footer || counting ? (
        <div
          className={cn('flex min-h-9 items-center justify-between gap-3 pb-2', size === 'sm' ? 'px-2' : 'px-3')}
        >
          <div className="flex min-w-0 items-center gap-2">{footer}</div>
          {counting ? (
            <span
              aria-live={tone === 'idle' ? 'off' : 'polite'}
              className={cn(
                'shrink-0 px-1 text-[11.5px] font-bold tabular-nums transition-colors',
                tone === 'danger'
                  ? 'text-mosh-danger-text'
                  : tone === 'warn'
                    ? 'text-mosh-warn-text'
                    : 'text-mosh-faint',
              )}
            >
              {length.toLocaleString('en-US')}/{maxLength.toLocaleString('en-US')}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
export { Textarea };
export type { TextareaProps };
