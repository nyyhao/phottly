'use client';
import { useId } from 'react';
export function FlameGlyph({
  size = 64,
  dim = false,
  className,
}: {
  size?: number;
  dim?: boolean;
  className?: string;
}) {
  const reactId = useId();
  const cleanId = reactId.replace(/:/g, '');
  const id = `${dim ? 'flame-dim' : 'flame'}-${cleanId}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden
      className={className}
      style={dim ? { filter: 'grayscale(0.9) brightness(0.7)' } : undefined}
    >
      <defs>
        <linearGradient id={`${id}-outer`} x1="32" y1="3" x2="32" y2="61" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ff7ac0" />
          <stop offset="0.45" stopColor="#ff2d9b" />
          <stop offset="1" stopColor="#c4007a" />
        </linearGradient>
        <linearGradient id={`${id}-inner`} x1="32" y1="26" x2="32" y2="53" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff7b0" />
          <stop offset="0.55" stopColor="#ffd3e8" />
          <stop offset="1" stopColor="#ff2d9b" />
        </linearGradient>
      </defs>
      <path
        d="M32 3c2.9 7.3 8.8 11.7 13.5 16.9C50.8 25.6 54 31.5 54 38.1 54 51.1 44.3 61 32 61S10 51.1 10 38.1c0-8.5 4.9-13.6 8.5-19.3 1.5 3.4 3.4 5.6 6.1 7.2C23.5 17.6 27 9.4 32 3Z"
        fill={`url(#${id}-outer)`}
      />
      <path
        d="M32 26.5c4.9 5.1 9.2 8.6 9.2 14.7C41.2 47.9 37.1 52.4 32 52.4s-9.2-4.5-9.2-11.2c0-3.7 1.7-6.5 4.1-9.3 1 1.8 2.2 3 3.9 3.9-.4-3.5 0-6.5 1.2-9.3Z"
        fill={`url(#${id}-inner)`}
      />
    </svg>
  );
}
