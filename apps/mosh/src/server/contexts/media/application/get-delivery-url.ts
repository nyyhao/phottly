import type { Actor, Clock } from '@/server/kernel/application/ports';
import type { AssetId } from '@/server/kernel/domain/brand';
import { isUsable } from '../domain/asset';
import { deliveryObjectKey, signDeliveryUrl, type DeliveryVariant } from './delivery-url';
import { mediaErrors } from './errors';
import type { AssetRepository, BlobStore } from './ports';
export type { DeliveryVariant } from './delivery-url';
export type GetDeliveryUrlCommand = {
  readonly assetId: AssetId;
  readonly variant?: DeliveryVariant;
};
export type GetDeliveryUrlDeps = {
  readonly assets: AssetRepository;
  readonly blobStore: BlobStore;
  readonly clock: Clock;
};
export const makeGetDeliveryUrl =
  (deps: GetDeliveryUrlDeps) =>
  async (actor: Actor, command: GetDeliveryUrlCommand): Promise<string> => {
    if (actor.kind !== 'user') throw mediaErrors.actorNotUser();
    const asset = await deps.assets.findById(command.assetId);
    if (!asset) throw mediaErrors.assetNotFound();
    if (!actor.isAdmin && asset.ownerId !== actor.userId) throw mediaErrors.assetNotFound();
    const now = deps.clock.now();
    if (!isUsable(asset, now)) throw mediaErrors.assetNotFound();
    return signDeliveryUrl(deps.blobStore, deliveryObjectKey(asset, command.variant), now);
  };
