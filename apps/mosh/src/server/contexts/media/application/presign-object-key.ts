import type { Actor } from '@/server/kernel/application/ports';
import { mediaErrors } from './errors';
import type { BlobStore } from './ports';
export type PresignObjectKeyDeps = {
  readonly blobStore: BlobStore;
};
export const makePresignObjectKey =
  (deps: PresignObjectKeyDeps) =>
  async (actor: Actor, key: string): Promise<string> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw mediaErrors.adminRequired();
    return deps.blobStore.presignGet(key, 600);
  };
