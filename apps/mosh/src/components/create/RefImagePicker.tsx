'use client';
import { useAiConsent } from '@/providers/AiConsentContext';
import { useCallback, useRef, useState } from 'react';
import { ImagePlus, X } from '@/components/mosh/icons';
import { Dropzone } from '@/components/mosh/dropzone';
import { FieldButton } from '@/components/mosh/field-button';
import { IconButton } from '@/components/mosh/icon-button';
import { MediaTile } from '@/components/mosh/media-tile';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/mosh/popover';
import { Spinner } from '@/components/mosh/spinner';
import { toast } from '@/components/mosh/toast';
import { uploadAssetResponse } from '@/contracts/media';
import { apiClient, paths } from '@/features/api';
type UploadedRef = {
  assetId: string;
  url: string;
  thumbnailUrl: string | null;
};
export function RefImagePicker({
  refs,
  onChange,
  maxImages,
  label = 'Reference images',
  compact = false,
}: {
  refs: UploadedRef[];
  onChange: (refs: UploadedRef[]) => void;
  maxImages: number;
  label?: string;
  compact?: boolean;
}) {
  const { ensureConsent } = useAiConsent();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      if (!(await ensureConsent())) return;
      setError(null);
      if (compact && refs.length + files.length > maxImages) {
        toast.error(`This model takes up to ${maxImages} reference images.`);
      }
      setUploading(true);
      const next = [...refs];
      try {
        for (const file of files) {
          if (next.length >= maxImages) break;
          try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('purpose', 'reference');
            formData.append('name', file.name);
            const asset = await apiClient.request({
              method: 'POST',
              path: paths.assets(),
              formData,
              response: uploadAssetResponse,
            });
            next.push({
              assetId: asset.id,
              url: paths.assetContent(asset.id, 'original'),
              thumbnailUrl: paths.assetContent(asset.id, 'thumbnail'),
            });
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Upload failed.';
            setError(message);
            if (compact) toast.error('Upload failed', { description: message });
          }
        }
        onChange(next);
      } finally {
        setUploading(false);
        if (inputRef.current) inputRef.current.value = '';
      }
    },
    [ensureConsent, refs, maxImages, onChange, compact],
  );
  const removeRef = (assetId: string) => onChange(refs.filter((entry) => entry.assetId !== assetId));
  if (compact) {
    const input = (
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={maxImages > 1}
        hidden
        onChange={(event) => void handleFiles(Array.from(event.target.files ?? []))}
      />
    );
    const openPicker = () => inputRef.current?.click();
    if (maxImages === 1) {
      return (
        <div className="flex items-center gap-1.5">
          {refs.map((ref) => (
            <div key={ref.assetId} className="relative size-9 shrink-0">
              <MediaTile src={ref.thumbnailUrl ?? ref.url} alt="" aspect="1/1" radius="sm" />
              <IconButton
                aria-label="Remove reference image"
                variant="overlay"
                size="xs"
                onClick={() => removeRef(ref.assetId)}
                className="absolute -right-1.5 -top-1.5 size-5 [&_svg:not([class*=size-])]:size-2.5"
              >
                <X />
              </IconButton>
            </div>
          ))}
          {refs.length < maxImages ? (
            <button
              type="button"
              onClick={openPicker}
              disabled={uploading}
              aria-label={label}
              className="mosh-focus mosh-press flex size-11 shrink-0 items-center justify-center rounded-[14px] text-mosh-muted outline-dashed outline-1 -outline-offset-1 outline-mosh-line-strong transition-colors hover:bg-mosh-fg/5 hover:text-mosh-fg disabled:pointer-events-none disabled:opacity-45"
            >
              {uploading ? <Spinner size="sm" /> : <ImagePlus className="size-[18px]" />}
            </button>
          ) : null}
          {input}
        </div>
      );
    }
    const thumb =
      refs.length === 0 ? (
        <ImagePlus />
      ) : refs.length === 1 ? (
        <img src={refs[0].thumbnailUrl ?? refs[0].url} alt="" />
      ) : (
        <span className="relative block size-full">
          {refs.slice(0, 3).map((ref, index) => (
            <img
              key={ref.assetId}
              src={ref.thumbnailUrl ?? ref.url}
              alt=""
              className="absolute top-1/2 size-[22px] -translate-y-1/2 rounded-[7px] object-cover ring-1 ring-mosh-ink"
              style={{ left: index * 6, zIndex: 10 - index }}
            />
          ))}
        </span>
      );
    return (
      <Popover>
        <PopoverTrigger asChild>
          <FieldButton
            caption={label}
            value={uploading ? 'Adding…' : refs.length > 0 ? `${refs.length} of ${maxImages}` : 'Add'}
            thumb={thumb}
            empty={refs.length === 0}
            aria-label={`${label}: ${refs.length} of ${maxImages} added`}
            className="w-[140px]"
          />
        </PopoverTrigger>
        <PopoverContent side="top" align="start" className="w-[264px] p-3">
          {refs.length === 0 ? (
            <button
              type="button"
              onClick={openPicker}
              disabled={uploading}
              className="mosh-focus mosh-press flex w-full items-center gap-2.5 rounded-[14px] p-2 text-left outline-dashed outline-1 -outline-offset-1 outline-mosh-line-strong transition-colors hover:bg-mosh-fg/5 disabled:pointer-events-none disabled:opacity-45"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-mosh-fg/8 text-mosh-muted">
                {uploading ? <Spinner size="sm" /> : <ImagePlus className="size-4" />}
              </span>
              <span className="min-w-0">
                <span className="block text-[12.5px] font-extrabold leading-tight text-mosh-fg">
                  {uploading ? 'Uploading…' : 'Add photos'}
                </span>
                <span className="mt-0.5 block text-[11px] font-semibold leading-tight text-mosh-faint">
                  Up to {maxImages} — the model sees them with your prompt
                </span>
              </span>
            </button>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {refs.map((ref) => (
                <div key={ref.assetId} className="relative">
                  <MediaTile src={ref.thumbnailUrl ?? ref.url} alt="" aspect="1/1" radius="sm" />
                  <IconButton
                    aria-label="Remove reference image"
                    variant="overlay"
                    size="xs"
                    onClick={() => removeRef(ref.assetId)}
                    className="absolute -right-1 -top-1 size-5 [&_svg:not([class*=size-])]:size-2.5"
                  >
                    <X />
                  </IconButton>
                </div>
              ))}
              {refs.length < maxImages ? (
                <button
                  type="button"
                  onClick={openPicker}
                  disabled={uploading}
                  aria-label="Add reference image"
                  className="mosh-focus mosh-press grid aspect-square w-full place-items-center rounded-mosh-sm text-mosh-muted outline-dashed outline-1 -outline-offset-1 outline-mosh-line-strong transition-colors hover:bg-mosh-fg/5 hover:text-mosh-fg disabled:pointer-events-none disabled:opacity-45"
                >
                  {uploading ? <Spinner size="sm" /> : <ImagePlus className="size-4" />}
                </button>
              ) : null}
            </div>
          )}
          {error ? (
            <p role="alert" className="mt-2.5 text-[11.5px] font-semibold leading-snug text-mosh-danger-text">
              {error}
            </p>
          ) : null}
        </PopoverContent>
        {input}
      </Popover>
    );
  }
  return (
    <div>
      <p className="mosh-kicker mb-1.5 text-mosh-faint">{label}</p>
      {refs.length > 0 ? (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {refs.map((ref) => (
            <div key={ref.assetId} className="relative size-14 shrink-0">
              <MediaTile src={ref.thumbnailUrl ?? ref.url} alt="" aspect="1/1" radius="sm" />
              <IconButton
                aria-label="Remove reference image"
                variant="overlay"
                size="xs"
                onClick={() => removeRef(ref.assetId)}
                className="absolute -right-1.5 -top-1.5"
              >
                <X />
              </IconButton>
            </div>
          ))}
        </div>
      ) : null}
      {refs.length < maxImages ? (
        <Dropzone
          accept="image/*"
          multiple={maxImages > 1}
          maxFiles={maxImages - refs.length}
          status={uploading ? 'uploading' : 'idle'}
          error={error}
          title="Drop a photo here"
          hint={label}
          buttonLabel="Choose a photo"
          onFiles={(files) => void handleFiles(files)}
        />
      ) : null}
    </div>
  );
}
export type { UploadedRef };
