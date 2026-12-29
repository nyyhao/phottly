'use client';
import { useRef, useState } from 'react';
import { ImagePlus, Trash2, UserRound } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { ComposerChip } from '@/components/riot-studio/settings/RiotSettingsParts';
import { LazyMediaImage } from '@/components/studio/LazyMediaImage';
import { getBrowserMediaThumbUrl } from '@/components/studio/studio.utils';
import { INSPIRATION_FRAME_COUNT_OPTIONS } from '@/components/studio/studio.constants';
import { ModelChip } from '@/modes/_kit/ModeControls';
import { ModeComposer } from '@/modes/_kit/ModeComposer';
import { ModeGallery } from '@/modes/_kit/ModeGallery';
import { ModeScreenBody } from '@/modes/_kit/ModeScreen';
import { useInspirationStudio, type UploadedPhoto } from './use-inspiration-studio';
const ACCEPT = 'image/png,image/jpeg,image/webp';
function PhotoChip({
  title,
  photo,
  icon,
  uploading,
  note,
  onFile,
  onClear,
}: {
  title: string;
  photo: UploadedPhoto | null;
  icon: React.ReactNode;
  uploading: boolean;
  note: string;
  onFile: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const thumb = photo ? getBrowserMediaThumbUrl(photo.url) : null;
  return (
    <ComposerChip
      title={title}
      summary={uploading ? 'Uploading…' : photo ? 'Added' : 'Add'}
      thumb={thumb}
      icon={icon}
      tone={photo ? 'set' : 'empty'}
    >
      <div className="flex flex-col gap-3">
        {thumb ? (
          <div className="overflow-hidden rounded-mosh-md bg-mosh-raised-2">
            <LazyMediaImage src={thumb} alt={title} eager className="max-h-[240px] w-full object-contain" />
          </div>
        ) : null}
        <p className="text-[12.5px] font-semibold leading-snug text-mosh-muted">{note}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={photo ? 'secondary' : 'primary'}
            onClick={() => inputRef.current?.click()}
            loading={uploading}
            loadingText="Uploading…"
          >
            <ImagePlus />
            {photo ? 'Replace' : 'Choose a photo'}
          </Button>
          {photo ? (
            <Button size="sm" variant="ghost" onClick={onClear}>
              <Trash2 />
              Remove
            </Button>
          ) : null}
        </div>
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
    </ComposerChip>
  );
}
export default function InspirationScreen() {
  const studio = useInspirationStudio();
  const [scrollRoot, setScrollRoot] = useState<HTMLElement | null>(null);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <ModeScreenBody className="pt-4" scrollRef={setScrollRoot}>
        <ModeGallery
          frames={studio.gallery.frames}
          status={studio.gallery.status}
          hasMore={studio.gallery.hasMore}
          loadingMore={studio.gallery.loadingMore}
          moreFailed={studio.gallery.moreFailed}
          onLoadMore={studio.gallery.loadMore}
          onRetry={studio.gallery.refresh}
          onDelete={(id) => void studio.gallery.removeFrame(id)}
          scrollRoot={scrollRoot}
          emptyDoodle="spark"
          emptyTitle="Nothing here yet."
        />
      </ModeScreenBody>

      <ModeComposer
        fields={
          <>
            <PhotoChip
              title="Inspo photo"
              photo={studio.inspo}
              icon={<ImagePlus />}
              uploading={studio.uploading === 'inspo'}
              note="Scene, outfit and light come from here."
              onFile={(file) => void studio.upload('inspo', file)}
              onClear={studio.clearInspo}
            />
            <PhotoChip
              title="Person"
              photo={studio.person}
              icon={<UserRound />}
              uploading={studio.uploading === 'person'}
              note="A clear photo of their face."
              onFile={(file) => void studio.upload('person', file)}
              onClear={studio.clearPerson}
            />
            <ModelChip options={studio.modelOptions} value={studio.renderModel} onChange={studio.setRenderModel} />
          </>
        }
        count={{
          value: studio.frameCount,
          options: INSPIRATION_FRAME_COUNT_OPTIONS,
          onChange: studio.setFrameCount,
        }}
        creditCost={studio.creditCost}
        credits={studio.credits}
        blockedReason={studio.blockedReason}
        generating={studio.generating}
        submitting={studio.submitting}
        onGenerate={() => void studio.generate()}
      />
    </div>
  );
}
