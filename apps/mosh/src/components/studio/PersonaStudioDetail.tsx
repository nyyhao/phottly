'use client';
import { useRef, useState } from 'react';
import { ArrowLeft, Check, MoreHorizontal, Pencil, RefreshCw, Star, Trash2, X } from '@/components/mosh/icons';
import { Avatar } from '@/components/mosh/avatar';
import { Button } from '@/components/mosh/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/mosh/dropdown-menu';
import { IconButton } from '@/components/mosh/icon-button';
import { PERSONA_ANGLE_SLOTS, PERSONA_MAX_BASES, type PersonaAngleSlot } from './persona-references';
import { PERSONA_NAME_MAX_LENGTH, getCastMemberDisplayName, trimPersonaDisplayName } from './studio.utils';
import {
  ANGLE_LABEL,
  PersonaAddTile,
  PersonaAngleLabel,
  PersonaPhotoTile,
  PersonaSectionHeading,
  type PersonaTileMenuItem,
} from './persona-tiles';
import type { PersonaCastEntry } from './PersonaPickerModal.types';
type ArmedRemoval = {
  assetId: string;
  kind: 'photo' | 'angle';
} | null;
export function PersonaStudioDetail({
  persona,
  isShooting,
  activeBaseAssetId,
  timelineBaseUrl,
  onClearBaseRef,
  onBack,
  backTarget = 'cast',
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
  onDone,
}: {
  persona: PersonaCastEntry;
  isShooting: boolean;
  activeBaseAssetId: string | null;
  timelineBaseUrl: string | null;
  onClearBaseRef: () => void;
  onBack: () => void;
  backTarget?: 'cast' | 'exit';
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
  onDone: () => void;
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
      <header
        className="z-30 shrink-0 border-b border-mosh-line bg-mosh-bg"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="mx-auto flex w-full max-w-[760px] items-center gap-2.5 px-4 py-3 sm:px-6">
          <IconButton
            aria-label={backTarget === 'exit' ? 'Close the cast studio' : 'Back to the cast'}
            variant="ghost"
            size="sm"
            className="-ml-1 shrink-0 md:hidden"
            onClick={onBack}
          >
            {backTarget === 'exit' ? <X /> : <ArrowLeft />}
          </IconButton>

          <Avatar src={persona.thumbUrl} name={full} size="sm" shape="squircle" className="shrink-0" />

          <div className="relative min-w-0 flex-1">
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
              aria-label="Persona name"
              className="mosh-display mosh-focus-inset w-full rounded-mosh-xs bg-transparent py-1.5 pl-2 pr-9 text-[17px] leading-tight text-mosh-fg transition-colors hover:bg-mosh-fg/6 focus:bg-mosh-fg/6"
            />
            {nameDirty && (
              <IconButton
                aria-label="Save name"
                variant="primary"
                size="xs"
                className="absolute right-1.5 top-1/2 -translate-y-1/2"
                onClick={commitName}
              >
                <Check />
              </IconButton>
            )}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton aria-label={`Options for ${full}`} variant="ghost" size="sm" className="shrink-0">
                <MoreHorizontal />
              </IconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent ground="paper" align="end">
              <DropdownMenuItem
                icon={<Pencil />}
                onSelect={() => {
                  inputRef.current?.focus();
                  inputRef.current?.select();
                }}
              >
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem icon={<Trash2 />} variant="danger" onSelect={() => onDeletePersona(personaId)}>
                Delete avatar &amp; this thread
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-[760px] px-4 pb-8 pt-5 sm:px-6">
          <section>
            <PersonaSectionHeading title="Starting photo" />

            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-5">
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
                  hint={`${persona.bases.length}/${PERSONA_MAX_BASES}`}
                  onClick={() => onUploadBase(personaId)}
                  disabled={uploading}
                  busy={uploading && uploadTarget === 'base'}
                />
              )}
            </div>
          </section>

          <section className="mt-8">
            <PersonaSectionHeading title="Face angles · optional" />

            <div className="grid max-w-[540px] grid-cols-3 gap-2.5">
              {PERSONA_ANGLE_SLOTS.map((slot) => {
                const filled = persona.angles.find((angle) => angle.slot === slot);
                return (
                  <div key={slot}>
                    <PersonaAngleLabel slot={slot} filled={Boolean(filled)} />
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
          </section>

          {error && <p className="mt-6 text-[12.5px] text-mosh-danger-text">{error}</p>}

          <div className="mt-8 space-y-2 border-t border-mosh-line pt-5 text-[12px] leading-relaxed text-mosh-faint">
            <p>By uploading you confirm you may use this person&apos;s face.</p>
            <p>Edit mode uses the photo you start from, not these angles.</p>
          </div>
        </div>
      </div>

      <footer
        className="z-30 shrink-0 border-t border-mosh-line bg-mosh-raised"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="mx-auto flex w-full max-w-[760px] items-center gap-3 px-4 py-3 sm:px-6">
          <Avatar src={persona.thumbUrl} name={full} size="xs" shape="squircle" className="shrink-0" />
          <p className="min-w-0 flex-1 truncate text-[12.5px] text-mosh-muted">
            {isShooting ? (
              <>
                Shooting{' '}
                <span className="text-mosh-fg" title={full}>
                  {trimPersonaDisplayName(full, 22)}
                </span>
              </>
            ) : (
              <>Pick a photo to shoot this avatar</>
            )}
          </p>
          <Button size="sm" onClick={onDone} className="shrink-0">
            Done
          </Button>
        </div>
      </footer>
    </div>
  );
}
