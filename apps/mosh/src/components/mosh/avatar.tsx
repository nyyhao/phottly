'use client';
import {
  Children,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './lib/cn';
const avatarVariants = cva(
  'relative isolate inline-grid shrink-0 select-none grid-cols-[100%] grid-rows-[100%] place-items-center bg-mosh-pink font-mosh-display font-extrabold uppercase leading-none text-mosh-ink ring-[length:var(--mosh-avatar-ring-width,0px)] ring-[color:var(--mosh-avatar-ring,var(--mosh-bg))]',
  {
    variants: {
      size: {
        xs: 'size-6 text-[9px]',
        sm: 'size-8 text-[11px]',
        md: 'size-10 text-[14px]',
        lg: 'size-14 text-[19px]',
        xl: 'size-20 text-[27px]',
      },
      shape: {
        circle: 'rounded-full',
        squircle: 'rounded-[30%]',
      },
    },
    defaultVariants: { size: 'md', shape: 'circle' },
  },
);
type AvatarSize = NonNullable<VariantProps<typeof avatarVariants>['size']>;
type AvatarShape = NonNullable<VariantProps<typeof avatarVariants>['shape']>;
const AvatarGroupContext = createContext<{
  size?: AvatarSize;
  shape?: AvatarShape;
  stacked: boolean;
}>({ stacked: false });
const STATUS = {
  online: { className: 'bg-mosh-pink', label: 'Online' },
  busy: { className: 'bg-mosh-amber', label: 'Busy' },
  offline: { className: 'bg-mosh-faint', label: 'Offline' },
} as const;
function initialsOf(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '·';
  return (words.length === 1 ? words[0].slice(0, 2) : `${words[0][0]}${words[words.length - 1][0]}`).toUpperCase();
}
type AvatarProps = Omit<ComponentProps<'span'>, 'children'> &
  VariantProps<typeof avatarVariants> & {
    src?: string | null;
    name: string;
    status?: keyof typeof STATUS;
    generating?: boolean;
    fallback?: ReactNode;
    image?: ReactNode;
    selected?: boolean;
  };
function Avatar({
  src,
  name,
  status,
  generating = false,
  fallback,
  image,
  selected = false,
  size,
  shape,
  className,
  ...props
}: AvatarProps) {
  const group = useContext(AvatarGroupContext);
  const resolvedSize = size ?? group.size ?? 'md';
  const resolvedShape = shape ?? group.shape ?? 'circle';
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = !image && Boolean(src) && failedSrc !== src;
  const loaded = Boolean(src) && loadedSrc === src;
  const imgRef = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth > 0) setLoadedSrc(img.getAttribute('src'));
  }, []);
  const label = [name, status ? STATUS[status].label : null, generating ? 'photos rendering' : null]
    .filter(Boolean)
    .join(', ');
  return (
    <span
      role="img"
      aria-label={label}
      data-slot="avatar"
      data-generating={generating || undefined}
      data-selected={selected || undefined}
      className={cn(
        avatarVariants({ size: resolvedSize, shape: resolvedShape }),
        selected && 'outline-2 outline-offset-2 outline-mosh-pink',
        group.stacked
          ? '[--mosh-avatar-ring-width:2px] transition-[translate] duration-220 ease-mosh-pop motion-safe:hover:z-10 motion-safe:hover:-translate-y-1'
          : '[--mosh-avatar-ring-width:0px]',
        generating && 'mosh-avatar-generating',
        className,
      )}
      {...props}
    >
      <span aria-hidden className="col-start-1 row-start-1 tracking-[-0.02em]">
        {fallback ?? initialsOf(name)}
      </span>
      {image ? (
        <span
          aria-hidden
          className="col-start-1 row-start-1 size-full overflow-hidden rounded-[inherit] [&>img]:size-full [&>img]:object-cover"
        >
          {image}
        </span>
      ) : null}
      {showImage ? (
        <img
          ref={imgRef}
          src={src ?? undefined}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={() => setLoadedSrc(src ?? null)}
          onError={() => setFailedSrc(src ?? null)}
          className={cn(
            'col-start-1 row-start-1 size-full rounded-[inherit] object-cover transition-opacity duration-320 ease-mosh-out',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      ) : null}
      {status ? (
        <span
          aria-hidden
          className={cn(
            'absolute bottom-0 right-0 size-[27%] min-h-2 min-w-2 rounded-full ring-2 ring-[color:var(--mosh-avatar-ring,var(--mosh-bg))]',
            resolvedShape === 'squircle' && '-bottom-[3%] -right-[3%]',
            STATUS[status].className,
          )}
        />
      ) : null}
    </span>
  );
}
const OVERLAP: Record<AvatarSize, string> = {
  xs: '-space-x-1.5',
  sm: '-space-x-2',
  md: '-space-x-2.5',
  lg: '-space-x-3.5',
  xl: '-space-x-5',
};
type AvatarGroupProps = ComponentProps<'div'> & {
  size?: AvatarSize;
  shape?: AvatarShape;
  max?: number;
};
function AvatarGroup({ size = 'md', shape, max, className, children, ...props }: AvatarGroupProps) {
  const items = Children.toArray(children).filter(isValidElement);
  const visible = max !== undefined ? items.slice(0, max) : items;
  const hidden = items.length - visible.length;
  return (
    <AvatarGroupContext.Provider value={{ size, shape, stacked: true }}>
      <div
        data-slot="avatar-group"
        className={cn('flex items-center [--mosh-avatar-ring:var(--mosh-bg)]', OVERLAP[size], className)}
        {...props}
      >
        {visible}
        {hidden > 0 ? (
          <span
            role="img"
            data-slot="avatar-overflow"
            aria-label={`${hidden} more`}
            className={cn(
              avatarVariants({ size, shape: shape ?? 'circle' }),
              'bg-mosh-invert font-mosh-body font-extrabold normal-case tabular-nums text-mosh-invert-fg [--mosh-avatar-ring-width:2px]',
              size === 'xs' || size === 'sm' ? 'text-[10px]' : '',
            )}
          >
            +{hidden}
          </span>
        ) : null}
      </div>
    </AvatarGroupContext.Provider>
  );
}
export { Avatar, AvatarGroup, avatarVariants };
export type { AvatarGroupProps, AvatarProps };
