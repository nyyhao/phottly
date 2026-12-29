'use client';
import { Camera, Pencil, Trash2, Video } from '@/components/mosh/icons';
import { Alert, AlertContent, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Button } from '@/components/mosh/button';
import { Card, CardMedia } from '@/components/mosh/card';
import { ChipGroup, ChipGroupItem } from '@/components/mosh/chips';
import { EmptyState } from '@/components/mosh/empty-state';
import { Input } from '@/components/mosh/input';
import { Spinner } from '@/components/mosh/spinner';
import type { StudioAsset } from './studio.types';
import { LazyMediaImage } from './LazyMediaImage';
import {
  PERSONA_NAME_MAX_LENGTH,
  formatDate,
  isPendingAsset,
  trimPersonaDisplayName,
  type PersonaSortOrder,
} from './studio.utils';
type StudioLibraryTabProps = {
  personas: StudioAsset[];
  sortedPersonas: StudioAsset[];
  loadingAssets: boolean;
  personaLibraryError: string | null;
  personaSort: PersonaSortOrder;
  onPersonaSortChange: (value: PersonaSortOrder) => void;
  editingPersonaId: string | null;
  personaNameDraft: string;
  savingPersonaNameId: string | null;
  onPersonaNameDraftChange: (value: string) => void;
  onRenamePersona: (assetId: string) => Promise<void>;
  onCancelRename: () => void;
  onStartRename: (assetId: string, currentName: string) => void;
  onDeleteAsset: (assetId: string) => Promise<void>;
  onMakePhotoshoot: (personaId: string) => void;
  onMakeVideo: (personaId: string) => void;
};
const SORT_OPTIONS: Array<{
  value: PersonaSortOrder;
  label: string;
}> = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'name-asc', label: 'Name A→Z' },
  { value: 'name-desc', label: 'Name Z→A' },
];
export function StudioLibraryTab({
  personas,
  sortedPersonas,
  loadingAssets,
  personaLibraryError,
  personaSort,
  onPersonaSortChange,
  editingPersonaId,
  personaNameDraft,
  savingPersonaNameId,
  onPersonaNameDraftChange,
  onRenamePersona,
  onCancelRename,
  onStartRename,
  onDeleteAsset,
  onMakePhotoshoot,
  onMakeVideo,
}: StudioLibraryTabProps) {
  return (
    <div className="space-y-5 focus:outline-none">
      <div className="flex items-center justify-between">
        <h2 className="mosh-display text-[24px] leading-none text-mosh-fg">My avatars ({personas.length})</h2>
        {loadingAssets ? (
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-mosh-faint">
            <Spinner size="xs" />
            Refreshing…
          </span>
        ) : null}
      </div>

      {personaLibraryError ? (
        <Alert variant="danger">
          <AlertIcon />
          <AlertContent>
            <AlertDescription>{personaLibraryError}</AlertDescription>
          </AlertContent>
        </Alert>
      ) : null}

      {personas.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mosh-kicker w-14 shrink-0 text-mosh-faint">Sort</span>
          <ChipGroup
            type="single"
            value={personaSort}
            onValueChange={(value) => value && onPersonaSortChange(value as PersonaSortOrder)}
          >
            {SORT_OPTIONS.map((option) => (
              <ChipGroupItem key={option.value} value={option.value} size="sm">
                {option.label}
              </ChipGroupItem>
            ))}
          </ChipGroup>
        </div>
      )}

      {personas.length === 0 ? (
        <EmptyState
          size="sm"
          title="No avatars yet"
          description="Upload a photo in Studio, then generate a feed."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {sortedPersonas.map((persona) => {
            const personaPending = isPendingAsset(persona);
            return (
              <Card key={persona.id} size="sm" className="overflow-hidden p-0">
                <CardMedia className="group/avatar relative aspect-[9/16] rounded-none">
                  {personaPending ? (
                    <div className="mosh-shimmer absolute inset-0" />
                  ) : (
                    <LazyMediaImage
                      src={persona.url}
                      alt={persona.name ?? 'Avatar'}
                      expiresAt={persona.expiresAt}
                      thumb
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  )}

                  {!personaPending ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-mosh-ink/60 px-4 opacity-0 transition-opacity duration-200 group-hover/avatar:opacity-100 group-focus-within/avatar:opacity-100">
                      {editingPersonaId === persona.id ? (
                        <div className="w-full space-y-2" onClick={(event) => event.stopPropagation()}>
                          <Input
                            value={personaNameDraft}
                            onChange={(event) => onPersonaNameDraftChange(event.target.value)}
                            placeholder="Avatar name"
                            maxLength={PERSONA_NAME_MAX_LENGTH}
                            size="sm"
                          />

                          <Button
                            size="sm"
                            variant="secondary"
                            block
                            disabled={savingPersonaNameId === persona.id || personaNameDraft.trim().length === 0}
                            loading={savingPersonaNameId === persona.id}
                            loadingText="Saving"
                            onClick={() => void onRenamePersona(persona.id)}
                          >
                            Save name
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            block
                            className="text-white hover:bg-white/15"
                            onClick={onCancelRename}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <>
                          <Button size="sm" variant="secondary" block onClick={() => onMakePhotoshoot(persona.id)}>
                            <Camera />
                            Make photoshoot
                          </Button>
                          <Button size="sm" variant="secondary" block onClick={() => onMakeVideo(persona.id)}>
                            <Video />
                            Make video
                          </Button>
                          <div className="flex w-full gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              block
                              className="text-white hover:bg-white/15"
                              onClick={() => onStartRename(persona.id, persona.name ?? '')}
                            >
                              <Pencil />
                              Rename
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-white hover:bg-mosh-danger hover:text-mosh-danger-fg"
                              onClick={() => void onDeleteAsset(persona.id)}
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-mosh-ink/35">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/92 px-3 py-1 text-[12px] font-bold text-mosh-ink">
                        <Spinner size="xs" />
                        Generating…
                      </span>
                    </div>
                  )}

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-3 pb-3 pt-10">
                    <p className="truncate text-[14px] font-bold text-white" title={persona.name ?? undefined}>
                      {persona.name ? trimPersonaDisplayName(persona.name, 28) : 'Untitled avatar'}
                    </p>
                    <p className="truncate text-[12px] text-white/70">
                      {personaPending ? 'Pending...' : `Created ${formatDate(persona.createdAt)}`}
                    </p>
                  </div>
                </CardMedia>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
