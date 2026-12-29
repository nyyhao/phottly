'use client';
import { useCallback, useState } from 'react';
import { Smiley } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { ChipGroup, ChipGroupItem } from '@/components/mosh/chips';
import { Textarea } from '@/components/mosh/textarea';
import { ComposerChip } from '@/components/riot-studio/settings/RiotSettingsParts';
import {
  UGC_REACTION_CONTEXT_MAX_LENGTH,
  UGC_REACTION_COUNT_OPTIONS,
  UGC_REACTION_EMOTIONS,
  ugcReactionEmotionLabel,
  type UgcReactionEmotionId,
} from '../ugc-reactions';
import { ModelChip } from '@/modes/_kit/ModeControls';
import { PersonChip } from '@/modes/_kit/PersonChip';
import { ModeComposer, useSubmitShortcut } from '@/modes/_kit/ModeComposer';
import { ModeGallery } from '@/modes/_kit/ModeGallery';
import { ModeScreenBody } from '@/modes/_kit/ModeScreen';
import { useUgcReactionStudio } from './use-ugc-reaction-studio';
function emotionSummary(emotions: UgcReactionEmotionId[]): string {
  if (emotions.length === 0) return 'Any';
  if (emotions.length <= 2) return emotions.map(ugcReactionEmotionLabel).join(', ');
  return `${emotions.length} picked`;
}
function EmotionsChip({
  value,
  limit,
  onChange,
}: {
  value: UgcReactionEmotionId[];
  limit: number;
  onChange: (next: UgcReactionEmotionId[]) => void;
}) {
  const full = value.length >= limit;
  return (
    <ComposerChip
      title="Emotions"
      summary={emotionSummary(value)}
      icon={<Smiley />}
      tone={value.length > 0 ? 'set' : 'empty'}
      meta={value.length > 0 ? `${value.length}/${limit}` : undefined}
    >
      <div className="flex flex-col gap-3">
        <ChipGroup
          type="multiple"
          aria-label="Emotions"
          value={value}
          onValueChange={(next) => onChange(next as UgcReactionEmotionId[])}
        >
          {UGC_REACTION_EMOTIONS.map((emotion) => (
            <ChipGroupItem
              key={emotion.id}
              value={emotion.id}
              size="sm"
              disabled={full && !value.includes(emotion.id)}
            >
              {emotion.label}
            </ChipGroupItem>
          ))}
        </ChipGroup>
        {value.length > 0 ? (
          <div>
            <Button size="sm" variant="ghost" onClick={() => onChange([])}>
              Clear
            </Button>
          </div>
        ) : null}
      </div>
    </ComposerChip>
  );
}
export default function UgcReactionScreen() {
  const studio = useUgcReactionStudio();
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
          emptyDoodle="exclaim"
          emptyTitle="Nothing here yet."
        />
      </ModeScreenBody>

      <ModeComposer
        prompt={
          <Textarea
            aria-label="What they react to"
            value={studio.context}
            onChange={(event) => studio.setContext(event.target.value)}
            disabled={studio.submitting}
            minRows={1}
            maxRows={3}
            maxLength={UGC_REACTION_CONTEXT_MAX_LENGTH}
            placeholder="What are they reacting to?"
            className="mb-2.5"
          />
        }
        fields={
          <>
            <PersonChip
              reference={studio.reference}
              uploading={studio.uploading}
              onPick={studio.setReference}
              onFile={(file) => void studio.upload(file)}
              onClear={() => studio.setReference(null)}
            />
            <EmotionsChip value={studio.emotions} limit={studio.frameCount} onChange={studio.setEmotions} />
            <ModelChip options={studio.modelOptions} value={studio.renderModel} onChange={studio.setRenderModel} />
          </>
        }
        count={{
          value: studio.frameCount,
          options: UGC_REACTION_COUNT_OPTIONS,
          onChange: studio.setFrameCount,
        }}
        creditCost={studio.creditCost}
        credits={studio.credits}
        blockedReason={studio.blockedReason}
        generating={studio.generating}
        submitting={studio.submitting}
        onGenerate={submit}
      />
    </div>
  );
}
