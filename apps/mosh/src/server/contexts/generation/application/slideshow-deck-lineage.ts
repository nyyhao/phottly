import type { AssetId } from '@/server/kernel/domain/brand';
import type { GenerationRunState } from '../domain/run/generation-run';
import type { RunSlot } from '../domain/run/run-slot';
export function childrenBySlot(children: readonly GenerationRunState[]): Map<number, GenerationRunState[]> {
  const bySlot = new Map<number, GenerationRunState[]>();
  for (const child of children) {
    const slotIndex = child.lineage.parentSlotIndex;
    if (slotIndex === null) continue;
    const attempts = bySlot.get(slotIndex);
    if (attempts) attempts.push(child);
    else bySlot.set(slotIndex, [child]);
  }
  return bySlot;
}
export function effectiveSlideAsset(attempts: readonly GenerationRunState[], slot: RunSlot): AssetId | null {
  const delivered = attempts.find((child) => {
    const output = child.slots[0];
    return output?.status === 'delivered' && output.assetId !== null;
  });
  return delivered?.slots[0]?.assetId ?? slot.assetId;
}
