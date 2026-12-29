'use client';
import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
  type DragEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { CircleAlert, ImageUp, RefreshCw, Trash2 } from './icons';
import { cn } from './lib/cn';
import { Button } from './button';
import { Spinner } from './spinner';
type DropzoneStatus = 'idle' | 'uploading' | 'error' | 'done';
type DropzoneRejection = {
  file: File;
  reason: 'type' | 'size' | 'count';
  message: string;
};
type DropzoneProps = Omit<ComponentProps<'div'>, 'onDrop' | 'title'> & {
  accept?: string;
  maxSize?: number;
  multiple?: boolean;
  maxFiles?: number;
  onFiles?: (files: File[]) => void;
  onReject?: (rejections: DropzoneRejection[]) => void;
  status?: DropzoneStatus;
  progress?: number;
  fileName?: string;
  previewUrl?: string | null;
  error?: ReactNode;
  title?: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  buttonLabel?: string;
  onRemove?: () => void;
  onCancel?: () => void;
  disabled?: boolean;
};
const formatBytes = (bytes: number) => {
  if (bytes >= 1024 * 1024) return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
};
function matchesAccept(file: File, accept: string | undefined) {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
    .some((token) => {
      if (token.startsWith('.')) return name.endsWith(token);
      if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
      return type === token;
    });
}
function validateFiles(
  files: File[],
  { accept, maxSize, multiple, maxFiles }: Pick<DropzoneProps, 'accept' | 'maxSize' | 'multiple' | 'maxFiles'>,
) {
  const accepted: File[] = [];
  const rejected: DropzoneRejection[] = [];
  const limit = multiple ? (maxFiles ?? Number.POSITIVE_INFINITY) : 1;
  for (const file of files) {
    if (!matchesAccept(file, accept)) {
      rejected.push({ file, reason: 'type', message: `“${file.name}” isn’t a file type this takes.` });
    } else if (maxSize != null && file.size > maxSize) {
      rejected.push({
        file,
        reason: 'size',
        message: `“${file.name}” is ${formatBytes(file.size)}. The limit is ${formatBytes(maxSize)}.`,
      });
    } else if (accepted.length >= limit) {
      rejected.push({
        file,
        reason: 'count',
        message: multiple
          ? `Only ${limit} files at a time. “${file.name}” was left out.`
          : 'One file at a time. The first one was kept.',
      });
    } else {
      accepted.push(file);
    }
  }
  return { accepted, rejected };
}
function Dropzone({
  accept,
  maxSize,
  multiple = false,
  maxFiles,
  onFiles,
  onReject,
  status = 'idle',
  progress = 0,
  fileName,
  previewUrl,
  error,
  title = 'Drop a photo here',
  hint,
  icon,
  buttonLabel = 'Choose a photo',
  onRemove,
  onCancel,
  disabled = false,
  className,
  onClick,
  ...props
}: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [rejection, setRejection] = useState<string | null>(null);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const hintId = `${baseId}-hint`;
  const accepting = !disabled && (status === 'idle' || status === 'error');
  const shownError = error ?? rejection;
  const state = dragging ? 'dragging' : status === 'idle' && shownError ? 'error' : status;
  const openPicker = () => {
    if (!disabled) inputRef.current?.click();
  };
  const takeFiles = (list: FileList | null) => {
    const files = list ? Array.from(list) : [];
    if (!files.length) return;
    const { accepted, rejected } = validateFiles(files, { accept, maxSize, multiple, maxFiles });
    setRejection(rejected[0]?.message ?? null);
    if (rejected.length) onReject?.(rejected);
    if (accepted.length) onFiles?.(accepted);
  };
  const onDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!accepting || !event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  };
  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!accepting || !event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };
  const onDragLeave = () => {
    if (!dragging) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!accepting) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    takeFiles(event.dataTransfer.files);
  };
  const onInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    takeFiles(event.target.files);
    event.target.value = '';
  };
  const onZoneClick = (event: MouseEvent<HTMLDivElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || !accepting) return;
    if ((event.target as HTMLElement).closest('button, a, input')) return;
    openPicker();
  };
  const input = (
    <input
      ref={inputRef}
      type="file"
      accept={accept}
      multiple={multiple}
      disabled={disabled}
      onChange={onInputChange}
      tabIndex={-1}
      aria-hidden
      className="sr-only"
    />
  );
  if (status === 'done') {
    return (
      <div
        data-slot="dropzone"
        data-state="done"
        className={cn(
          '@container flex items-center gap-4 rounded-[22px] bg-mosh-raised p-3 pr-4 ring-1 ring-inset ring-mosh-raised-line',
          className,
        )}
        {...props}
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={fileName ? `Preview of ${fileName}` : 'Preview'}
            className="aspect-[3/4] w-16 shrink-0 rounded-[14px] object-cover @sm:w-20"
          />
        ) : (
          <span className="grid aspect-[3/4] w-16 shrink-0 place-items-center rounded-[14px] bg-mosh-fg/8 text-mosh-faint @sm:w-20">
            <ImageUp className="size-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-extrabold text-mosh-fg">{fileName ?? 'Photo added'}</p>
          <p className="mt-1 text-[12.5px] font-semibold text-mosh-faint" aria-live="polite">
            Uploaded
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="xs" variant="soft" onClick={openPicker} disabled={disabled}>
              <RefreshCw />
              Replace
            </Button>
            {onRemove ? (
              <Button
                size="xs"
                variant="ghost"
                onClick={onRemove}
                disabled={disabled}
                className="hover:bg-mosh-danger hover:text-mosh-danger-fg"
              >
                <Trash2 />
                Remove
              </Button>
            ) : null}
          </div>
        </div>
        {input}
      </div>
    );
  }
  const outlineTone =
    state === 'dragging'
      ? 'text-mosh-accent-text'
      : state === 'error'
        ? 'text-mosh-danger-text'
        : 'text-mosh-line-strong group-hover/dropzone:text-mosh-fg/45';
  return (
    <div
      data-slot="dropzone"
      data-state={state}
      role="group"
      aria-labelledby={titleId}
      aria-describedby={hint ? hintId : undefined}
      aria-disabled={disabled || undefined}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={onZoneClick}
      className={cn(
        '@container group/dropzone relative isolate rounded-[22px] p-5 text-center transition-colors duration-220 sm:p-6',
        accepting && 'cursor-pointer',
        state === 'dragging' && 'bg-mosh-accent-soft',
        state === 'error' && 'bg-mosh-danger-soft/60',
        state === 'uploading' && 'bg-mosh-fg/4',
        disabled && 'cursor-not-allowed opacity-45',
        className,
      )}
      {...props}
    >
      <svg
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-px -z-10 h-[calc(100%-2px)] w-[calc(100%-2px)] overflow-visible transition-colors duration-220',
          outlineTone,
        )}
      >
        <rect
          width="100%"
          height="100%"
          rx="21"
          ry="21"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="mosh-dropzone-dashes"
        />
      </svg>

      <div className="flex flex-col items-center gap-3 @lg:flex-row @lg:gap-4 @lg:text-left">
        <span
          className={cn(
            'mosh-dropzone-icon grid size-12 shrink-0 place-items-center rounded-full [&_svg]:size-[22px]',
            state === 'error'
              ? 'bg-mosh-danger-soft text-mosh-danger-text'
              : 'bg-mosh-accent-soft text-mosh-accent-text',
          )}
        >
          {state === 'uploading' ? (
            <Spinner size="md" />
          ) : state === 'error' ? (
            <CircleAlert />
          ) : (
            (icon ?? <ImageUp />)
          )}
        </span>

        <div className="min-w-0 flex-1" aria-live="polite">
          {state === 'uploading' ? (
            <>
              <p id={titleId} className="truncate text-[15px] font-extrabold text-mosh-fg">
                {fileName ? `Uploading ${fileName}` : 'Uploading…'}
              </p>
              <div className="mx-auto mt-2.5 flex max-w-[320px] items-center gap-3 @lg:mx-0">
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress)}
                  aria-label="Upload progress"
                  className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-mosh-track"
                >
                  <span
                    className="absolute inset-0 rounded-full bg-mosh-accent-text transition-[translate] duration-300 ease-out"
                    style={{ translate: `${Math.min(100, Math.max(0, progress)) - 100}% 0` }}
                  />
                </div>
                <span className="w-9 shrink-0 text-right text-[12px] font-bold tabular-nums text-mosh-faint">
                  {Math.round(progress)}%
                </span>
              </div>
            </>
          ) : state === 'error' ? (
            <>
              <p id={titleId} className="text-[15px] font-extrabold text-mosh-fg">
                That file didn’t make it
              </p>
              <p className="mt-1 text-[13px] font-semibold leading-snug text-mosh-danger-text">{shownError}</p>
            </>
          ) : (
            <>
              <p id={titleId} className="text-[15px] font-extrabold text-mosh-fg">
                {state === 'dragging' ? 'Let go to add it' : title}
              </p>
              {hint ? (
                <p id={hintId} className="mt-1 text-[13px] leading-snug text-mosh-faint">
                  {hint}
                </p>
              ) : null}
            </>
          )}
        </div>

        {state === 'uploading' ? (
          onCancel ? (
            <Button size="sm" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          ) : null
        ) : (
          <Button
            size="sm"
            variant={state === 'error' ? 'primary' : 'secondary'}
            onClick={openPicker}
            disabled={disabled}
            className="shrink-0"
          >
            {state === 'error' ? 'Try another file' : buttonLabel}
          </Button>
        )}
      </div>
      {input}
    </div>
  );
}
export { Dropzone, formatBytes };
export type { DropzoneProps, DropzoneRejection, DropzoneStatus };
