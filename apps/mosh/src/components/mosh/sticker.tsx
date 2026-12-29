import type { ComponentProps, CSSProperties } from 'react';
import { Slot, Slottable } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './lib/cn';
const stickerVariants = cva(
  [
    'relative isolate inline-flex w-fit shrink-0 items-center justify-center gap-1.5 whitespace-nowrap font-mosh-body font-extrabold uppercase leading-none tracking-[0.08em]',
    'rotate-(--mosh-rot) text-(--sticker-fg)',
    '[&_svg:not([data-slot=sticker-burst])]:shrink-0',
  ],
  {
    variants: {
      tone: {
        pink: '[--sticker-bg:var(--mosh-pink)] [--sticker-fg:var(--mosh-ink)]',
        white: '[--sticker-bg:var(--mosh-white)] [--sticker-fg:var(--mosh-ink)]',
        ink: '[--sticker-bg:var(--mosh-ink)] [--sticker-fg:var(--mosh-white)]',
        blush: '[--sticker-bg:var(--mosh-blush)] [--sticker-fg:var(--mosh-ink)]',
      },
      size: {
        sm: 'text-[9.5px] [&_svg:not([data-slot=sticker-burst])]:size-3',
        md: 'text-[11.5px] [&_svg:not([data-slot=sticker-burst])]:size-3.5',
        lg: 'text-[13px] [&_svg:not([data-slot=sticker-burst])]:size-4',
      },
      shape: {
        pill: 'rounded-full bg-(--sticker-bg) shadow-[0_6px_14px_-6px_rgb(0_0_0/0.5)]',
        circle:
          'aspect-square rounded-full bg-(--sticker-bg) px-0 text-center leading-[1.05] whitespace-normal shadow-[0_8px_18px_-8px_rgb(0_0_0/0.55)]',
        burst:
          'aspect-square px-0 text-center leading-[1.05] whitespace-normal drop-shadow-[0_8px_10px_rgb(0_0_0/0.3)]',
      },
      motion: {
        none: '',
        pop: 'animate-mosh-pop-in',
        wobble: 'animate-mosh-wobble',
      },
    },
    compoundVariants: [
      { shape: 'pill', size: 'sm', className: 'h-6 px-2.5' },
      { shape: 'pill', size: 'md', className: 'h-8 px-3.5' },
      { shape: 'pill', size: 'lg', className: 'h-10 px-4' },
      { shape: ['circle', 'burst'], size: 'sm', className: 'size-14 p-2' },
      { shape: ['circle', 'burst'], size: 'md', className: 'size-[76px] p-2.5' },
      { shape: ['circle', 'burst'], size: 'lg', className: 'size-24 p-3 text-[15px]' },
    ],
    defaultVariants: { tone: 'pink', size: 'md', shape: 'pill', motion: 'none' },
  },
);
const BURST_POINTS = Array.from({ length: 32 }, (_, i) => {
  const angle = (Math.PI * 2 * i) / 32 - Math.PI / 2;
  const r = i % 2 === 0 ? 50 : 41;
  return `${(50 + r * Math.cos(angle)).toFixed(2)},${(50 + r * Math.sin(angle)).toFixed(2)}`;
}).join(' ');
type StickerProps = ComponentProps<'span'> &
  VariantProps<typeof stickerVariants> & {
    rotate?: number;
    interactive?: boolean;
    asChild?: boolean;
  };
function Sticker({
  className,
  tone,
  size,
  shape,
  motion,
  rotate = -4,
  interactive = false,
  asChild = false,
  style,
  children,
  ...props
}: StickerProps) {
  const Comp = asChild ? Slot : 'span';
  return (
    <Comp
      data-slot="sticker"
      style={{ '--mosh-rot': `${rotate}deg`, ...style } as CSSProperties}
      className={cn(
        stickerVariants({ tone, size, shape, motion }),
        interactive &&
          'mosh-focus cursor-pointer transition-[rotate,translate,box-shadow] duration-220 ease-mosh-pop hover:-translate-y-0.5 hover:rotate-0',
        className,
      )}
      {...props}
    >
      {shape === 'burst' ? (
        <svg
          data-slot="sticker-burst"
          aria-hidden
          viewBox="0 0 100 100"
          className="absolute inset-0 -z-10 size-full fill-(--sticker-bg)"
        >
          <polygon points={BURST_POINTS} />
        </svg>
      ) : null}
      <Slottable>{children}</Slottable>
    </Comp>
  );
}
export { Sticker, stickerVariants };
export type { StickerProps };
