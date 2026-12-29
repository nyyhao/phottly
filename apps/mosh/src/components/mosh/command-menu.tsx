'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Search } from './icons';
import { cn } from './lib/cn';
import { Kbd, KbdGroup } from './kbd';
import { scrollIntoViewSafe } from './lib/env';
import { useControllableState } from './lib/hooks';
import type { Ground } from './lib/tokens';
import { Spinner } from './spinner';
export function commandScore(query: string, value: string, keywords: readonly string[] = []) {
  const q = query.trim().toLowerCase();
  if (!q) return 3;
  const label = value.toLowerCase();
  if (label.startsWith(q)) return 3;
  if (label.includes(q)) return 2;
  if (keywords.some((keyword) => keyword.toLowerCase().includes(q))) return 1;
  return 0;
}
type ItemRecord = {
  id: string;
  groupId: string | null;
  value: string;
  keywords: readonly string[];
  disabled: boolean;
  select: () => void;
};
function createCommandStore() {
  const items = new Map<string, ItemRecord>();
  const listeners = new Set<() => void>();
  let query = '';
  let active: string | null = null;
  let filter = true;
  let version = 0;
  const emit = () => {
    version += 1;
    listeners.forEach((listener) => listener());
  };
  const matches = (record: ItemRecord) => !filter || commandScore(query, record.value, record.keywords) > 0;
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getQuery: () => query,
    getActive: () => active,
    getVersion: () => version,
    getFilter: () => filter,
    setQuery(next: string) {
      if (next === query) return;
      query = next;
      emit();
    },
    setActive(next: string | null) {
      if (next === active) return;
      active = next;
      emit();
    },
    setFilter(next: boolean) {
      if (next === filter) return;
      filter = next;
      emit();
    },
    register(record: ItemRecord) {
      items.set(record.id, record);
      emit();
      return () => {
        items.delete(record.id);
        if (active === record.id) active = null;
        emit();
      };
    },
    visibleCount() {
      let count = 0;
      items.forEach((record) => {
        if (matches(record)) count += 1;
      });
      return count;
    },
    groupVisibleCount(groupId: string) {
      let count = 0;
      items.forEach((record) => {
        if (record.groupId === groupId && matches(record)) count += 1;
      });
      return count;
    },
    select(id: string) {
      const record = items.get(id);
      if (record && !record.disabled) record.select();
    },
  };
}
type CommandStore = ReturnType<typeof createCommandStore>;
const CommandContext = createContext<CommandStore | null>(null);
const GroupContext = createContext<string | null>(null);
const CommandMenuContext = createContext<{
  close: () => void;
} | null>(null);
function useCommandStore(part: string) {
  const store = useContext(CommandContext);
  if (!store) throw new Error(`${part} must be used inside <Command>`);
  return store;
}
type CommandProps = Omit<ComponentProps<'div'>, 'defaultValue' | 'onChange'> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  label?: string;
  shouldFilter?: boolean;
  loading?: boolean;
  inputEnd?: ReactNode;
  autoFocus?: boolean;
};
function Command({
  value,
  defaultValue = '',
  onValueChange,
  placeholder = 'Search…',
  label = 'Commands',
  shouldFilter = true,
  loading = false,
  inputEnd,
  autoFocus,
  className,
  children,
  ...props
}: CommandProps) {
  const [store] = useState(createCommandStore);
  const [query, setQuery] = useControllableState({ value, defaultValue, onChange: onValueChange });
  const listRef = useRef<HTMLDivElement | null>(null);
  const listId = useId();
  const lastQuery = useRef<string | null>(null);
  const version = useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion);
  const active = useSyncExternalStore(store.subscribe, store.getActive, store.getActive);
  const results = useSyncExternalStore(store.subscribe, store.visibleCount, () => 0);
  useLayoutEffect(() => {
    store.setFilter(shouldFilter);
    store.setQuery(query);
  }, [store, shouldFilter, query]);
  const orderedOptions = useCallback(() => {
    const list = listRef.current;
    if (!list) return [];
    const sections = Array.from(list.children);
    const sectionOf = (el: HTMLElement) => {
      let node: HTMLElement = el;
      while (node.parentElement && node.parentElement !== list) node = node.parentElement;
      return sections.indexOf(node);
    };
    return Array.from(list.querySelectorAll<HTMLElement>('[role="option"]:not([aria-disabled="true"])'))
      .map((el, index) => ({ el, index, section: sectionOf(el), order: Number(el.style.order || 0) }))
      .sort((a, b) => a.section - b.section || a.order - b.order || a.index - b.index)
      .map((entry) => entry.el);
  }, []);
  useLayoutEffect(() => {
    const ids = orderedOptions().map((el) => el.dataset.commandId ?? '');
    const current = store.getActive();
    if (lastQuery.current !== query || !current || !ids.includes(current)) {
      store.setActive(ids[0] ?? null);
    }
    lastQuery.current = query;
  }, [store, query, version, orderedOptions]);
  useEffect(() => {
    if (!active) return;
    const el = listRef.current?.querySelector(`[data-command-id="${CSS.escape(active)}"]`);
    scrollIntoViewSafe(el, { block: 'nearest' });
  }, [active]);
  const move = (to: 'next' | 'prev' | 'first' | 'last') => {
    const options = orderedOptions();
    if (!options.length) return;
    const index = options.findIndex((el) => el.dataset.commandId === store.getActive());
    const next =
      to === 'first'
        ? 0
        : to === 'last'
          ? options.length - 1
          : to === 'next'
            ? Math.min(options.length - 1, index + 1)
            : Math.max(0, index - 1);
    store.setActive(options[next].dataset.commandId ?? null);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const keys: Record<string, () => void> = {
      ArrowDown: () => move('next'),
      ArrowUp: () => move('prev'),
      Home: () => move('first'),
      End: () => move('last'),
      Enter: () => {
        const current = store.getActive();
        if (current) store.select(current);
      },
    };
    const action = keys[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };
  return (
    <CommandContext.Provider value={store}>
      <div data-slot="command" className={cn('flex min-h-0 flex-col font-mosh-body', className)} {...props}>
        <div className="flex shrink-0 items-center gap-3 border-b border-mosh-line px-4 sm:px-5">
          {loading ? (
            <Spinner size="md" className="text-mosh-accent-text" />
          ) : (
            <Search aria-hidden className="size-5 shrink-0 text-mosh-faint" />
          )}
          <input
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-autocomplete="list"
            aria-label={label}
            aria-activedescendant={active ?? undefined}
            autoFocus={autoFocus}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              store.setQuery(event.target.value);
              setQuery(event.target.value);
            }}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            className="h-14 min-w-0 flex-1 bg-transparent text-[16px] font-semibold text-mosh-fg placeholder:text-mosh-faint focus:outline-none sm:h-16 sm:text-[17px]"
          />
          {inputEnd}
        </div>
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          data-lenis-prevent
          className="mosh-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
        >
          {children}
        </div>
        <span aria-live="polite" className="sr-only">
          {query ? `${results} ${results === 1 ? 'result' : 'results'}` : ''}
        </span>
      </div>
    </CommandContext.Provider>
  );
}
type CommandGroupProps = ComponentProps<'div'> & {
  heading?: ReactNode;
};
function CommandGroup({ heading, className, children, ...props }: CommandGroupProps) {
  const store = useCommandStore('CommandGroup');
  const groupId = useId();
  const headingId = useId();
  const hidden = useSyncExternalStore(
    store.subscribe,
    () => store.getQuery() !== '' && store.getFilter() && store.groupVisibleCount(groupId) === 0,
    () => false,
  );
  return (
    <GroupContext.Provider value={groupId}>
      <div
        role="group"
        data-slot="command-group"
        aria-labelledby={heading ? headingId : undefined}
        hidden={hidden}
        className={cn('flex flex-col py-1', className)}
        {...props}
      >
        {heading ? (
          <div
            id={headingId}
            className="mosh-kicker px-3.5 pb-1.5 pt-2.5 text-[10px] text-mosh-faint"
            style={{ order: -1 }}
          >
            {heading}
          </div>
        ) : null}
        {children}
      </div>
    </GroupContext.Provider>
  );
}
function highlight(label: string, query: string) {
  const q = query.trim();
  if (!q) return label;
  const at = label.toLowerCase().indexOf(q.toLowerCase());
  if (at < 0) return label;
  return (
    <>
      {label.slice(0, at)}
      <mark className="bg-transparent text-inherit underline decoration-mosh-pink decoration-2 underline-offset-[3px]">
        {label.slice(at, at + q.length)}
      </mark>
      {label.slice(at + q.length)}
    </>
  );
}
type CommandItemProps = Omit<ComponentProps<'div'>, 'onSelect'> & {
  value?: string;
  keywords?: string[];
  icon?: ReactNode;
  hint?: ReactNode;
  shortcut?: string[];
  disabled?: boolean;
  onSelect?: () => void;
  keepOpen?: boolean;
};
function CommandItem({
  value,
  keywords,
  icon,
  hint,
  shortcut,
  disabled = false,
  onSelect,
  keepOpen = false,
  className,
  children,
  ...props
}: CommandItemProps) {
  const store = useCommandStore('CommandItem');
  const groupId = useContext(GroupContext);
  const menu = useContext(CommandMenuContext);
  const id = useId();
  const label = value ?? (typeof children === 'string' ? children : '');
  const keywordKey = JSON.stringify(keywords ?? []);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });
  const query = useSyncExternalStore(store.subscribe, store.getQuery, store.getQuery);
  const filtering = useSyncExternalStore(store.subscribe, store.getFilter, store.getFilter);
  const active = useSyncExternalStore(
    store.subscribe,
    () => store.getActive() === id,
    () => false,
  );
  useLayoutEffect(
    () =>
      store.register({
        id,
        groupId,
        value: label,
        keywords: JSON.parse(keywordKey) as string[],
        disabled,
        select: () => {
          onSelectRef.current?.();
          if (!keepOpen) menu?.close();
        },
      }),
    [store, id, groupId, label, keywordKey, disabled, keepOpen, menu],
  );
  const score = filtering ? commandScore(query, label, keywords ?? []) : 3;
  if (filtering && query.trim() && score === 0) return null;
  return (
    <div
      id={id}
      role="option"
      data-slot="command-item"
      data-command-id={id}
      data-active={active || undefined}
      aria-selected={active}
      aria-disabled={disabled || undefined}
      onPointerMove={() => {
        if (!disabled) store.setActive(id);
      }}
      onClick={() => store.select(id)}
      style={{ order: filtering && query.trim() ? 3 - score : undefined }}
      className={cn(
        'group/item flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-[14px] px-3 py-2 text-mosh-fg pointer-coarse:min-h-12',
        'data-[active]:bg-mosh-invert data-[active]:text-mosh-invert-fg',
        'aria-disabled:cursor-default aria-disabled:opacity-40',
        '[&_svg:not([data-slot])]:size-[18px] [&_svg:not([data-slot])]:shrink-0 [&_svg:not([data-slot])]:stroke-[2.2]',
        className,
      )}
      {...props}
    >
      {icon ? (
        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-mosh-fg/8 text-mosh-muted group-data-[active]/item:bg-mosh-invert-fg/15 group-data-[active]/item:text-mosh-invert-fg"
        >
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14.5px] font-bold leading-tight">
          {typeof children === 'string' ? highlight(children, query) : children}
        </span>
        {hint ? (
          <span className="mt-0.5 block truncate text-[12.5px] font-medium text-mosh-muted group-data-[active]/item:text-mosh-invert-fg/65">
            {hint}
          </span>
        ) : null}
      </span>
      {shortcut?.length ? (
        <KbdGroup className="shrink-0">
          {shortcut.map((key) => (
            <Kbd
              key={key}
              className="group-data-[active]/item:bg-mosh-invert-fg/15 group-data-[active]/item:text-mosh-invert-fg/80"
            >
              {key}
            </Kbd>
          ))}
        </KbdGroup>
      ) : null}
    </div>
  );
}
function CommandEmpty({ className, children, ...props }: ComponentProps<'div'>) {
  const store = useCommandStore('CommandEmpty');
  const show = useSyncExternalStore(
    store.subscribe,
    () => store.getQuery().trim() !== '' && store.visibleCount() === 0,
    () => false,
  );
  if (!show) return null;
  return (
    <div
      data-slot="command-empty"
      className={cn('px-4 py-10 text-center text-[14px] font-semibold text-mosh-faint', className)}
      {...props}
    >
      {children ?? 'No matches.'}
    </div>
  );
}
function CommandLoading({ className, children = 'Loading…', ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="command-loading"
      role="presentation"
      className={cn('flex items-center gap-3 px-3.5 py-3 text-[14px] font-semibold text-mosh-muted', className)}
      {...props}
    >
      <Spinner size="sm" className="text-mosh-accent-text" />
      {children}
    </div>
  );
}
function CommandSeparator({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      role="separator"
      data-slot="command-separator"
      className={cn('-mx-2 my-1 h-px bg-mosh-line', className)}
      {...props}
    />
  );
}
type CommandMenuProps = Omit<CommandProps, 'autoFocus'> & {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  ground?: Ground;
};
function CommandMenu({
  open,
  defaultOpen,
  onOpenChange,
  ground = 'paper',
  label = 'Command menu',
  className,
  ...commandProps
}: CommandMenuProps) {
  const [isOpen, setOpen] = useControllableState({
    value: open,
    defaultValue: defaultOpen ?? false,
    onChange: onOpenChange,
  });
  const close = useCallback(() => setOpen(false), [setOpen]);
  const menu = useMemo(() => ({ close }), [close]);
  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="mosh-scrim fixed inset-0 z-(--mosh-z-modal) bg-mosh-ink/70 backdrop-blur-[3px]" />
        <DialogPrimitive.Content
          data-slot="command-menu"
          data-ground={ground}
          aria-describedby={undefined}
          className={cn(
            'mosh-command mosh-ground fixed inset-x-0 top-[max(10dvh,12px)] z-(--mosh-z-modal) mx-auto flex max-h-[min(580px,78dvh)] w-[calc(100%-24px)] max-w-[620px] flex-col overflow-hidden rounded-[26px] shadow-mosh-sheet outline-none',
            className,
          )}
        >
          <DialogPrimitive.Title className="sr-only">{label}</DialogPrimitive.Title>
          <CommandMenuContext.Provider value={menu}>
            <Command
              label={label}
              inputEnd={
                <DialogPrimitive.Close
                  className="mosh-focus hidden rounded-[6px] sm:inline-flex"
                  aria-label="Close"
                >
                  <Kbd>esc</Kbd>
                </DialogPrimitive.Close>
              }
              className="max-h-full"
              {...commandProps}
            />
          </CommandMenuContext.Provider>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
function useCommandShortcut(
  onTrigger: () => void,
  {
    key = 'k',
    enabled = true,
  }: {
    key?: string;
    enabled?: boolean;
  } = {},
) {
  const handler = useRef(onTrigger);
  useEffect(() => {
    handler.current = onTrigger;
  });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === key.toLowerCase()) {
        event.preventDefault();
        handler.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [key, enabled]);
}
export {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandLoading,
  CommandMenu,
  CommandSeparator,
  useCommandShortcut,
};
export type { CommandItemProps, CommandMenuProps, CommandProps };
