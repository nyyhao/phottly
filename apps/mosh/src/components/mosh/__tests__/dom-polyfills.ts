if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList) as typeof window.matchMedia;
}
if (typeof window !== 'undefined' && typeof window.ResizeObserver === 'undefined') {
  class ResizeObserverPolyfill {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.ResizeObserver = ResizeObserverPolyfill;
  globalThis.ResizeObserver = ResizeObserverPolyfill;
}
type MockIOEntry = {
  target: Element;
  isIntersecting: boolean;
  intersectionRatio: number;
};
type MockIOCallback = (entries: MockIOEntry[]) => void;
class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];
  root: Element | null = null;
  rootMargin = '';
  thresholds: ReadonlyArray<number> = [];
  private callback: MockIOCallback;
  observed = new Set<Element>();
  constructor(callback: MockIOCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }
  observe(target: Element) {
    this.observed.add(target);
  }
  unobserve(target: Element) {
    this.observed.delete(target);
  }
  disconnect() {
    this.observed.clear();
    MockIntersectionObserver.instances = MockIntersectionObserver.instances.filter(
      (instance) => instance !== this,
    );
  }
  takeRecords(): MockIOEntry[] {
    return [];
  }
  trigger(target: Element, isIntersecting: boolean) {
    this.callback([{ target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 }]);
  }
}
if (typeof window !== 'undefined') {
  for (const target of [window, globalThis])
    Object.defineProperty(target, 'IntersectionObserver', {
      value: MockIntersectionObserver,
      configurable: true,
      writable: true,
    });
}
export function triggerIntersection(target: Element, isIntersecting = true) {
  for (const instance of MockIntersectionObserver.instances) {
    if (instance.observed.has(target)) instance.trigger(target, isIntersecting);
  }
}
if (typeof Element !== 'undefined') {
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || function scrollIntoView() {};
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture || (() => false);
  Element.prototype.setPointerCapture = Element.prototype.setPointerCapture || function setPointerCapture() {};
  Element.prototype.releasePointerCapture =
    Element.prototype.releasePointerCapture || function releasePointerCapture() {};
  Element.prototype.scrollTo = Element.prototype.scrollTo || function scrollTo() {};
  Element.prototype.scrollBy = Element.prototype.scrollBy || function scrollBy() {};
}
if (typeof window !== 'undefined' && (!('CSS' in window) || typeof window.CSS?.escape !== 'function')) {
  if (!('CSS' in window)) Object.defineProperty(window, 'CSS', { value: {}, configurable: true });
  Object.defineProperty(window.CSS, 'escape', {
    value: (value: string) => value,
    configurable: true,
    writable: true,
  });
}
if (typeof window !== 'undefined' && !window.requestAnimationFrame) {
  window.requestAnimationFrame = ((callback: FrameRequestCallback) =>
    window.setTimeout(() => callback(Date.now()), 16)) as typeof window.requestAnimationFrame;
  window.cancelAnimationFrame = ((handle: number) =>
    window.clearTimeout(handle)) as typeof window.cancelAnimationFrame;
}
type CTMProto = {
  getScreenCTM?: () => DOMMatrix | null;
};
type GeometryProto = {
  getTotalLength?: () => number;
  getPointAtLength?: (distance: number) => DOMPoint;
};
const svgProtos: unknown[] = [
  (
    globalThis as unknown as {
      SVGElement?: {
        prototype: unknown;
      };
    }
  ).SVGElement?.prototype,
  (
    globalThis as unknown as {
      SVGGraphicsElement?: {
        prototype: unknown;
      };
    }
  ).SVGGraphicsElement?.prototype,
  (
    globalThis as unknown as {
      SVGGeometryElement?: {
        prototype: unknown;
      };
    }
  ).SVGGeometryElement?.prototype,
  (
    globalThis as unknown as {
      SVGPathElement?: {
        prototype: unknown;
      };
    }
  ).SVGPathElement?.prototype,
].filter(Boolean);
for (const proto of svgProtos) {
  const ctmProto = proto as CTMProto;
  if (typeof ctmProto.getScreenCTM !== 'function') ctmProto.getScreenCTM = () => null;
  const geometryProto = proto as GeometryProto;
  if (typeof geometryProto.getTotalLength !== 'function') geometryProto.getTotalLength = () => 0;
  if (typeof geometryProto.getPointAtLength !== 'function') {
    geometryProto.getPointAtLength = () => ({ x: 0, y: 0, z: 0, w: 1 }) as DOMPoint;
  }
}
if (typeof URL !== 'undefined') {
  URL.createObjectURL = URL.createObjectURL || (() => 'blob:mock');
  URL.revokeObjectURL = URL.revokeObjectURL || (() => {});
}
export function ensureClipboard() {
  if (!navigator.clipboard) {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => {} },
      configurable: true,
      writable: true,
    });
  }
  return navigator.clipboard;
}
