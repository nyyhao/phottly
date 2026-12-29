import type { ComponentProps } from 'react';
import { cn } from './lib/cn';
import { LOGO_BARBS_PATH, LOGO_HEART_BARBS, LOGO_HEART_PATH, barbPath } from './lib/logo-paths';
const HEART_OVERLAP_EM = 0.13;
type LogoProps = {
  className?: string;
  heart?: string;
};
function Logo({ className, heart = 'var(--mosh-pink, #ff2d9b)' }: LogoProps) {
  return (
    <span data-slot="logo" className={cn('relative inline-block whitespace-nowrap leading-none', className)}>
      <span className="sr-only">Phottly</span>
      <span aria-hidden style={{ fontFamily: 'var(--pk-font-logo), "Old English Text MT", serif' }}>
        <span style={{ letterSpacing: '-0.045em' }}>Ph</span>
        <svg
          viewBox="-15 -15 130 126"
          className="relative z-10 inline-block h-[0.7em] w-[0.72em] align-baseline"
          style={{ top: '0.11em', marginLeft: `-${HEART_OVERLAP_EM}em`, marginRight: `-${HEART_OVERLAP_EM}em` }}
        >
          <g style={{ fill: 'var(--pk-logo-cut, #0a0a0a)', stroke: 'var(--pk-logo-cut, #0a0a0a)' }}>
            <path d={LOGO_HEART_PATH} strokeWidth="25" strokeLinejoin="round" />
            <g strokeWidth="15" strokeLinecap="round" fill="none">
              {LOGO_HEART_BARBS.map((barb) => (
                <path key={`cut-${barb[0]}-${barb[1]}`} d={barbPath(barb)} />
              ))}
            </g>
          </g>
          <path d={LOGO_HEART_PATH} fill="none" stroke={heart} strokeWidth="11" strokeLinejoin="round" />
          <g stroke={heart} strokeWidth="6" strokeLinecap="round">
            {LOGO_HEART_BARBS.map((barb) => (
              <path key={`${barb[0]}-${barb[1]}`} d={barbPath(barb)} />
            ))}
          </g>
        </svg>
        <span>t</span>
        <span>t</span>
        <span>l</span>
        <span style={{ marginLeft: '-0.02em' }}>y</span>
      </span>
    </span>
  );
}
type LogoMarkProps = Omit<ComponentProps<'svg'>, 'children'> & {
  heart?: string;
  tile?: string;
};
function LogoMark({ heart = 'var(--mosh-pink)', tile, className, ...props }: LogoMarkProps) {
  return (
    <svg
      data-slot="logo-mark"
      viewBox={tile ? '-40 -38 180 180' : '-15 -15 130 126'}
      role="img"
      aria-label="Phottly"
      className={cn('inline-block size-8 shrink-0', className)}
      {...props}
    >
      {tile ? <rect x="-40" y="-38" width="180" height="180" rx="44" fill={tile} /> : null}
      <path d={LOGO_HEART_PATH} fill="none" stroke={heart} strokeWidth="11" strokeLinejoin="round" />
      <path d={LOGO_BARBS_PATH} stroke={heart} strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}
export { Logo, LogoMark };
export type { LogoMarkProps, LogoProps };
