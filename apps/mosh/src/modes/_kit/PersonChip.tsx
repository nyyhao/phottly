'use client';
import { useRef } from 'react';
import { ImagePlus, Trash2, UserRound } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { EmptyState } from '@/components/mosh/empty-state';
import { Spinner } from '@/components/mosh/spinner';
import { usePersonaRoster } from '@/components/create/PersonaPickerDialog';
import { ComposerChip } from '@/components/riot-studio/settings/RiotSettingsParts';
import { LazyMediaImage } from '@/components/studio/LazyMediaImage';
import { PickerSection } from '@/components/studio/PersonaPickerModal.parts';
import { getBrowserMediaThumbUrl } from '@/components/studio/studio.utils';
import type { PersonReference } from './use-person-reference';
const ACCEPT = 'image/png,image/jpeg,image/webp';
export function PersonChip({
  reference,
  uploading,
  onPick,
  onFile,
  onClear,
}: {
  reference: PersonReference | null;
  uploading: boolean;
  onPick: (reference: PersonReference) => void;
  onFile: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { personas, loading } = usePersonaRoster();
  const thumb = reference ? getBrowserMediaThumbUrl(reference.url) : null;
  return (
    <ComposerChip
      title="Person"
      summary={uploading ? 'Uploading…' : (reference?.name ?? 'Pick')}
      thumb={thumb}
      icon={<UserRound />}
      tone={reference ? 'set' : 'empty'}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {reference && thumb ? (
            <>
              <div className="size-14 shrink-0 overflow-hidden rounded-mosh-md bg-mosh-raised-2">
                <LazyMediaImage src={thumb} alt={reference.name} eager className="size-full object-cover" />
              </div>
              <p className="min-w-0 flex-1 truncate text-[13px] font-extrabold">{reference.name}</p>
              <Button size="sm" variant="ghost" onClick={onClear}>
                <Trash2 />
                Remove
              </Button>
            </>
          ) : null}
          <Button
            size="sm"
            variant={reference ? 'secondary' : 'primary'}
            onClick={() => inputRef.current?.click()}
            loading={uploading}
            loadingText="Uploading…"
          >
            <ImagePlus />
            Upload a photo
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) onFile(file);
            }}
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-6">
            <Spinner size="lg" label="Loading avatars" />
          </div>
        ) : personas.length === 0 ? (
          <EmptyState size="sm" title="No avatars yet" />
        ) : (
          <div data-composer-choice>
            <PickerSection
              title="Your avatars"
              items={personas}
              selectedValue={reference && !reference.baseRefAssetId ? `asset:${reference.personaId}` : ''}
              onSelect={(item) =>
                onPick({
                  personaId: item.id,
                  baseRefAssetId: null,
                  url: item.url ?? '',
                  name: item.name,
                })
              }
            />
          </div>
        )}
      </div>
    </ComposerChip>
  );
}
