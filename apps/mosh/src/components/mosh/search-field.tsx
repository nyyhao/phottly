'use client';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Search, X } from './icons';
import { cn } from './lib/cn';
import { useFieldControl } from './field';
import { Kbd, KbdGroup } from './kbd';
import { composeRefs } from './lib/hooks';
import { fieldInset, fieldNativeInput, fieldSurfaceVariants, type FieldSize } from './lib/forms-styles';
import { Spinner } from './spinner';
type SearchFieldProps = Omit<ComponentProps<'input'>, 'size' | 'type'> & {
  size?: FieldSize;
  onSearch?: (query: string) => void;
  onClear?: () => void;
  loading?: boolean;
  shortcut?: '/' | 'mod+k';
  bindShortcut?: boolean;
  inputClassName?: string;
};
const subscribeNoop = () => () => {};
const detectMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
function SearchField({
  size = 'md',
  onSearch,
  onClear,
  loading = false,
  shortcut,
  bindShortcut = true,
  className,
  inputClassName,
  placeholder = 'Search',
  ref,
  id,
  disabled: disabledProp,
  value,
  defaultValue,
  onChange,
  onKeyDown,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  ...props
}: SearchFieldProps) {
  const { invalid, disabled, controlProps } = useFieldControl({
    id,
    disabled: disabledProp,
    'aria-describedby': describedBy,
    'aria-invalid': ariaInvalid,
  });
  const inputRef = useRef<HTMLInputElement | null>(null);
  const setRefs = useMemo(() => composeRefs(inputRef, ref), [ref]);
  const [uncontrolled, setUncontrolled] = useState(() => String(defaultValue ?? ''));
  const text = value !== undefined ? String(value) : uncontrolled;
  const isMac = useSyncExternalStore(subscribeNoop, detectMac, () => true);
  useEffect(() => {
    if (!shortcut || !bindShortcut) return;
    const onWindowKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      const hit =
        shortcut === '/'
          ? event.key === '/' && !typing
          : (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      if (!hit) return;
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener('keydown', onWindowKey);
    return () => window.removeEventListener('keydown', onWindowKey);
  }, [shortcut, bindShortcut]);
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (value === undefined) setUncontrolled(event.target.value);
    onChange?.(event);
  };
  const clear = () => {
    const node = inputRef.current;
    if (!node) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(node, '');
    node.dispatchEvent(new Event('input', { bubbles: true }));
    onClear?.();
    node.focus();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === 'Enter') {
      onSearch?.(event.currentTarget.value);
    } else if (event.key === 'Escape' && event.currentTarget.value) {
      event.preventDefault();
      event.stopPropagation();
      clear();
    }
  };
  const focusFromShell = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('input, button')) return;
    event.preventDefault();
    inputRef.current?.focus();
  };
  return (
    <div
      data-slot="search-field"
      data-size={size}
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      onPointerDown={focusFromShell}
      className={cn(
        fieldSurfaceVariants({ size }),
        fieldInset[size],
        'group/search cursor-text items-center rounded-full',
        text ? 'pr-1.5' : null,
        className,
      )}
    >
      <span data-slot="search-affix" aria-hidden className="flex shrink-0 items-center text-mosh-faint">
        {loading ? <Spinner size={size === 'lg' ? 'md' : 'sm'} /> : <Search />}
      </span>
      <input
        ref={setRefs}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        disabled={disabled}
        value={value}
        defaultValue={defaultValue}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        {...props}
        {...controlProps}
        className={cn(fieldNativeInput, inputClassName)}
      />
      {text ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={clear}
          className="relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-full text-mosh-faint transition-[background-color,color,scale] duration-160 ease-mosh-pop after:absolute after:-inset-2 after:content-[''] hover:bg-mosh-fg/10 hover:text-mosh-fg active:scale-90 mosh-focus [&_svg]:size-4"
        >
          <X />
        </button>
      ) : shortcut ? (
        <KbdGroup aria-hidden className="shrink-0 transition-opacity group-focus-within/search:opacity-0">
          {shortcut === '/' ? (
            <Kbd>/</Kbd>
          ) : (
            <>
              <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd>
              <Kbd>K</Kbd>
            </>
          )}
        </KbdGroup>
      ) : null}
    </div>
  );
}
export { SearchField };
export type { SearchFieldProps };
