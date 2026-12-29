'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type Ref, type RefCallback } from 'react';
import { subscribeMedia, supportsIntersectionObserver, supportsMatchMedia } from './env';
export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
}: {
  value?: T;
  defaultValue: T;
  onChange?: (value: T) => void;
}) {
  const [inner, setInner] = useState(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? (value as T) : inner;
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      const resolved = typeof next === 'function' ? (next as (prev: T) => T)(current) : next;
      if (Object.is(resolved, current)) return;
      if (!controlled) setInner(resolved);
      onChangeRef.current?.(resolved);
    },
    [controlled, current],
  );
  return [current, setValue] as const;
}
export function useMediaQuery(query: string, fallback = false) {
  const subscribe = useCallback((notify: () => void) => subscribeMedia(query, notify), [query]);
  return useSyncExternalStore(
    subscribe,
    () => (supportsMatchMedia() ? window.matchMedia(query).matches : fallback),
    () => fallback,
  );
}
export function useIsNarrow() {
  return useMediaQuery('(max-width: 639px)');
}
export function useInView<T extends Element>({
  rootMargin = '0px 0px -12% 0px',
  threshold = 0.2,
  once = true,
}: {
  rootMargin?: string;
  threshold?: number;
  once?: boolean;
} = {}) {
  const [node, setNode] = useState<T | null>(null);
  const [inView, setInView] = useState(false);
  const unsupported = useMounted() && !supportsIntersectionObserver();
  useEffect(() => {
    if (!node || !supportsIntersectionObserver()) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { rootMargin, threshold },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, rootMargin, threshold, once]);
  return [setNode as RefCallback<T>, inView || unsupported] as const;
}
export function composeRefs<T>(...refs: Array<Ref<T> | undefined>): RefCallback<T> {
  return (value) => {
    for (const ref of refs) {
      if (typeof ref === 'function') ref(value);
      else if (ref)
        (
          ref as {
            current: T | null;
          }
        ).current = value;
    }
  };
}
export function useMounted() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
export function useScrollEdges<T extends HTMLElement>(ref: { current: T | null }) {
  const [edges, setEdges] = useState({ top: false, bottom: false });
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const slack = node.scrollHeight - node.clientHeight;
      const top = slack > 1 && node.scrollTop > 1;
      const bottom = slack > 1 && node.scrollTop < slack - 1;
      setEdges((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
    };
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(measure);
    };
    measure();
    node.addEventListener('scroll', schedule, { passive: true });
    const observers: Array<ResizeObserver | MutationObserver> = [];
    if (typeof ResizeObserver !== 'undefined') {
      const resize = new ResizeObserver(schedule);
      resize.observe(node);
      for (const child of Array.from(node.children)) resize.observe(child);
      observers.push(resize);
    }
    if (typeof MutationObserver !== 'undefined') {
      const mutation = new MutationObserver(schedule);
      mutation.observe(node, { childList: true, subtree: true });
      observers.push(mutation);
    }
    return () => {
      if (frame) cancelAnimationFrame(frame);
      node.removeEventListener('scroll', schedule);
      for (const observer of observers) observer.disconnect();
    };
  }, [ref]);
  return edges;
}
