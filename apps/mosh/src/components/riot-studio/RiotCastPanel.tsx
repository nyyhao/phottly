'use client';
import { useRef, useState } from 'react';
import { ArrowLeft, Check, RefreshCw, Star, Trash2, User, X } from '@/components/mosh/icons';
import { Alert, AlertContent, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Avatar } from '@/components/mosh/avatar';
import { Button } from '@/components/mosh/button';
import { IconButton } from '@/components/mosh/icon-button';
import { cn } from '@/lib/utils';
import {
  PERSONA_ANGLE_SLOTS,
  PERSONA_MAX_BASES,
  PERSONA_TILE_THUMB_WIDTH,
  type PersonaAngleSlot,
} from '@/components/studio/persona-references';
import { PERSONA_NAME_MAX_LENGTH, getCastMemberDisplayName } from '@/components/studio/studio.utils';
import { LazyMediaImage } from '@/components/studio/LazyMediaImage';
import {
  ANGLE_LABEL,
  PersonaAddTile,
  PersonaPhotoTile,
  type PersonaTileMenuItem,
} from '@/components/studio/persona-tiles';
import { PickerUploadBlock } from '@/components/studio/PersonaPickerModal.parts';
import type { PersonaCastEntry } from '@/components/studio/PersonaPickerModal.types';
type ArmedRemoval = {
  assetId: string;
  kind: 'photo' | 'angle';
} | null;
function PanelSection({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-mosh-line pt-5 first:border-t-0 first:pt-0">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="mosh-kicker text-mosh-faint">{title}</h3>
        {hint ? <span className="text-[11px] font-semibold text-mosh-faint">{hint}</span> : null}
      </div>
      {children}
    </section>
  );
}
export function RiotNewFacePanel({
  onBack,
  canUploadCustomPersona,
  onUploadCustomPersona,
  onOpenUpgrade,
  uploading,
  uploadError,
}: {
  onBack: () => void;
  canUploadCustomPersona: boolean;
  onUploadCustomPersona?: (file: File, name: string) => Promise<void>;
  onOpenUpgrade?: () => void;
  uploading: boolean;
  uploadError: string | null;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-3 border-b border-mosh-line px-4 py-4">
        <IconButton onClick={onBack} aria-label="Back to the cast" variant="ghost" className="shrink-0">
          <ArrowLeft />
        </IconButton>
        <div className="min-w-0">
          <p className="mosh-kicker text-mosh-accent-text">Cast</p>
          <h2 className="mosh-display mt-1 text-[28px] leading-none text-mosh-fg">New face</h2>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        <p className="mb-5 text-[14.5px] leading-snug text-mosh-muted">One clear photo of a face.</p>
        {onUploadCustomPersona && (
          <PickerUploadBlock
            canUploadCustomPersona={canUploadCustomPersona}
            hasPhotos={false}
            onUpload={onUploadCustomPersona}
            uploading={uploading}
            uploadError={uploadError}
            onClose={onBack}
            onOpenUpgrade={onOpenUpgrade}
          />
        )}
      </div>
    </div>
  );
}
export function RiotCastPanel({
  persona,
  isShooting,
  activeBaseAssetId,
  timelineBaseUrl,
  onClearBaseRef,
  onBack,
  onPickBase,
  onRename,
  onSetThumbnail,
  onUploadBase,
  onUploadAngle,
  onDeleteExtra,
  onDeletePersona,
  busyId = null,
  uploading = false,
  uploadTarget = null,
  error = null,
}: {
  persona: PersonaCastEntry;
  isShooting: boolean;
  activeBaseAssetId: string | null;
  timelineBaseUrl: string | null;
  onClearBaseRef: () => void;
  onBack: () => void;
  onPickBase: (personaId: string, assetId: string) => void;
  onRename: (personaId: string, name: string) => void;
  onSetThumbnail: (personaId: string, assetId: string) => void;
  onUploadBase: (personaId: string) => void;
  onUploadAngle: (personaId: string, slot: PersonaAngleSlot) => void;
  onDeleteExtra: (assetId: string) => void;
  onDeletePersona: (personaId: string) => void;
  busyId?: string | null;
  uploading?: boolean;
  uploadTarget?: 'base' | PersonaAngleSlot | null;
  error?: string | null;
}) {
  const personaId = persona.anchor.id;
  const full = getCastMemberDisplayName(persona.anchor, 'Your photo');
  const [armed, setArmed] = useState<ArmedRemoval>(null);
  const [draftName, setDraftName] = useState(full);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [prevPersonaId, setPrevPersonaId] = useState(personaId);
  if (personaId !== prevPersonaId) {
    setPrevPersonaId(personaId);
    setDraftName(full);
    setArmed(null);
  }
  const currentThumb =
    (
      persona.anchor.metadata as {
        thumbAssetId?: unknown;
      } | null
    )?.thumbAssetId ?? null;
  const nameDirty = draftName.trim().length > 0 && draftName.trim() !== full;
  const commitName = () => {
    if (!nameDirty) return;
    onRename(personaId, draftName.trim());
  };
  const castPhotoItem = (assetId: string, isThumb: boolean): PersonaTileMenuItem => ({
    key: 'cast',
    label: isThumb ? 'Cast photo' : 'Use as cast photo',
    icon: <Star className="h-3.5 w-3.5" style={{ fill: isThumb ? 'currentColor' : 'transparent' }} />,
    disabled: isThumb,
    onSelect: () => onSetThumbnail(personaId, assetId),
  });
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-mosh-line px-4 py-4">
        <div className="flex items-center gap-3">
          <IconButton onClick={onBack} aria-label="Back to the cast" variant="ghost" className="shrink-0">
            <ArrowLeft />
          </IconButton>
          <Avatar
            name={full}
            size="md"
            className="shrink-0 bg-mosh-raised-2"
            selected
            fallback={<User className="size-5 text-mosh-muted" />}
            image={
              <LazyMediaImage
                src={persona.thumbUrl}
                alt=""
                thumb
                thumbWidth={PERSONA_TILE_THUMB_WIDTH}
                eager
                className="size-full object-cover"
              />
            }
          />
          <div className="relative min-w-0 flex-1">
            <p className="mosh-kicker text-[9.5px] text-mosh-accent-text">
              {isShooting ? 'in thread · rename below' : 'cast · rename below'}
            </p>
            <input
              ref={inputRef}
              size={1}
              value={draftName}
              onChange={(event) => setDraftName(event.target.value.slice(0, PERSONA_NAME_MAX_LENGTH))}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  commitName();
                  inputRef.current?.blur();
                }
                if (event.key === 'Escape') {
                  event.stopPropagation();
                  setDraftName(full);
                }
              }}
              onBlur={commitName}
              aria-label="Persona name"
              className="mosh-display mosh-focus mt-1 w-full border-b-2 border-transparent bg-transparent pr-9 text-[24px] leading-none text-mosh-fg hover:border-mosh-line-strong focus:border-mosh-primary focus:outline-none"
            />
            {nameDirty && (
              <IconButton
                onClick={commitName}
                aria-label="Save name"
                variant="primary"
                size="xs"
                className="absolute bottom-0.5 right-0"
              >
                <Check />
              </IconButton>
            )}
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        <div className="flex flex-col gap-6">
          <PanelSection title="Starting photo" hint={`${persona.bases.length}/${PERSONA_MAX_BASES}`}>
            <div className="grid grid-cols-3 gap-2">
              {timelineBaseUrl && (
                <PersonaPhotoTile
                  url={timelineBaseUrl}
                  alt="Starting from a past shot"
                  selected
                  eager
                  badge="From a shot"
                  menuLabel="Past-shot options"
                  menuItems={[
                    {
                      key: 'clear',
                      label: 'Stop using it',
                      icon: <X className="h-3.5 w-3.5" />,
                      onSelect: onClearBaseRef,
                    },
                  ]}
                />
              )}
              {persona.bases.map((base) => {
                const isThumb = base.isAnchor
                  ? currentThumb === null || currentThumb === personaId
                  : currentThumb === base.id;
                const selected =
                  isShooting &&
                  !timelineBaseUrl &&
                  (base.isAnchor ? activeBaseAssetId === null : activeBaseAssetId === base.id);
                const menuItems: PersonaTileMenuItem[] = [castPhotoItem(base.id, isThumb)];
                if (!base.isAnchor) {
                  menuItems.push({
                    key: 'remove',
                    label: 'Remove photo',
                    icon: <Trash2 className="h-3.5 w-3.5" />,
                    danger: true,
                    onSelect: () => setArmed({ assetId: base.id, kind: 'photo' }),
                  });
                }
                return (
                  <PersonaPhotoTile
                    key={base.id}
                    url={base.url}
                    alt={base.name ?? `${full} photo`}
                    eager
                    selected={selected}
                    busy={busyId === base.id}
                    onSelect={() => onPickBase(personaId, base.id)}
                    menuLabel={`Options for this photo of ${full}`}
                    menuItems={menuItems}
                    confirm={
                      armed?.assetId === base.id && armed.kind === 'photo'
                        ? {
                            question: 'Remove this photo?',
                            confirmLabel: 'Remove',
                            onConfirm: () => {
                              setArmed(null);
                              onDeleteExtra(base.id);
                            },
                            onCancel: () => setArmed(null),
                          }
                        : undefined
                    }
                  />
                );
              })}
              {persona.bases.length < PERSONA_MAX_BASES && (
                <PersonaAddTile
                  label={`Add a photo for ${full}`}
                  title="Add photo"
                  onClick={() => onUploadBase(personaId)}
                  disabled={uploading}
                  busy={uploading && uploadTarget === 'base'}
                />
              )}
            </div>
            <p className="mt-2.5 text-[12px] leading-snug text-mosh-faint">Tap a photo to shoot from it.</p>
          </PanelSection>

          <PanelSection title="Face angles" hint="optional">
            <div className="grid grid-cols-3 gap-2">
              {PERSONA_ANGLE_SLOTS.map((slot) => {
                const filled = persona.angles.find((angle) => angle.slot === slot);
                return (
                  <div key={slot}>
                    <p
                      className={cn(
                        'mb-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em]',
                        filled ? 'text-mosh-accent-text' : 'text-mosh-faint',
                      )}
                    >
                      {ANGLE_LABEL[slot]}
                    </p>
                    {filled ? (
                      <PersonaPhotoTile
                        url={filled.url}
                        alt={`${ANGLE_LABEL[slot]} angle of ${full}`}
                        eager
                        busy={busyId === filled.id}
                        menuLabel={`Options for the ${ANGLE_LABEL[slot]} angle`}
                        menuItems={[
                          {
                            key: 'replace',
                            label: 'Replace photo',
                            icon: <RefreshCw className="h-3.5 w-3.5" />,
                            onSelect: () => onUploadAngle(personaId, slot),
                          },
                          castPhotoItem(filled.id, currentThumb === filled.id),
                          {
                            key: 'remove',
                            label: 'Remove angle',
                            icon: <Trash2 className="h-3.5 w-3.5" />,
                            danger: true,
                            onSelect: () => setArmed({ assetId: filled.id, kind: 'angle' }),
                          },
                        ]}
                        confirm={
                          armed?.assetId === filled.id && armed.kind === 'angle'
                            ? {
                                question: `Remove the ${ANGLE_LABEL[slot]} angle?`,
                                confirmLabel: 'Remove',
                                onConfirm: () => {
                                  setArmed(null);
                                  onDeleteExtra(filled.id);
                                },
                                onCancel: () => setArmed(null),
                              }
                            : undefined
                        }
                      />
                    ) : (
                      <PersonaAddTile
                        variant="camera"
                        label={`Add the ${ANGLE_LABEL[slot]} angle for ${full}`}
                        title={`Add ${ANGLE_LABEL[slot].toLowerCase()}`}
                        onClick={() => onUploadAngle(personaId, slot)}
                        disabled={uploading}
                        busy={uploading && uploadTarget === slot}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-2.5 text-[12px] leading-snug text-mosh-faint">
              Uploading confirms you may use this face.
            </p>
          </PanelSection>

          {error && (
            <Alert variant="danger">
              <AlertIcon />
              <AlertContent>
                <AlertDescription>{error}</AlertDescription>
              </AlertContent>
            </Alert>
          )}
        </div>
      </div>

      <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-mosh-line px-4 py-3.5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onDeletePersona(personaId)}
          className="gap-2 text-mosh-danger-text hover:bg-mosh-danger hover:text-mosh-danger-fg"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </Button>
        <Button onClick={onBack}>Done</Button>
      </footer>
    </div>
  );
}
