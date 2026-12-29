import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId } from '@/server/kernel/domain/brand';
import type { AdminRunQueries, SlotPromptRecord } from './ports';
import { requireAdmin } from './require-admin';
export type GetSlotPromptDeps = {
  readonly adminRunQueries: AdminRunQueries;
};
export const makeGetSlotPrompt =
  (deps: GetSlotPromptDeps) =>
  async (actor: Actor, assetId: AssetId): Promise<SlotPromptRecord | null> => {
    requireAdmin(actor);
    return deps.adminRunQueries.findSlotByAssetId(assetId);
  };
