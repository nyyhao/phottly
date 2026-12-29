'use client';
import { useMemo, useState } from 'react';
import { ChevronRight, Users, X } from '@/components/mosh/icons';
import { Avatar } from '@/components/mosh/avatar';
import { EmptyState } from '@/components/mosh/empty-state';
import { IconButton } from '@/components/mosh/icon-button';
import { SearchField } from '@/components/mosh/search-field';
import { cn } from '@/lib/utils';
import { getCastMemberDisplayName, trimPersonaDisplayName } from './studio.utils';
import { PickerUploadBlock } from './PersonaPickerModal.parts';
import type { PersonaCastEntry } from './PersonaPickerModal.types';
export function PersonaStudioList({
  personas,
  activePersonaId,
  detailPersonaId,
  onSelectPersona,
  compact = false,
  canUploadCustomPersona = false,
  onUploadCustomPersona,
  onOpenUpgrade,
  uploadingCustomPersona = false,
  customPersonaUploadError = null,
  onClose,
}: {
  personas: PersonaCastEntry[];
  activePersonaId: string | null;
  detailPersonaId: string | null;
  onSelectPersona: (personaId: string) => void;
  compact?: boolean;
  canUploadCustomPersona?: boolean;
  onUploadCustomPersona?: (file: File, name: string) => Promise<void>;
  onOpenUpgrade?: () => void;
  uploadingCustomPersona?: boolean;
  customPersonaUploadError?: string | null;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return personas;
    return personas.filter((persona) =>
      getCastMemberDisplayName(persona.anchor, 'Your photo').toLowerCase().includes(query),
    );
  }, [personas, search]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={cn('shrink-0', compact ? 'px-3 pt-4' : 'px-5 pt-5 sm:px-6')}
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 1.25rem)' }}
      >
        {compact ? (
          <div className="flex items-center justify-between gap-2 pl-1">
            <p className="mosh-kicker text-mosh-faint">cast</p>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] tabular-nums text-mosh-faint">{personas.length}</span>
              <IconButton aria-label="Close the cast studio" variant="ghost" size="sm" onClick={onClose}>
                <X className="size-4" />
              </IconButton>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <p className="mosh-kicker text-mosh-faint">cast</p>
              <IconButton aria-label="Close the cast studio" variant="ghost" size="sm" onClick={onClose}>
                <X className="size-4" />
              </IconButton>
            </div>
            <h2 className="mosh-display mt-1 text-[26px] leading-[0.95] text-mosh-fg">Who are we shooting?</h2>
          </>
        )}

        {personas.length > 4 && (
          <SearchField
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search cast"
            aria-label="Search cast"
            className="mt-3"
          />
        )}
      </div>

      <div
        className={cn(
          'min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain py-3',
          compact ? 'px-2' : 'px-3 sm:px-4',
        )}
      >
        {filtered.map((persona) => {
          const personaId = persona.anchor.id;
          const full = getCastMemberDisplayName(persona.anchor, 'Your photo');
          const shooting = personaId === activePersonaId;
          const showing = personaId === detailPersonaId;
          return (
            <button
              key={personaId}
              type="button"
              onClick={() => onSelectPersona(personaId)}
              aria-current={showing ? 'true' : undefined}
              className={cn(
                'mosh-focus flex w-full items-center gap-3 rounded-mosh-sm px-2.5 text-left ring-1 ring-inset transition-colors',
                compact ? 'py-2' : 'py-2.5',
                showing ? 'bg-mosh-accent-soft ring-mosh-primary/40' : 'ring-transparent hover:bg-mosh-fg/6',
              )}
            >
              <span
                className={cn(
                  'shrink-0 rounded-[30%]',
                  shooting && 'ring-2 ring-mosh-primary ring-offset-2 ring-offset-mosh-bg',
                )}
              >
                <Avatar src={persona.thumbUrl} name={full} size={compact ? 'sm' : 'md'} shape="squircle" />
              </span>

              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    'mosh-display block truncate leading-tight',
                    compact ? 'text-[15px]' : 'text-[17px]',
                    showing ? 'text-mosh-fg' : 'text-mosh-muted',
                  )}
                  title={full}
                >
                  {trimPersonaDisplayName(full, compact ? 20 : 28)}
                </span>
                <span className="mt-0.5 block text-[11px] leading-none text-mosh-faint">
                  {persona.bases.length} photo{persona.bases.length === 1 ? '' : 's'}
                  {persona.angles.length > 0 &&
                    ` · ${persona.angles.length} angle${persona.angles.length === 1 ? '' : 's'}`}
                </span>
              </span>

              {!compact && <ChevronRight className="size-4 shrink-0 text-mosh-faint md:hidden" />}
            </button>
          );
        })}

        {filtered.length === 0 && personas.length > 0 && (
          <EmptyState size="sm" illustration={<Users className="size-8" />} title="No cast matches." />
        )}
      </div>

      {onUploadCustomPersona && (
        <div
          className={cn('shrink-0 border-t border-mosh-line pt-3', compact ? 'px-3' : 'px-4 sm:px-5')}
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }}
        >
          <PickerUploadBlock
            canUploadCustomPersona={canUploadCustomPersona}
            hasPhotos={personas.length > 0}
            onUpload={onUploadCustomPersona}
            uploading={uploadingCustomPersona}
            uploadError={customPersonaUploadError}
            onClose={onClose}
            onOpenUpgrade={onOpenUpgrade}
          />
        </div>
      )}
    </div>
  );
}
