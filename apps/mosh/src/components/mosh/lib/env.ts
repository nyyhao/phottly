const hasWindow = () => typeof window !== 'undefined';
export const supportsMatchMedia = () => hasWindow() && typeof window.matchMedia === 'function';
export const supportsResizeObserver = () => typeof ResizeObserver !== 'undefined';
export const supportsIntersectionObserver = () => typeof IntersectionObserver !== 'undefined';
export function mediaMatches(query: string): boolean {
  return supportsMatchMedia() && window.matchMedia(query).matches;
}
export function subscribeMedia(query: string, notify: () => void): () => void {
  if (!supportsMatchMedia()) return () => {};
  const list = window.matchMedia(query);
  if (typeof list.addEventListener === 'function') {
    list.addEventListener('change', notify);
    return () => list.removeEventListener('change', notify);
  }
  list.addListener?.(notify);
  return () => list.removeListener?.(notify);
}
export const prefersReducedMotion = () => mediaMatches('(prefers-reduced-motion: reduce)');
export function observeResize(
  targets: Element | Array<Element | null | undefined>,
  callback: ResizeObserverCallback,
): () => void {
  if (!supportsResizeObserver()) return () => {};
  const observer = new ResizeObserver(callback);
  for (const target of Array.isArray(targets) ? targets : [targets]) {
    if (target) observer.observe(target);
  }
  return () => observer.disconnect();
}
export function scrollElementTo(element: Element, options: ScrollToOptions) {
  if (typeof element.scrollTo === 'function') {
    element.scrollTo(options);
    return;
  }
  if (options.left !== undefined) element.scrollLeft = options.left;
  if (options.top !== undefined) element.scrollTop = options.top;
}
export function scrollElementBy(element: Element, options: ScrollToOptions) {
  if (typeof element.scrollBy === 'function') {
    element.scrollBy(options);
    return;
  }
  scrollElementTo(element, {
    left: element.scrollLeft + (options.left ?? 0),
    top: element.scrollTop + (options.top ?? 0),
  });
}
export function scrollIntoViewSafe(element: Element | null | undefined, options?: ScrollIntoViewOptions) {
  if (element && typeof element.scrollIntoView === 'function') element.scrollIntoView(options);
}
export function playSafely(video: HTMLVideoElement) {
  try {
    const result = video.play() as Promise<void> | undefined;
    result?.catch?.(() => {});
  } catch {}
}
export function pauseSafely(video: HTMLVideoElement) {
  try {
    video.pause();
  } catch {}
}
