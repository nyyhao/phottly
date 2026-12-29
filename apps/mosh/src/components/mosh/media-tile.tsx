'use client';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Check, ImageOff, Play } from './icons';
import { cn } from './lib/cn';
import { pauseSafely, playSafely } from './lib/env';
import { composeRefs, useInView, useMediaQuery } from './lib/hooks';
import { Spinner } from './spinner';
const ASPECT = {
  '9/16': 'aspect-[9/16]',
  '4/5': 'aspect-[4/5]',
  '3/4': 'aspect-[3/4]',
  '2/3': 'aspect-[2/3]',
  '1/1': 'aspect-square',
  '3/2': 'aspect-[3/2]',
  '16/9': 'aspect-video',
} as const;
const RADIUS = {
  sm: 'rounded-mosh-sm',
  md: 'rounded-mosh-md',
  lg: 'rounded-mosh-lg',
  xl: 'rounded-mosh-xl',
} as const;
export type MediaTileAspect = keyof typeof ASPECT;
export type MediaTileStatus = 'ready' | 'loading' | 'saving' | 'failed';
type MediaTileProps = Omit<ComponentProps<'div'>, 'children'> & {
  src?: string;
  alt?: string;
  video?: string;
  playback?: 'in-view' | 'hover' | 'off';
  poster?: string;
  media?: ReactNode;
  aspect?: MediaTileAspect;
  radius?: keyof typeof RADIUS;
  status?: MediaTileStatus;
  loadingLabel?: ReactNode;
  progress?: ReactNode;
  failedTitle?: ReactNode;
  failedMessage?: ReactNode;
  failedAction?: ReactNode;
  topStart?: ReactNode;
  topEnd?: ReactNode;
  bottomStart?: ReactNode;
  bottomEnd?: ReactNode;
  caption?: {
    title: ReactNode;
    dek?: ReactNode;
  };
  onOpen?: () => void;
  openLabel?: string;
  selectable?: boolean;
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  appear?: boolean;
  appearIndex?: number;
  imgProps?: Omit<ComponentProps<'img'>, 'src' | 'alt'>;
};
function MediaTile({
  src,
  alt = '',
  video,
  poster,
  playback = 'in-view',
  media: customMedia,
  aspect = '9/16',
  radius = 'md',
  status = 'ready',
  loadingLabel,
  progress,
  failedTitle,
  failedMessage,
  failedAction,
  topStart,
  topEnd,
  bottomStart,
  bottomEnd,
  caption,
  onOpen,
  openLabel,
  selectable = false,
  selected = false,
  onSelectedChange,
  appear = false,
  appearIndex = 0,
  imgProps,
  className,
  style,
  ref,
  onPointerEnter,
  onPointerLeave,
  ...props
}: MediaTileProps) {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [viewRef, inView] = useInView<HTMLDivElement>({ once: false, threshold: 0.35, rootMargin: '0px' });
  const rootRef = useMemo(
    () => composeRefs(ref, video && playback === 'in-view' ? viewRef : undefined),
    [ref, video, playback, viewRef],
  );
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hovering, setHovering] = useState(false);
  const wantsPlay = playback === 'in-view' ? inView : playback === 'hover' ? hovering : false;
  const videoSrc = video && !poster && playback !== 'in-view' && !video.includes('#') ? `${video}#t=0.1` : video;
  const [loadedMedia, setLoadedMedia] = useState<string | null>(null);
  const media = customMedia ? 'custom' : (video ?? src ?? null);
  const loaded = media === null || Boolean(customMedia) || loadedMedia === media || Boolean(video && poster);
  const imgRef = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth > 0) setLoadedMedia(img.getAttribute('src'));
  }, []);
  useEffect(() => {
    const element = videoRef.current;
    if (!element || !video) return;
    if (wantsPlay && !reducedMotion && status === 'ready') {
      playSafely(element);
    } else {
      pauseSafely(element);
    }
  }, [wantsPlay, reducedMotion, status, video]);
  const showMedia = status === 'ready' && media !== null;
  const interactive = selectable ? Boolean(onSelectedChange) : Boolean(onOpen);
  return (
    <div
      ref={rootRef}
      data-slot="media-tile"
      data-status={status}
      data-selected={selected || undefined}
      className={cn(
        'group/tile @container relative isolate overflow-hidden bg-mosh-raised',
        ASPECT[aspect],
        RADIUS[radius],
        appear && 'mosh-tile-in',
        className,
      )}
      style={
        appear ? ({ '--mosh-tile-delay': `${Math.min(appearIndex, 8) * 45}ms`, ...style } as CSSProperties) : style
      }
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovering(true);
        onPointerEnter?.(event);
      }}
      onPointerLeave={(event) => {
        setHovering(false);
        onPointerLeave?.(event);
      }}
      {...props}
    >
      {showMedia ? (
        <div
          className={cn(
            'absolute inset-0 overflow-hidden transition-[scale,border-radius] duration-320 ease-mosh-pop',
            selected && 'scale-[0.9] rounded-mosh-sm',
          )}
        >
          {!loaded ? <span aria-hidden className="mosh-shimmer mosh-shimmer-calm absolute inset-0" /> : null}
          <div className="size-full transition-[scale] duration-500 ease-mosh-out motion-safe:group-hover/tile:scale-[1.03] [&>img]:size-full [&>img]:object-cover [&>video]:size-full [&>video]:object-cover">
            {customMedia ? (
              customMedia
            ) : video ? (
              <video
                ref={videoRef}
                src={videoSrc}
                poster={poster}
                muted
                loop
                playsInline
                preload="metadata"
                aria-label={interactive ? undefined : alt || undefined}
                onLoadedData={() => setLoadedMedia(video)}
                onLoadedMetadata={playback === 'in-view' ? undefined : () => setLoadedMedia(video)}
                className={cn(
                  'size-full object-cover transition-[opacity,filter] duration-500 ease-mosh-out motion-reduce:transition-none',
                  loaded ? 'opacity-100 blur-0' : 'opacity-0 blur-md',
                )}
              />
            ) : (
              <img
                ref={imgRef}
                src={src}
                alt={interactive ? '' : alt}
                loading="lazy"
                decoding="async"
                {...imgProps}
                onLoad={(event) => {
                  setLoadedMedia(src ?? null);
                  imgProps?.onLoad?.(event);
                }}
                className={cn(
                  'size-full object-cover transition-[opacity,filter] duration-500 ease-mosh-out motion-reduce:transition-none',
                  loaded ? 'opacity-100 blur-0' : 'opacity-0 blur-md',
                  imgProps?.className,
                )}
              />
            )}
          </div>
        </div>
      ) : null}

      {status === 'loading' || status === 'saving' ? (
        <>
          <span
            aria-hidden
            className={cn('mosh-shimmer absolute inset-0', status === 'saving' && 'mosh-shimmer-calm')}
          />
          <span
            role="status"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 px-3 text-center"
          >
            <Spinner className={cn('size-6', status === 'saving' ? 'text-mosh-muted' : 'text-mosh-accent-text')} />
            <span className="text-[12.5px] font-bold leading-tight text-mosh-fg/85">
              {loadingLabel ?? (status === 'saving' ? 'Saving…' : 'Generating…')}
            </span>
            {progress ? (
              <span className="text-[11px] font-semibold tabular-nums text-mosh-faint">{progress}</span>
            ) : null}
          </span>
        </>
      ) : null}

      {status === 'failed' ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[color-mix(in_oklab,var(--mosh-danger-text)_7%,transparent)] px-4 text-center">
          <span className="mb-3 grid size-11 place-items-center rounded-full bg-mosh-danger-soft text-mosh-danger-text">
            <ImageOff className="size-5" />
          </span>
          <p className="text-[15px] font-extrabold leading-tight text-mosh-fg @[200px]:text-[16px]">
            {failedTitle ?? 'Couldn’t render this one'}
          </p>
          <p className="mt-1.5 text-[11.5px] font-semibold leading-snug text-mosh-faint">
            {failedMessage ?? 'Credits refunded automatically'}
          </p>
          {failedAction ? <div className="relative z-20 mt-3.5">{failedAction}</div> : null}
        </div>
      ) : null}

      {interactive && status !== 'loading' && status !== 'saving' ? (
        <button
          type="button"
          aria-label={
            selectable ? `Select${alt ? `: ${alt}` : ''}` : (openLabel ?? `Open${alt ? `: ${alt}` : ''}`)
          }
          aria-pressed={selectable ? selected : undefined}
          onClick={() => (selectable ? onSelectedChange?.(!selected) : onOpen?.())}
          className="mosh-focus-inset absolute inset-0 z-[5] cursor-pointer rounded-[inherit]"
        />
      ) : null}

      {caption ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[6] bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3 pt-12 text-white @[260px]:p-4 @[260px]:pt-16 @[420px]:p-6 @[420px]:pt-24">
          <p className="mosh-display text-[20px] leading-[0.95] @[260px]:text-[28px] @[420px]:text-[40px]">
            {caption.title}
          </p>
          {caption.dek ? (
            <p className="mt-1.5 max-w-[36ch] text-[12.5px] font-medium leading-snug text-white/85 @[260px]:text-[14px]">
              {caption.dek}
            </p>
          ) : null}
        </div>
      ) : null}

      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 z-10 rounded-[inherit] ring-inset transition-[box-shadow] duration-220',
          selected ? 'ring-2 ring-mosh-primary' : 'ring-1 ring-mosh-raised-line',
        )}
      />

      {selectable ? (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute left-2.5 top-2.5 z-20 grid size-7 place-items-center rounded-full transition-[background-color,box-shadow] duration-220 ease-mosh-pop',
            selected
              ? 'bg-mosh-pink text-mosh-ink'
              : 'bg-mosh-ink/35 ring-2 ring-inset ring-white/85 backdrop-blur-sm',
          )}
        >
          {selected ? <Check className="size-4 animate-mosh-pop-in" /> : null}
        </span>
      ) : null}

      {topStart ? (
        <div
          className={cn('absolute top-2.5 z-20 flex items-center gap-1.5', selectable ? 'left-11' : 'left-2.5')}
        >
          {topStart}
        </div>
      ) : null}

      {topEnd && status !== 'loading' && status !== 'saving' ? (
        <div className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1.5 transition-opacity duration-200 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within/tile:opacity-100 [@media(hover:hover)]:group-hover/tile:opacity-100 [@media(hover:hover)]:has-data-[state=open]:opacity-100">
          {topEnd}
        </div>
      ) : null}

      {bottomStart || bottomEnd ? (
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-20 flex items-end justify-between gap-2 [&>*]:pointer-events-auto">
          {bottomStart ? <div className="flex min-w-0 items-center gap-1.5">{bottomStart}</div> : <span />}
          {bottomEnd ? <div className="flex shrink-0 items-center gap-1.5">{bottomEnd}</div> : null}
        </div>
      ) : null}

      {video && !customMedia && reducedMotion && showMedia ? (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-2.5 right-2.5 z-20 grid size-8 place-items-center rounded-full bg-white/90 text-mosh-ink"
        >
          <Play className="size-3.5 fill-current" />
        </span>
      ) : null}
    </div>
  );
}
export { MediaTile };
export type { MediaTileProps };
