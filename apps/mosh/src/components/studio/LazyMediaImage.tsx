'use client';
import { Clock, ImageOff } from '@/components/mosh/icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { isAssetExpired } from '@/components/assets/asset-expiry';
import { getBrowserMediaThumbUrl, getBrowserMediaUrl } from './studio.utils';
import { TRANSPARENT_PIXEL } from './studio-conversation-tab.constants';
export function LazyMediaImage({
  src,
  alt,
  className,
  eager = false,
  rootMargin = '420px',
  thumb = false,
  thumbWidth,
  expiresAt,
  onLoad,
  onError,
}: {
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
  rootMargin?: string;
  expiresAt?: string | null;
  thumb?: boolean;
  thumbWidth?: number;
  onLoad?: () => void;
  onError?: () => void;
}) {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [intersectedSrc, setIntersectedSrc] = useState<string | null>(eager ? src : null);
  const [thumbFailedSrc, setThumbFailedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [expiredSrc, setExpiredSrc] = useState<string | null>(null);
  const thumbFailed = thumbFailedSrc === src;
  const failed = failedSrc === src;
  const expiredByClock = isAssetExpired(expiresAt);
  const expired = expiredByClock || expiredSrc === src;
  const useThumb = thumb && !thumbFailed;
  const browserSrc = useMemo(
    () => (useThumb ? getBrowserMediaThumbUrl(src, { width: thumbWidth }) : getBrowserMediaUrl(src)),
    [src, thumbWidth, useThumb],
  );
  const shouldLoad =
    eager ||
    intersectedSrc === src ||
    (typeof window !== 'undefined' && typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (shouldLoad || eager) return;
    const node = imageRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIntersectedSrc(src);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [eager, rootMargin, shouldLoad, src]);
  if (expired) {
    return (
      <span
        className={cn(
          'flex flex-col items-center justify-center gap-1 bg-[color:var(--app-overlay)] text-[color:var(--app-faint)]',
          className,
        )}
        role="img"
        aria-label="Expired"
        title="Expired"
      >
        <Clock className="h-4 w-4" />
        <span className="text-[10px] leading-tight">Expired</span>
      </span>
    );
  }
  if (failed) {
    return (
      <span
        className={cn(
          'flex items-center justify-center bg-[color:var(--app-overlay)] text-[color:var(--app-faint)]',
          className,
        )}
        role="img"
        aria-label={alt}
        title="Couldn't load"
      >
        <ImageOff className="h-4 w-4" />
      </span>
    );
  }
  return (
    <img
      ref={imageRef}
      src={shouldLoad ? browserSrc : TRANSPARENT_PIXEL}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : 'low'}
      className={className}
      onLoad={shouldLoad ? onLoad : undefined}
      onError={
        shouldLoad
          ? () => {
              if (useThumb) {
                setThumbFailedSrc(src);
                return;
              }
              setFailedSrc(src);
              onError?.();
              void fetch(browserSrc, { method: 'HEAD' })
                .then((res) => {
                  if (res.status === 410) setExpiredSrc(src);
                })
                .catch(() => {});
            }
          : undefined
      }
    />
  );
}
