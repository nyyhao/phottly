'use client';
import { isValidElement, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { Info, TriangleAlert, X } from './icons';
import { cn } from './lib/cn';
import { Button } from './button';
import { Doodle } from './doodle';
import { IconButton } from './icon-button';
import { observeResize, supportsResizeObserver } from './lib/env';
import { useIsNarrow, useMounted } from './lib/hooks';
import { springs, usePrefersReducedMotion } from './lib/motion';
import type { Ground } from './lib/tokens';
import { Spinner } from './spinner';
export type ToastType = 'default' | 'success' | 'error' | 'warning' | 'info' | 'loading';
export type ToastOptions = {
  id?: string;
  description?: ReactNode;
  action?: {
    label: string;
    onClick: () => void;
  };
  duration?: number;
  icon?: ReactNode;
  dismissible?: boolean;
  toasterId?: string;
  onDismiss?: (id: string) => void;
};
type ToastRecord = ToastOptions & {
  id: string;
  type: ToastType;
  title: ReactNode;
  revision: number;
};
type ToastContent =
  | ReactNode
  | {
      title: ReactNode;
      description?: ReactNode;
      action?: ToastOptions['action'];
    };
const DEFAULT_DURATION: Record<ToastType, number> = {
  default: 5000,
  success: 5000,
  info: 5000,
  warning: 6500,
  error: 8000,
  loading: Number.POSITIVE_INFINITY,
};
let toasts: ToastRecord[] = [];
let counter = 0;
const listeners = new Set<() => void>();
const EMPTY: ToastRecord[] = [];
function emit() {
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function upsert(type: ToastType, title: ReactNode, options: ToastOptions = {}) {
  const id = options.id ?? `toast-${(counter += 1)}`;
  const existing = toasts.find((item) => item.id === id);
  if (existing) {
    toasts = toasts.map((item) =>
      item.id === id
        ? { ...item, ...options, id, type, title, duration: options.duration, revision: item.revision + 1 }
        : item,
    );
  } else {
    toasts = [{ ...options, id, type, title, revision: 0 }, ...toasts];
  }
  emit();
  return id;
}
function isContentObject(value: unknown): value is Exclude<ToastContent, ReactNode> {
  return typeof value === 'object' && value !== null && !isValidElement(value) && 'title' in value;
}
function fromContent(type: ToastType, content: ToastContent, options: ToastOptions) {
  if (isContentObject(content)) {
    return upsert(type, content.title, {
      ...options,
      description: content.description ?? options.description,
      action: content.action ?? options.action,
    });
  }
  return upsert(type, content, { ...options, description: options.description, action: options.action });
}
type ToastPromiseMessages<T> = {
  loading: ToastContent;
  success: ToastContent | ((value: T) => ToastContent);
  error: ToastContent | ((error: unknown) => ToastContent);
};
const toast = Object.assign((title: ReactNode, options?: ToastOptions) => upsert('default', title, options), {
  success: (title: ReactNode, options?: ToastOptions) => upsert('success', title, options),
  error: (title: ReactNode, options?: ToastOptions) => upsert('error', title, options),
  warning: (title: ReactNode, options?: ToastOptions) => upsert('warning', title, options),
  info: (title: ReactNode, options?: ToastOptions) => upsert('info', title, options),
  loading: (title: ReactNode, options?: ToastOptions) => upsert('loading', title, options),
  update: (
    id: string,
    patch: ToastOptions & {
      type?: ToastType;
      title?: ReactNode;
    },
  ) => {
    const current = toasts.find((item) => item.id === id);
    if (!current) return id;
    const { type = current.type, title = current.title, ...rest } = patch;
    return upsert(type, title, { ...current, ...rest, id });
  },
  dismiss: (id?: string) => {
    const removed = id ? toasts.filter((item) => item.id === id) : toasts;
    if (removed.length === 0) return;
    toasts = id ? toasts.filter((item) => item.id !== id) : [];
    emit();
    for (const item of removed) item.onDismiss?.(item.id);
  },
  promise: <T,>(
    promise: Promise<T> | (() => Promise<T>),
    messages: ToastPromiseMessages<T>,
    options: ToastOptions = {},
  ) => {
    const id = fromContent('loading', messages.loading, options);
    const running = typeof promise === 'function' ? promise() : promise;
    running.then(
      (value) =>
        fromContent(
          'success',
          typeof messages.success === 'function' ? messages.success(value) : messages.success,
          { ...options, id },
        ),
      (error: unknown) =>
        fromContent('error', typeof messages.error === 'function' ? messages.error(error) : messages.error, {
          ...options,
          id,
        }),
    );
    return running;
  },
});
export type ToasterPosition =
  'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
const POSITION_CLASS: Record<ToasterPosition, string> = {
  'top-left': 'left-5 top-5',
  'top-center': 'inset-x-0 mx-auto top-[max(12px,env(safe-area-inset-top))]',
  'top-right': 'right-5 top-5',
  'bottom-left': 'bottom-5 left-5',
  'bottom-center': 'inset-x-0 mx-auto bottom-[max(12px,env(safe-area-inset-bottom))]',
  'bottom-right': 'bottom-5 right-5',
};
const PEEK = 12;
const swipeOffsets = new Map<
  string,
  {
    x?: number;
    y?: number;
  }
>();
type ToasterProps = {
  id?: string;
  position?: ToasterPosition;
  mobilePosition?: ToasterPosition;
  max?: number;
  ground?: Ground;
  gap?: number;
  className?: string;
};
function Toaster({
  id,
  position = 'bottom-right',
  mobilePosition = 'top-center',
  max = 3,
  ground = 'paper',
  gap = 10,
  className,
}: ToasterProps) {
  const all = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => EMPTY,
  );
  const mounted = useMounted();
  const narrow = useIsNarrow();
  const reduce = usePrefersReducedMotion();
  const hidden = useSyncExternalStore(
    (notify) => {
      document.addEventListener('visibilitychange', notify);
      return () => document.removeEventListener('visibilitychange', notify);
    },
    () => document.visibilityState === 'hidden',
    () => false,
  );
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tapped, setTapped] = useState(false);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const listRef = useRef<HTMLOListElement | null>(null);
  const items = all.filter((item) => item.toasterId === id);
  const place = narrow ? mobilePosition : position;
  const fromTop = place.startsWith('top');
  const interacting = hovered || focused || tapped;
  const expanded = interacting && items.length > 1;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'F8') listRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (!tapped) return;
    const onPointer = (event: PointerEvent) => {
      if (!listRef.current?.contains(event.target as Node)) setTapped(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [tapped]);
  if (!mounted) return null;
  const front = heights[items[0]?.id ?? ''] ?? 72;
  const visibleCount = Math.min(items.length, max);
  const offsets: number[] = [];
  let total = 0;
  for (const item of items) {
    offsets.push(total);
    total += (heights[item.id] ?? front) + gap;
  }
  const stackHeight =
    items.length === 0 ? 0 : expanded ? Math.max(0, total - gap) : front + PEEK * Math.max(0, visibleCount - 1);
  const latestPolite = items.find((item) => item.type !== 'error');
  const latestAlert = items.find((item) => item.type === 'error');
  const speak = (item?: ToastRecord) =>
    item ? [item.title, item.description].filter((part) => typeof part === 'string').join('. ') : '';
  return createPortal(
    <section aria-label="Notifications (F8)" data-slot="toaster" className="pointer-events-none">
      <ol
        ref={listRef}
        tabIndex={-1}
        onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setHovered(false)}
        onPointerDown={(event) => {
          if (event.pointerType !== 'mouse' && items.length > 1 && !tapped) setTapped(true);
        }}
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
        }}
        className={cn(
          'pointer-events-auto fixed z-(--mosh-z-toast) w-[min(380px,calc(100vw-24px))] outline-none transition-[height] duration-220 ease-mosh-out',
          POSITION_CLASS[place],
          className,
        )}
        style={{ height: stackHeight }}
      >
        <AnimatePresence initial={false}>
          {items.map((item, index) => {
            const behind = index > 0 && !expanded;
            const y = expanded ? offsets[index] : index * PEEK;
            return (
              <ToastItem
                key={item.id}
                item={item}
                ground={ground}
                fromTop={fromTop}
                y={fromTop ? y : -y}
                scale={expanded ? 1 : Math.max(0.82, 1 - index * 0.055)}
                visible={index < max}
                behind={behind}
                clampHeight={behind ? front : undefined}
                zIndex={items.length - index}
                paused={interacting || hidden || index >= max}
                reduce={reduce}
                axis={narrow ? 'y' : 'x'}
                onHeight={(height) =>
                  setHeights((prev) => (prev[item.id] === height ? prev : { ...prev, [item.id]: height }))
                }
              />
            );
          })}
        </AnimatePresence>
      </ol>
      <div aria-live="polite" aria-atomic className="sr-only">
        {speak(latestPolite)}
      </div>
      <div aria-live="assertive" aria-atomic className="sr-only">
        {speak(latestAlert)}
      </div>
    </section>,
    document.body,
  );
}
function ToastIcon({ type, icon }: { type: ToastType; icon?: ReactNode }) {
  if (icon) {
    return (
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mosh-fg/8 [&_svg]:size-[18px]">
        {icon}
      </span>
    );
  }
  switch (type) {
    case 'success':
      return (
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mosh-pink text-mosh-ink">
          <Doodle kind="check" draw="mount" drawDuration={420} stroke={3.2} className="size-[15px]" />
        </span>
      );
    case 'error':
      return (
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mosh-danger text-mosh-danger-fg">
          <X className="size-[18px]" />
        </span>
      );
    case 'warning':
      return (
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mosh-amber text-mosh-ink">
          <TriangleAlert className="size-[17px]" />
        </span>
      );
    case 'info':
      return (
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mosh-ink text-white">
          <Info className="size-[18px]" />
        </span>
      );
    case 'loading':
      return (
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mosh-fg/8">
          <Spinner variant="heart" size="md" className="text-mosh-pink" />
        </span>
      );
    default:
      return null;
  }
}
type ToastItemProps = {
  item: ToastRecord;
  ground: Ground;
  fromTop: boolean;
  y: number;
  scale: number;
  visible: boolean;
  behind: boolean;
  clampHeight?: number;
  zIndex: number;
  paused: boolean;
  reduce: boolean;
  axis: 'x' | 'y';
  onHeight: (height: number) => void;
};
function ToastItem({
  item,
  ground,
  fromTop,
  y,
  scale,
  visible,
  behind,
  clampHeight,
  zIndex,
  paused,
  reduce,
  axis,
  onHeight,
}: ToastItemProps) {
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [hovering, setHovering] = useState(false);
  const dismissible = item.dismissible !== false;
  const duration = item.duration ?? DEFAULT_DURATION[item.type];
  useDismissTimer(item.id, duration, item.revision, paused || hovering);
  const onHeightRef = useRef(onHeight);
  useEffect(() => {
    onHeightRef.current = onHeight;
  });
  useEffect(() => {
    const node = contentRef.current;
    if (!node) return;
    if (!supportsResizeObserver()) onHeightRef.current(node.offsetHeight);
    return observeResize(node, ([entry]) =>
      onHeightRef.current(Math.round(entry.borderBoxSize?.[0]?.blockSize ?? node.offsetHeight)),
    );
  }, []);
  const onDragEnd = (_event: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
    if (axis === 'x') {
      if (Math.abs(info.offset.x) > 90 || Math.abs(info.velocity.x) > 650) {
        swipeOffsets.set(item.id, { x: Math.sign(info.offset.x || info.velocity.x) * 440 });
        toast.dismiss(item.id);
      }
      return;
    }
    const outward = fromTop ? -1 : 1;
    if (info.offset.y * outward > 40 || info.velocity.y * outward > 500) {
      swipeOffsets.set(item.id, { y: outward * 180 });
      toast.dismiss(item.id);
    }
  };
  return (
    <motion.li
      data-slot="toast"
      data-type={item.type}
      className={cn(
        'absolute inset-x-0 list-none',
        fromTop ? 'top-0 origin-bottom' : 'bottom-0 origin-top',
        !visible && 'pointer-events-none',
      )}
      style={{ zIndex, height: clampHeight, overflow: clampHeight ? 'hidden' : undefined, borderRadius: 22 }}
      variants={{
        exit: () => {
          const swipe = swipeOffsets.get(item.id);
          swipeOffsets.delete(item.id);
          return reduce
            ? { opacity: 0, transition: { duration: 0.15 } }
            : {
                opacity: 0,
                x: swipe?.x ?? 0,
                y: swipe?.y ?? y + (fromTop ? -16 : 16),
                scale: swipe ? scale : 0.94,
                transition: { duration: 0.22, ease: [0.6, 0, 0.8, 0.3] },
              };
        },
      }}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: fromTop ? -48 : 48, scale: 0.94 }}
      animate={{ opacity: visible ? 1 : 0, y, scale: reduce ? 1 : scale }}
      exit="exit"
      transition={reduce ? { duration: 0.15 } : springs.pop}
      drag={dismissible && !reduce ? axis : false}
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      dragElastic={axis === 'x' ? 0.75 : fromTop ? { top: 0.75, bottom: 0.08 } : { top: 0.08, bottom: 0.75 }}
      dragSnapToOrigin
      onDragEnd={onDragEnd}
      onPointerEnter={() => setHovering(true)}
      onPointerLeave={() => setHovering(false)}
    >
      <div
        ref={contentRef}
        data-ground={ground}
        className={cn(
          'mosh-ground relative flex w-full items-start gap-3 rounded-[22px] p-3.5 font-mosh-body shadow-mosh-float ring-1 ring-inset ring-mosh-raised-line transition-opacity duration-200',
          dismissible ? 'pr-12' : 'pr-4',
        )}
      >
        <div
          className={cn(
            'flex min-w-0 flex-1 items-start gap-3 transition-opacity duration-200',
            behind && 'opacity-0',
          )}
        >
          <ToastIcon type={item.type} icon={item.icon} />
          <div className="min-w-0 flex-1 self-center py-0.5">
            <p className="text-pretty text-[14.5px] font-extrabold leading-snug text-mosh-fg">{item.title}</p>
            {item.description ? (
              <p className="mt-0.5 text-pretty text-[13px] leading-snug text-mosh-muted">{item.description}</p>
            ) : null}
          </div>
          {item.action ? (
            <Button
              size="sm"
              className="shrink-0 self-center"
              onClick={() => {
                item.action?.onClick();
                toast.dismiss(item.id);
              }}
            >
              {item.action.label}
            </Button>
          ) : null}
        </div>
        {dismissible ? (
          <IconButton
            aria-label="Dismiss notification"
            variant="ghost"
            size="sm"
            className={cn(
              'absolute right-1.5 top-1.5 after:absolute after:-inset-1 after:content-[""]',
              behind && 'opacity-0',
            )}
            onClick={() => toast.dismiss(item.id)}
          >
            <X />
          </IconButton>
        ) : null}
      </div>
    </motion.li>
  );
}
function useDismissTimer(id: string, duration: number, revision: number, paused: boolean) {
  const remaining = useRef(duration);
  const startedAt = useRef(0);
  useEffect(() => {
    remaining.current = duration;
  }, [duration, revision]);
  useEffect(() => {
    if (paused || !Number.isFinite(remaining.current)) return;
    startedAt.current = Date.now();
    const timer = window.setTimeout(() => toast.dismiss(id), Math.max(0, remaining.current));
    return () => {
      window.clearTimeout(timer);
      remaining.current -= Date.now() - startedAt.current;
    };
  }, [id, paused, duration, revision]);
}
export { Toaster, toast };
export type { ToasterProps, ToastContent, ToastPromiseMessages };
