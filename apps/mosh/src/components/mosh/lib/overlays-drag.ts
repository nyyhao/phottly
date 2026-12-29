'use client';
import { useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { prefersReducedMotion, supportsMatchMedia } from './env';
type DragState = {
  pointerId: number;
  startY: number;
  lastY: number;
  lastTime: number;
  offset: number;
  velocity: number;
};
type SheetDragOptions = {
  contentRef: RefObject<HTMLElement | null>;
  onDismiss: () => void;
  when?: string;
  disabled?: boolean;
};
const INTERACTIVE = 'button, a, input, textarea, select, label, [role="button"], [role="option"], [data-no-drag]';
export function useSheetDrag({ contentRef, onDismiss, when, disabled = false }: SheetDragOptions) {
  const drag = useRef<DragState | null>(null);
  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (disabled) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (when && supportsMatchMedia() && !window.matchMedia(when).matches) return;
    if ((event.target as HTMLElement).closest(INTERACTIVE)) return;
    const content = contentRef.current;
    if (!content) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: event.timeStamp,
      offset: 0,
      velocity: 0,
    };
    content.style.transition = 'none';
    content.dataset.dragging = 'true';
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const state = drag.current;
    const content = contentRef.current;
    if (!state || !content || state.pointerId !== event.pointerId) return;
    const raw = event.clientY - state.startY;
    const offset = raw >= 0 ? raw : -Math.min(18, Math.sqrt(-raw) * 2.5);
    const elapsed = event.timeStamp - state.lastTime;
    if (elapsed > 0) {
      const instant = (event.clientY - state.lastY) / elapsed;
      state.velocity = state.velocity * 0.6 + instant * 0.4;
    }
    state.lastY = event.clientY;
    state.lastTime = event.timeStamp;
    state.offset = offset;
    content.style.setProperty('--mosh-drag-y', `${offset}px`);
  };
  const onPointerEnd = (event: ReactPointerEvent<HTMLElement>) => {
    const state = drag.current;
    const content = contentRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    drag.current = null;
    if (!content) return;
    delete content.dataset.dragging;
    const height = content.getBoundingClientRect().height;
    const flicked = state.velocity > 0.55 && state.offset > 24;
    if (state.offset > height * 0.3 || flicked) {
      onDismiss();
      return;
    }
    const reduce = prefersReducedMotion();
    content.style.transition = reduce
      ? 'none'
      : 'translate var(--mosh-spring-pop-duration) var(--mosh-spring-pop)';
    content.style.setProperty('--mosh-drag-y', '0px');
  };
  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: onPointerEnd,
    onPointerCancel: onPointerEnd,
  };
}
