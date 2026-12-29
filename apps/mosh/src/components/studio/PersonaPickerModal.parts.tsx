'use client';
import { errorMessage } from '@/lib/errors';
import { useState } from 'react';
import { Camera, Check, ChevronRight, Crown, Trash2, Upload } from '@/components/mosh/icons';
import {
  Alert,
  AlertActions,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
} from '@/components/mosh/alert';
import { Button } from '@/components/mosh/button';
import { Card, CardMedia } from '@/components/mosh/card';
import { Dropzone } from '@/components/mosh/dropzone';
import { Field, FieldError } from '@/components/mosh/field';
import { IconButton } from '@/components/mosh/icon-button';
import { Input } from '@/components/mosh/input';
import { Spinner } from '@/components/mosh/spinner';
import { cn } from '@/lib/utils';
import { PERSONA_NAME_MAX_LENGTH, trimPersonaDisplayName } from './studio.utils';
import type { PersonaItem } from './PersonaPickerModal.types';
export function PickerUploadBlock({
  canUploadCustomPersona,
  hasPhotos,
  onUpload,
  uploading,
  uploadError,
  onClose,
  onOpenUpgrade,
}: {
  canUploadCustomPersona: boolean;
  hasPhotos: boolean;
  onUpload: (file: File, name: string) => Promise<void>;
  uploading: boolean;
  uploadError: string | null;
  onClose: () => void;
  onOpenUpgrade?: () => void;
}) {
  const [expanded, setExpanded] = useState(!hasPhotos && canUploadCustomPersona);
  const [name, setName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  if (!canUploadCustomPersona) {
    return (
      <Alert variant="promo">
        <AlertIcon>
          <Crown />
        </AlertIcon>
        <AlertContent>
          <p className="mosh-kicker text-[10px] text-mosh-ink/60">Studio plan</p>
          <AlertTitle className="mt-1">Upload your own face</AlertTitle>
          <AlertDescription>Included with Studio, Atelier and Maison.</AlertDescription>
        </AlertContent>
        <AlertActions>
          <Button
            size="sm"
            onClick={() => {
              onClose();
              onOpenUpgrade?.();
            }}
          >
            <Crown />
            Upgrade
          </Button>
        </AlertActions>
      </Alert>
    );
  }
  const trimmedName = name.trim();
  const canSubmit = Boolean(file) && trimmedName.length > 0 && !uploading;
  const clearFile = () => {
    setFile(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };
  const reset = () => {
    clearFile();
    setName('');
    setLocalError(null);
  };
  const handleSubmit = async () => {
    if (!trimmedName) {
      setLocalError('Give this avatar a name first.');
      return;
    }
    if (!file) {
      setLocalError('Choose a reference image first.');
      return;
    }
    setLocalError(null);
    try {
      await onUpload(file, trimmedName);
      setExpanded(false);
      reset();
    } catch (error) {
      setLocalError(errorMessage(error, 'Failed to upload photo.'));
    }
  };
  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="mosh-focus flex w-full items-center gap-3 rounded-mosh-md border border-dashed border-mosh-line-strong bg-mosh-raised p-3 text-left transition-colors hover:bg-mosh-fg/5"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mosh-primary text-mosh-primary-fg">
          <Upload className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="mosh-kicker block text-mosh-faint">upload</span>
          <span className="mt-0.5 block text-[13.5px] font-bold leading-snug text-mosh-fg">
            {hasPhotos ? 'Upload another influencer photo' : 'Upload your influencer photo'}
          </span>
        </span>
      </button>
    );
  }
  return (
    <div className="space-y-3 rounded-mosh-lg bg-mosh-raised p-4 ring-1 ring-inset ring-mosh-raised-line">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-mosh-primary text-mosh-primary-fg">
          <Upload className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold text-mosh-fg">Upload your influencer</p>
        </div>
        <Button
          size="xs"
          variant="ghost"
          onClick={() => {
            setExpanded(false);
            reset();
          }}
        >
          Cancel
        </Button>
      </div>

      <Field label="Avatar name" required>
        <Input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setLocalError(null);
          }}
          placeholder="Avatar name, e.g. Maya"
          maxLength={PERSONA_NAME_MAX_LENGTH}
        />
      </Field>

      <Dropzone
        accept="image/*"
        disabled={uploading}
        status={file ? 'done' : 'idle'}
        fileName={file?.name}
        previewUrl={previewUrl}
        title="Choose a photo"
        hint="JPG, PNG or WEBP"
        buttonLabel="Choose a photo"
        onFiles={(files) => {
          const picked = files[0];
          clearFile();
          setFile(picked);
          setPreviewUrl(URL.createObjectURL(picked));
          setLocalError(null);
        }}
        onRemove={clearFile}
      />

      {localError || uploadError ? <FieldError role="alert">{localError ?? uploadError}</FieldError> : null}

      {file && !trimmedName && !localError && !uploadError && (
        <p className="text-[12px] text-mosh-muted">Give this avatar a name to add them to the cast.</p>
      )}

      <Button
        block
        onClick={() => void handleSubmit()}
        disabled={!canSubmit}
        loading={uploading}
        loadingText="Uploading…"
      >
        <Upload />
        Add to cast
      </Button>
    </div>
  );
}
export function PickerSection({
  title,
  items,
  selectedValue,
  onSelect,
  onDelete,
  deletingId,
  onManage,
}: {
  title: string | null;
  items: PersonaItem[];
  selectedValue: string;
  onSelect: (item: PersonaItem) => void;
  onDelete?: (id: string) => Promise<void>;
  deletingId?: string | null;
  onManage?: (id: string) => void;
}) {
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      {title && <h3 className="mosh-kicker text-mosh-faint">{title}</h3>}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {items.map((item) => {
          const isSelected = selectedValue === `asset:${item.id}`;
          const isArmed = armedDeleteId === item.id;
          const isDeleting = deletingId === item.id;
          return (
            <Card
              key={item.id}
              role="button"
              tabIndex={0}
              size="sm"
              interactive
              onClick={() => onSelect(item)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelect(item);
                }
              }}
              onMouseLeave={() => {
                if (isArmed) setArmedDeleteId(null);
              }}
              className={cn(isDeleting && 'pointer-events-none opacity-50')}
            >
              <CardMedia bleed className="aspect-[3/4]">
                {item.url ? (
                  <img src={item.url} alt={item.name} />
                ) : (
                  <div className="grid h-full w-full place-items-center">
                    <Camera className="size-6 text-mosh-faint" />
                  </div>
                )}

                {isSelected && (
                  <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-mosh-primary text-mosh-primary-fg">
                    <Check className="size-3.5" />
                  </span>
                )}

                {onDelete && (
                  <button
                    type="button"
                    aria-label={isArmed ? `Confirm delete ${item.name}` : `Delete ${item.name}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (isDeleting) return;
                      if (!isArmed) {
                        setArmedDeleteId(item.id);
                        return;
                      }
                      setArmedDeleteId(null);
                      void onDelete(item.id);
                    }}
                    className={cn(
                      'mosh-focus absolute left-1.5 top-1.5 flex h-6 items-center justify-center gap-1 rounded-full text-white transition-colors',
                      isArmed ? 'bg-mosh-danger px-2' : 'w-6 bg-mosh-ink/60',
                    )}
                  >
                    {isDeleting ? (
                      <Spinner size="sm" />
                    ) : (
                      <>
                        <Trash2 className="size-3.5" />
                        {isArmed && <span className="text-[10.5px] font-semibold">Sure?</span>}
                      </>
                    )}
                  </button>
                )}
              </CardMedia>
              <div className="flex items-center gap-1.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] text-mosh-fg" title={item.name}>
                    {trimPersonaDisplayName(item.name, 24)}
                  </p>
                  {item.subtitle && (
                    <p className="mosh-kicker mt-0.5 text-[10px] text-mosh-faint">{item.subtitle}</p>
                  )}
                </div>
                {onManage && (
                  <IconButton
                    aria-label={`Manage ${item.name}'s photos and angles`}
                    variant="ghost"
                    size="xs"
                    onClick={(event) => {
                      event.stopPropagation();
                      onManage(item.id);
                    }}
                  >
                    <ChevronRight className="size-3.5" />
                  </IconButton>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
