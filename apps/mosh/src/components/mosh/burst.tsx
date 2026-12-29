'use client';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { Button, type ButtonProps } from './button';
import { DOODLES } from './doodle';
import { prefersReducedMotion } from './lib/env';
import { brand } from './lib/tokens';
type BurstShape = 'heart' | 'star' | 'spark' | 'bolt';
type BurstOrigin =
  | Element
  | {
      x: number;
      y: number;
    }
  | {
      clientX: number;
      clientY: number;
      currentTarget?: EventTarget | null;
    };
type BurstOptions = {
  count?: number;
  angle?: number;
  spread?: number;
  power?: number;
  gravity?: number;
  shapes?: BurstShape[];
  colors?: string[];
  size?: [number, number];
  duration?: number;
};
const SVG_NS = 'http://www.w3.org/2000/svg';
const STEPS = 16;
const DRAG = 2.4;
let layer: HTMLDivElement | null = null;
let live = 0;
function getLayer() {
  if (!layer || !layer.isConnected) {
    layer = document.createElement('div');
    layer.setAttribute('data-slot', 'burst-layer');
    layer.setAttribute('aria-hidden', 'true');
    layer.dataset.slot = 'burst-layer';
    Object.assign(layer.style, {
      position: 'fixed',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '120',
      overflow: 'hidden',
      contain: 'strict',
    });
    document.body.appendChild(layer);
  }
  return layer;
}
function release() {
  live -= 1;
  if (live <= 0 && layer) {
    layer.remove();
    layer = null;
    live = 0;
  }
}
function resolveOrigin(origin: BurstOrigin) {
  if (origin instanceof Element) {
    const rect = origin.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, element: origin };
  }
  if ('clientX' in origin) {
    if (origin.clientX === 0 && origin.clientY === 0 && origin.currentTarget instanceof Element) {
      return resolveOrigin(origin.currentTarget);
    }
    return {
      x: origin.clientX,
      y: origin.clientY,
      element: origin.currentTarget instanceof Element ? origin.currentTarget : null,
    };
  }
  return { x: origin.x, y: origin.y, element: null };
}
function groundColors(element: Element | null, x: number, y: number) {
  const target = element ?? document.elementFromPoint(x, y);
  const ground = target?.closest('[data-ground]')?.getAttribute('data-ground');
  if (ground === 'pink') return [brand.ink, brand.white, brand.white, brand.blush];
  if (ground === 'paper' || ground === 'white') return [brand.pink, brand.pink, brand.ink, brand.pinkDeep];
  return [brand.pink, brand.pink, brand.white, brand.blush, brand.pinkHi];
}
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const between = (min: number, max: number) => min + Math.random() * (max - min);
function particle(shape: BurstShape, color: string, size: number) {
  const spec = DOODLES[shape];
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', spec.viewBox);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  Object.assign(svg.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    color,
    overflow: 'visible',
    willChange: 'transform, opacity',
  });
  for (const d of spec.d) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '8');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
  }
  return svg;
}
const reducedMotion = prefersReducedMotion;
function burst(origin: BurstOrigin, options: BurstOptions = {}) {
  if (typeof window === 'undefined') return;
  const {
    count = 18,
    angle = -90,
    spread = 150,
    power = 1,
    gravity = 1500,
    shapes = ['heart', 'star', 'spark'],
    duration = 1150,
    size = [12, 26],
  } = options;
  if (typeof document === 'undefined' || typeof Element.prototype.animate !== 'function') return;
  const { x, y, element } = resolveOrigin(origin);
  const colors = options.colors ?? groundColors(element, x, y);
  const host = getLayer();
  if (reducedMotion()) {
    const heart = particle('heart', colors[0], 28);
    host.appendChild(heart);
    live += 1;
    const base = `translate(${x - 14}px, ${y - 14}px)`;
    const animation = heart.animate(
      [
        { transform: `${base} scale(0.6)`, opacity: 0 },
        { transform: `${base} scale(1)`, opacity: 1, offset: 0.3 },
        { transform: `${base} scale(1)`, opacity: 0 },
      ],
      { duration: 700, easing: 'ease-out', fill: 'forwards' },
    );
    animation.onfinish = () => {
      heart.remove();
      release();
    };
    return;
  }
  const seconds = duration / 1000;
  for (let index = 0; index < count; index += 1) {
    const particleSize = between(size[0], size[1]);
    const node = particle(pick(shapes), pick(colors), particleSize);
    host.appendChild(node);
    live += 1;
    const direction = ((angle + between(-spread / 2, spread / 2)) * Math.PI) / 180;
    const speed = between(380, 760) * power;
    const vx = Math.cos(direction) * speed;
    const vy = Math.sin(direction) * speed;
    const spin = between(-620, 620);
    const tilt = between(-30, 30);
    const lifetime = seconds * between(0.8, 1.1);
    const originX = x - particleSize / 2;
    const originY = y - particleSize / 2;
    const frames: Keyframe[] = [];
    for (let step = 0; step <= STEPS; step += 1) {
      const progress = step / STEPS;
      const t = progress * lifetime;
      const damp = (1 - Math.exp(-DRAG * t)) / DRAG;
      const px = originX + vx * damp;
      const py = originY + vy * damp + 0.5 * gravity * t * t;
      const scale = progress < 0.12 ? progress / 0.12 : 1 - Math.max(0, progress - 0.55) * 0.9;
      frames.push({
        transform: `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${(tilt + spin * t).toFixed(1)}deg) scale(${scale.toFixed(3)})`,
        opacity: progress < 0.62 ? 1 : Math.max(0, 1 - (progress - 0.62) / 0.38),
      });
    }
    const animation = node.animate(frames, { duration: lifetime * 1000, easing: 'linear', fill: 'forwards' });
    animation.onfinish = () => {
      node.remove();
      release();
    };
  }
}
function useBurst() {
  return burst;
}
type BurstButtonProps = ButtonProps & {
  burstOptions?: BurstOptions;
};
function BurstButton({ burstOptions, onClick, ...props }: BurstButtonProps) {
  return (
    <Button
      {...props}
      onClick={(event: ReactMouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        if (!event.defaultPrevented) burst(event.currentTarget, burstOptions);
      }}
    />
  );
}
export { burst, BurstButton, useBurst };
export type { BurstButtonProps, BurstOptions, BurstOrigin, BurstShape };
