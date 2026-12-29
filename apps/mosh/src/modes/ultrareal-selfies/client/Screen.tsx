'use client';
import { useCallback, useState } from 'react';
import { ModelChip, LightingChip } from '@/modes/_kit/ModeControls';
import { ModeComposer, useSubmitShortcut } from '@/modes/_kit/ModeComposer';
import { ModeGallery } from '@/modes/_kit/ModeGallery';
import { ModeScreenBody } from '@/modes/_kit/ModeScreen';
import { PersonChip } from '@/modes/_kit/PersonChip';
import { useUltrarealSelfiesStudio } from './use-ultrareal-selfies-studio';
const FRAME_COUNT_OPTIONS = [1, 2, 4, 6, 8, 12] as const;
export default function UltrarealSelfiesScreen() {
  const studio = useUltrarealSelfiesStudio();
  const { blockedReason, generate, generating, submitting } = studio;
  const [scrollRoot, setScrollRoot] = useState<HTMLElement | null>(null);
  const submit = useCallback(() => void generate(), [generate]);
  useSubmitShortcut(blockedReason === null && !generating && !submitting, submit);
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
            <PersonChip
              reference={studio.person.reference}
              uploading={studio.person.uploading}
              onPick={studio.person.setReference}
              onFile={(file) => void studio.person.upload(file)}
              onClear={() => studio.person.setReference(null)}
            />
            <LightingChip value={studio.lighting} onChange={studio.setLighting} />
            <ModelChip options={studio.modelOptions} value={studio.renderModel} onChange={studio.setRenderModel} />
          </>
        }
        count={{
          value: studio.frameCount,
          options: FRAME_COUNT_OPTIONS,
          onChange: studio.setFrameCount,
        }}
        creditCost={studio.creditCost}
        credits={studio.credits}
        blockedReason={blockedReason}
        generating={generating}
        submitting={submitting}
        onGenerate={submit}
      />
    </div>
  );
}
