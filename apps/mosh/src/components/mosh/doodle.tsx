'use client';
import { useCallback, useEffect, useState, type ComponentProps, type CSSProperties } from 'react';
import { cn } from './lib/cn';
import { observeResize } from './lib/env';
import { LOGO_BARBS_PATH, LOGO_HEART_PATH } from './lib/logo-paths';
import { useInView } from './lib/hooks';
function screenLength(path: SVGPathElement) {
  if (
    typeof path.getScreenCTM !== 'function' ||
    typeof path.getTotalLength !== 'function' ||
    typeof DOMPoint === 'undefined'
  )
    return 0;
  const matrix = path.getScreenCTM();
  const total = path.getTotalLength();
  if (!matrix || total === 0) return 0;
  const steps = Math.min(240, Math.max(24, Math.round(total / 4)));
  let length = 0;
  let previous: DOMPoint | null = null;
  for (let i = 0; i <= steps; i += 1) {
    const point = path.getPointAtLength((total * i) / steps);
    const onScreen = new DOMPoint(point.x, point.y).matrixTransform(matrix);
    if (previous) length += Math.hypot(onScreen.x - previous.x, onScreen.y - previous.y);
    previous = onScreen;
  }
  return length;
}
type DoodleSpec = {
  viewBox: string;
  d: string[];
  stretch?: boolean;
};
const DOODLES = {
  star: { viewBox: '0 0 100 100', d: ['M50 6 L61 38 L95 39 L67 59 L78 93 L50 72 L21 92 L33 59 L5 39 L39 37 Z'] },
  heart: {
    viewBox: '0 0 100 100',
    d: ['M50 88 C18 64 4 46 10 28 C16 11 38 8 50 27 C62 8 85 11 90 29 C96 47 81 64 50 88 Z'],
  },
  'heart-barbed': { viewBox: '-15 -15 130 126', d: [LOGO_HEART_PATH, LOGO_BARBS_PATH] },
  spark: {
    viewBox: '0 0 100 100',
    d: ['M50 6 C54 34 66 46 94 50 C66 54 54 66 50 94 C46 66 34 54 6 50 C34 46 46 34 50 6 Z'],
  },
  bolt: { viewBox: '0 0 100 100', d: ['M58 4 L22 56 L47 56 L38 96 L80 38 L54 38 Z'] },
  crown: { viewBox: '0 0 120 90', d: ['M10 78 L6 22 L36 50 L60 10 L84 50 L114 22 L110 78 Z'] },
  check: { viewBox: '0 0 100 100', d: ['M10 56 C22 66 32 76 40 90 C54 60 72 34 94 10'] },
  x: { viewBox: '0 0 100 100', d: ['M14 14 C36 38 62 64 88 88', 'M86 12 C62 38 38 64 12 90'] },
  plus: { viewBox: '0 0 100 100', d: ['M50 12 C49 38 51 62 50 88', 'M12 50 C38 51 62 49 88 50'] },
  exclaim: { viewBox: '0 0 60 100', d: ['M32 8 C29 34 28 52 29 70', 'M28.5 88 L29.5 89'] },
  arrow: { viewBox: '0 0 140 80', d: ['M6 62 C34 18 82 8 128 26', 'M104 8 L129 26 L106 46'] },
  'arrow-down': { viewBox: '0 0 80 140', d: ['M40 6 C18 40 60 80 38 128', 'M18 106 L38 130 L60 108'] },
  'arrow-curl': { viewBox: '0 0 140 100', d: ['M8 18 C30 92 96 96 126 40', 'M104 44 L127 38 L132 62'] },
  swirl: {
    viewBox: '0 0 100 100',
    d: ['M52 50 C52 44 60 44 60 50 C60 60 44 62 42 50 C40 34 64 32 68 50 C72 72 36 76 32 50 C28 22 78 18 84 50'],
  },
  circle: {
    viewBox: '0 0 200 100',
    d: ['M104 8 C160 6 196 26 194 52 C192 80 150 95 98 94 C44 93 6 78 7 50 C8 22 52 7 118 12'],
    stretch: true,
  },
  scribble: {
    viewBox: '0 0 200 40',
    d: ['M4 26 C24 10 36 34 56 18 C74 4 84 32 104 18 C122 6 134 30 154 16 C170 6 182 26 196 14'],
    stretch: true,
  },
  underline: { viewBox: '0 0 200 30', d: ['M4 20 C54 12 132 9 196 16'], stretch: true },
  zigzag: {
    viewBox: '0 0 200 40',
    d: ['M4 30 L28 10 L52 30 L76 10 L100 30 L124 10 L148 30 L172 10 L196 30'],
    stretch: true,
  },
} satisfies Record<string, DoodleSpec>;
export type DoodleKind = keyof typeof DOODLES;
export const DOODLE_KINDS = Object.keys(DOODLES) as DoodleKind[];
type DoodleProps = Omit<ComponentProps<'svg'>, 'children' | 'stroke'> & {
  kind: DoodleKind;
  stroke?: number;
  filled?: boolean;
  draw?: boolean | 'mount';
  drawDuration?: number;
  drawDelay?: number;
  title?: string;
};
function Doodle({
  kind,
  stroke = 4,
  filled = false,
  draw = false,
  drawDuration,
  drawDelay = 0,
  title,
  className,
  style,
  ...props
}: DoodleProps) {
  const spec: DoodleSpec = DOODLES[kind];
  const [ref, inView] = useInView<SVGSVGElement>({ threshold: 0.4 });
  const [started, setStarted] = useState(false);
  const trigger = draw === 'mount' ? true : inView;
  useEffect(() => {
    if (!draw || !trigger || started) return;
    const id = window.setTimeout(() => setStarted(true), drawDelay);
    return () => window.clearTimeout(id);
  }, [draw, trigger, started, drawDelay]);
  const drawState = draw ? (started ? 'on' : 'armed') : undefined;
  const [svg, setSvg] = useState<SVGSVGElement | null>(null);
  const setRefs = useCallback(
    (node: SVGSVGElement | null) => {
      ref(node);
      setSvg(node);
    },
    [ref],
  );
  useEffect(() => {
    if (!draw || !svg) return;
    const measure = () => {
      svg.querySelectorAll('path').forEach((path) => {
        path.style.setProperty('--mosh-len', `${Math.ceil(screenLength(path)) + 2}px`);
      });
      svg.setAttribute('data-measured', '');
    };
    measure();
    return observeResize(svg, measure);
  }, [draw, kind, svg]);
  return (
    <svg
      ref={draw ? setRefs : undefined}
      data-slot="doodle"
      data-draw={drawState}
      data-filled={filled || undefined}
      viewBox={spec.viewBox}
      preserveAspectRatio={spec.stretch ? 'none' : undefined}
      fill="none"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn('overflow-visible', className)}
      style={drawDuration ? ({ '--mosh-draw-duration': `${drawDuration}ms`, ...style } as CSSProperties) : style}
      {...props}
    >
      {spec.d.map((d) => (
        <path
          key={d}
          d={d}
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          fill={filled ? 'currentColor' : 'none'}
        />
      ))}
    </svg>
  );
}
export { Doodle, DOODLES };
