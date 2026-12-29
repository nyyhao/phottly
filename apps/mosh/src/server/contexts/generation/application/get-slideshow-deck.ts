import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, RunId } from '@/server/kernel/domain/brand';
import { assembleDeck, type SlideshowDeckDocument } from '@/modes/slideshow-deck/deck-document';
import type { RunStatus, SlotStatus } from '../domain/vocabulary';
import { generationErrors } from './errors';
import type { MediaPort, RunQueries } from './ports';
import { childrenBySlot, effectiveSlideAsset } from './slideshow-deck-lineage';
import { requireAdmin } from './require-admin';
export type SlideshowDeckRegenView = {
  readonly runId: RunId;
  readonly status: RunStatus;
  readonly assetId: AssetId | null;
  readonly imageUrl: string | null;
};
export type SlideshowDeckSlideView = {
  readonly index: number;
  readonly status: SlotStatus;
  readonly failureCode: string | null;
  readonly assetId: AssetId | null;
  readonly imageUrl: string | null;
  readonly regeneration: SlideshowDeckRegenView | null;
  readonly burnedAssetId: AssetId | null;
  readonly burnedImageUrl: string | null;
  readonly role: string | null;
  readonly shotKind: string | null;
  readonly text: string | null;
  readonly subText: string | null;
  readonly prompt: string | null;
};
export type SlideshowDeckView = {
  readonly runId: RunId;
  readonly ownerId: string;
  readonly status: RunStatus;
  readonly createdAt: Date;
  readonly deck: SlideshowDeckDocument | null;
  readonly slides: readonly SlideshowDeckSlideView[];
};
export type GetSlideshowDeckDeps = {
  readonly runQueries: RunQueries;
  readonly media: Pick<MediaPort, 'deliveryUrls' | 'derivedOutputs'>;
};
export const makeGetSlideshowDeck =
  (deps: GetSlideshowDeckDeps) =>
  async (actor: Actor, runId: RunId): Promise<SlideshowDeckView> => {
    requireAdmin(actor);
    const run = await deps.runQueries.getAnyRun(runId);
    if (!run || run.mode !== 'slideshow_deck') throw generationErrors.runNotFound();
    const deck = assembleDeck(run.slots.map((slot) => slot.plan));
    const [derived, children] = await Promise.all([
      deps.media.derivedOutputs(run.ownerId, run.id),
      deps.runQueries.listChildrenOf(run.id),
    ]);
    const regenBySlot = childrenBySlot(children);
    const burnedByParent = new Map<AssetId, AssetId>();
    for (const { assetId, derivedFromAssetId } of derived) {
      if (derivedFromAssetId !== null) burnedByParent.set(derivedFromAssetId, assetId);
    }
    const regenAssetIds = children
      .map((child) => child.slots[0]?.assetId ?? null)
      .filter((id): id is AssetId => id !== null);
    const assetIds = [
      ...run.slots.map((slot) => slot.assetId).filter((id): id is AssetId => id !== null),
      ...regenAssetIds,
      ...burnedByParent.values(),
    ];
    const urls = await deps.media.deliveryUrls(run.ownerId, assetIds);
    const urlFor = (id: AssetId | null): string | null => (id !== null ? (urls.get(id) ?? null) : null);
    return {
      runId: run.id,
      ownerId: run.ownerId,
      status: run.status,
      createdAt: run.createdAt,
      deck,
      slides: run.slots.map((slot) => {
        const slide = deck?.slides[slot.index];
        const attempts = regenBySlot.get(slot.index) ?? [];
        const latest = attempts[0] ?? null;
        const latestOutput = latest?.slots[0] ?? null;
        const effective = effectiveSlideAsset(attempts, slot);
        const burnedAssetId = effective !== null ? (burnedByParent.get(effective) ?? null) : null;
        const planPrompt = slot.plan?.prompt;
        return {
          index: slot.index,
          status: slot.status,
          failureCode: slot.failureCode,
          assetId: slot.assetId,
          imageUrl: urlFor(slot.assetId),
          regeneration:
            latest !== null
              ? {
                  runId: latest.id,
                  status: latest.status,
                  assetId: latestOutput?.assetId ?? null,
                  imageUrl: urlFor(latestOutput?.assetId ?? null),
                }
              : null,
          burnedAssetId,
          burnedImageUrl: urlFor(burnedAssetId),
          role: slide?.role ?? null,
          shotKind: slide?.shot.kind ?? null,
          text: slide?.text ?? slot.title,
          subText: slide?.subText ?? null,
          prompt: slide !== undefined && typeof planPrompt === 'string' ? planPrompt : null,
        };
      }),
    };
  };
