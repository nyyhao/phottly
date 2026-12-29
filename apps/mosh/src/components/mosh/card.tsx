import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './lib/cn';
import type { Ground as GroundTone } from './lib/tokens';
const cardVariants = cva(
  'group/card @container relative isolate flex min-w-0 flex-col rounded-(--card-radius) p-(--card-pad) text-mosh-fg',
  {
    variants: {
      variant: {
        raised: 'bg-mosh-raised ring-1 ring-inset ring-mosh-raised-line',
        outline: 'bg-mosh-raised ring-2 ring-inset ring-mosh-fg',
        ground: 'mosh-ground',
        ghost: 'bg-transparent',
      },
      size: {
        sm: 'gap-3 [--card-pad:16px] [--card-radius:22px]',
        md: 'gap-4 [--card-pad:22px] [--card-radius:28px]',
        lg: 'gap-5 [--card-pad:28px] [--card-radius:34px] sm:[--card-pad:32px]',
      },
      interactive: {
        true: 'mosh-focus cursor-pointer transition-[translate,scale,box-shadow] duration-220 ease-mosh-pop hover:shadow-mosh-glow motion-safe:hover:-translate-y-[3px] motion-safe:active:translate-y-0 motion-safe:active:scale-[0.99]',
        false: '',
      },
    },
    defaultVariants: { variant: 'raised', size: 'md', interactive: false },
  },
);
type CardProps = ComponentProps<'div'> &
  VariantProps<typeof cardVariants> & {
    ground?: GroundTone;
    asChild?: boolean;
  };
function Card({ className, variant, size, interactive, ground, asChild = false, ...props }: CardProps) {
  const Comp = asChild ? Slot : 'div';
  const resolved = ground ? 'ground' : (variant ?? 'raised');
  return (
    <Comp
      data-slot="card"
      data-variant={resolved}
      data-ground={resolved === 'ground' ? (ground ?? 'pink') : undefined}
      className={cn(cardVariants({ variant: resolved, size, interactive }), className)}
      {...props}
    />
  );
}
function CardHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        'grid auto-rows-min items-start gap-x-4 gap-y-1.5 has-data-[slot=card-action]:grid-cols-[1fr_auto]',
        className,
      )}
      {...props}
    />
  );
}
function CardAction({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-action"
      className={cn('col-start-2 row-span-3 row-start-1 self-start justify-self-end', className)}
      {...props}
    />
  );
}
function CardKicker({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      data-slot="card-kicker"
      className={cn('mosh-kicker text-[11px] text-mosh-accent-text', className)}
      {...props}
    />
  );
}
type CardTitleProps = ComponentProps<'h3'> & {
  asChild?: boolean;
};
function CardTitle({ className, asChild = false, ...props }: CardTitleProps) {
  const Comp = asChild ? Slot : 'h3';
  return (
    <Comp
      data-slot="card-title"
      className={cn(
        'mosh-display text-balance text-[26px] leading-[0.92] @sm:text-[32px] @lg:text-[38px]',
        className,
      )}
      {...props}
    />
  );
}
function CardDescription({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      data-slot="card-description"
      className={cn('text-pretty text-[14.5px] leading-relaxed text-mosh-muted', className)}
      {...props}
    />
  );
}
function CardContent({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="card-content" className={cn('min-w-0 flex-1', className)} {...props} />;
}
function CardFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-footer"
      className={cn('mt-auto flex flex-wrap items-center gap-2 pt-1', className)}
      {...props}
    />
  );
}
type CardMediaProps = ComponentProps<'div'> & {
  bleed?: boolean;
};
function CardMedia({ className, bleed = false, ...props }: CardMediaProps) {
  return (
    <div
      data-slot="card-media"
      className={cn(
        'relative overflow-hidden bg-mosh-fg/6 [&_img]:size-full [&_img]:object-cover [&_video]:size-full [&_video]:object-cover',
        bleed
          ? '-mx-(--card-pad) -mt-(--card-pad) w-[calc(100%_+_var(--card-pad)_*_2)]! max-w-none rounded-t-(--card-radius)'
          : 'rounded-[max(12px,calc(var(--card-radius)_-_var(--card-pad)))]',
        className,
      )}
      {...props}
    />
  );
}
type PolaroidProps = ComponentProps<'figure'> & {
  caption?: ReactNode;
  rotate?: number;
  lift?: boolean;
};
function Polaroid({ caption, rotate = -2, lift = false, className, style, children, ...props }: PolaroidProps) {
  return (
    <figure
      data-slot="polaroid"
      style={{ '--mosh-rot': `${rotate}deg`, ...style } as CSSProperties}
      className={cn(
        'relative w-fit rotate-(--mosh-rot) rounded-[6px] bg-white px-2 pt-2 text-mosh-ink shadow-[0_18px_40px_-14px_rgb(0_0_0/0.5)]',
        lift &&
          'transition-[rotate,translate,box-shadow] duration-320 ease-mosh-pop motion-safe:hover:-translate-y-1 motion-safe:hover:rotate-0',
        className,
      )}
      {...props}
    >
      <div className="relative overflow-hidden rounded-[2px] bg-mosh-ink/10 [&_img]:block [&_img]:object-cover">
        {children}
      </div>
      <figcaption className="mosh-pen flex h-[34px] items-center justify-center truncate px-1 text-center text-[16px] leading-none text-mosh-ink/80">
        {caption}
      </figcaption>
    </figure>
  );
}
type TicketProps = ComponentProps<'div'> & {
  ground?: GroundTone;
};
function Ticket({ ground, className, ...props }: TicketProps) {
  return (
    <div
      data-slot="ticket"
      data-ground={ground}
      className={cn(
        'mosh-ticket @container relative isolate flex w-full min-w-0 flex-col text-mosh-fg drop-shadow-[0_16px_24px_rgb(0_0_0/0.16)]',
        ground ? '[--mosh-ticket-paint:var(--mosh-bg)]' : '[--mosh-ticket-paint:var(--mosh-raised)]',
        className,
      )}
      {...props}
    />
  );
}
function TicketBody({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="ticket-body"
      className={cn('mosh-ticket-body rounded-t-mosh-xl bg-(--mosh-ticket-paint) p-5 @sm:p-6', className)}
      {...props}
    />
  );
}
function TicketStub({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="ticket-stub"
      className={cn(
        'mosh-ticket-stub relative rounded-b-mosh-xl bg-(--mosh-ticket-paint) px-5 py-4 @sm:px-6',
        className,
      )}
      {...props}
    />
  );
}
export {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardKicker,
  CardMedia,
  CardTitle,
  Polaroid,
  Ticket,
  TicketBody,
  TicketStub,
  cardVariants,
};
export type { CardProps, PolaroidProps, TicketProps };
