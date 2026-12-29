import type { ComponentProps, CSSProperties } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './lib/cn';
const skeletonVariants = cva('relative block bg-mosh-fg/8 mosh-shimmer', {
  variants: {
    radius: {
      sm: 'rounded-mosh-xs',
      md: 'rounded-mosh-sm',
      lg: 'rounded-mosh-md',
      xl: 'rounded-mosh-lg',
      full: 'rounded-full',
    },
  },
  defaultVariants: { radius: 'md' },
});
type SkeletonProps = ComponentProps<'span'> &
  VariantProps<typeof skeletonVariants> & {
    calm?: boolean;
  };
function Skeleton({ radius, calm = false, className, ...props }: SkeletonProps) {
  return (
    <span
      data-slot="skeleton"
      data-calm={calm || undefined}
      aria-hidden
      className={cn(skeletonVariants({ radius }), className)}
      {...props}
    />
  );
}
type SkeletonTextProps = Omit<ComponentProps<'span'>, 'children'> & {
  lines?: number;
  size?: 'sm' | 'md' | 'lg';
  calm?: boolean;
};
const LINE_HEIGHT = { sm: 'h-2.5', md: 'h-3.5', lg: 'h-6' } as const;
const LINE_GAP = { sm: 'gap-2', md: 'gap-2.5', lg: 'gap-3' } as const;
function SkeletonText({ lines = 3, size = 'md', calm, className, ...props }: SkeletonTextProps) {
  return (
    <span
      data-slot="skeleton-text"
      aria-hidden
      className={cn('flex w-full flex-col', LINE_GAP[size], className)}
      {...props}
    >
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          calm={calm}
          radius="full"
          className={cn(LINE_HEIGHT[size], index === lines - 1 && lines > 1 ? 'w-[62%]' : 'w-full')}
        />
      ))}
    </span>
  );
}
const AVATAR_SIZE = { sm: 'size-8', md: 'size-10', lg: 'size-14', xl: 'size-20' } as const;
type SkeletonAvatarProps = Omit<SkeletonProps, 'radius'> & {
  size?: keyof typeof AVATAR_SIZE;
  shape?: 'circle' | 'squircle';
};
function SkeletonAvatar({ size = 'md', shape = 'circle', className, ...props }: SkeletonAvatarProps) {
  return (
    <Skeleton
      data-shape={shape}
      radius={shape === 'circle' ? 'full' : undefined}
      className={cn('shrink-0', AVATAR_SIZE[size], shape === 'squircle' && 'rounded-[30%]', className)}
      {...props}
    />
  );
}
type SkeletonTileProps = Omit<SkeletonProps, 'radius'> & {
  aspect?: string;
};
function SkeletonTile({ aspect = '4 / 5', className, style, ...props }: SkeletonTileProps) {
  return (
    <Skeleton
      radius="xl"
      className={cn('w-full', className)}
      style={{ aspectRatio: aspect, ...style } as CSSProperties}
      {...props}
    />
  );
}
export { Skeleton, SkeletonAvatar, SkeletonText, SkeletonTile, skeletonVariants };
export type { SkeletonProps };
