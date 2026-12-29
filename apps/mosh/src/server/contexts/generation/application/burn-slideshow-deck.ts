import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, RunId } from '@/server/kernel/domain/brand';
import type { SlideshowTextPosition, SlideshowTextStyle } from '@/modes/slideshow-deck/definition';
import { assembleDeck } from '@/modes/slideshow-deck/deck-document';
import { generationErrors } from './errors';
import type { MediaPort, RunQueries } from './ports';
import { childrenBySlot, effectiveSlideAsset } from './slideshow-deck-lineage';
import { requireAdmin } from './require-admin';
export type SlideTextBurner = (
  image: Uint8Array,
  opts: {
    text: string;
    subText: string | null;
    style: SlideshowTextStyle;
    position: SlideshowTextPosition;
  },
) => Promise<Uint8Array>;
export type BurnSlideshowDeckCommand = {
  readonly actor: Actor;
  readonly runId: RunId;
  readonly textStyle?: SlideshowTextStyle;
  readonly textPosition?: SlideshowTextPosition;
};
export type BurnSlideshowDeckResult = {
  readonly burnedAssetIds: readonly AssetId[];
};
export type BurnSlideshowDeckDeps = {
  readonly runQueries: RunQueries;
  readonly media: Pick<MediaPort, 'outputBytes' | 'storeDerivedOutput'>;
  readonly burnText: SlideTextBurner;
};
export const makeBurnSlideshowDeck =
  (deps: BurnSlideshowDeckDeps) =>
  async ({
    actor,
    runId,
    textStyle,
    textPosition,
  }: BurnSlideshowDeckCommand): Promise<BurnSlideshowDeckResult> => {
    requireAdmin(actor);
    const run = await deps.runQueries.getAnyRun(runId);
    if (!run || run.mode !== 'slideshow_deck') throw generationErrors.runNotFound();
    const deck = assembleDeck(run.slots.map((slot) => slot.plan));
    if (!deck) throw generationErrors.deckNotPlanned();
    const style = textStyle ?? deck.textStyle;
    const position = textPosition ?? deck.textPosition;
    const regenBySlot = childrenBySlot(await deps.runQueries.listChildrenOf(run.id));
    const burnedAssetIds: AssetId[] = [];
    for (const slot of run.slots) {
      const sourceAssetId = effectiveSlideAsset(regenBySlot.get(slot.index) ?? [], slot);
      if (slot.status !== 'delivered' || sourceAssetId === null) continue;
      const slide = deck.slides[slot.index];
      if (!slide) continue;
      const image = await deps.media.outputBytes(run.ownerId, sourceAssetId);
      if (!image) continue;
      const bytes = await deps.burnText(image.bytes, {
        text: slide.text,
        subText: slide.subText,
        style,
        position,
      });
      burnedAssetIds.push(
        await deps.media.storeDerivedOutput({
          ownerId: run.ownerId,
          runId: run.id,
          mediaType: 'image',
          derivedFromAssetId: sourceAssetId,
          content: { bytes, contentType: 'image/jpeg' },
        }),
      );
    }
    if (burnedAssetIds.length === 0) throw generationErrors.deckNothingDelivered();
    return { burnedAssetIds };
  };
