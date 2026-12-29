import type { CSSProperties } from 'react';
import { cn } from './lib/cn';
import { WAVE_HEIGHT, WAVE_SHAPES, WAVE_WIDTH, type WaveVariant } from './lib/brand-wave';
type WaveDividerProps = {
  fill?: string;
  accent?: string;
  variant?: WaveVariant;
  height?: string;
  drift?: boolean;
  swell?: boolean;
  className?: string;
};
function WaveDivider({
  fill = 'var(--mosh-bg)',
  accent = 'var(--mosh-accent-display)',
  variant = 0,
  height,
  drift = true,
  swell = true,
  className,
}: WaveDividerProps) {
  const shape = WAVE_SHAPES[variant % WAVE_SHAPES.length];
  return (
    <div
      aria-hidden
      data-slot="wave-divider"
      data-drift={drift ? '' : undefined}
      data-swell={swell ? '' : undefined}
      data-scroll-velocity={swell ? '' : undefined}
      className={cn('mosh-wave', className)}
      style={
        {
          '--mosh-wave-delay': `${-(variant * 7 + 3)}s`,
          ...(height ? { '--mosh-wave-h': height } : null),
        } as CSSProperties
      }
    >
      <svg
        className="mosh-wave-layer mosh-wave-back"
        viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`}
        preserveAspectRatio="none"
        style={{ color: accent }}
      >
        <path d={shape.back} fill="currentColor" />
      </svg>
      <svg
        className="mosh-wave-layer mosh-wave-front"
        viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`}
        preserveAspectRatio="none"
        style={{ color: fill }}
      >
        <path d={shape.front} fill="currentColor" />
      </svg>
    </div>
  );
}
export { WaveDivider };
export type { WaveDividerProps };
