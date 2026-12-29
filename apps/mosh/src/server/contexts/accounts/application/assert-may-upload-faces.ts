import type { UserId } from '@/server/kernel/domain/brand';
import { checkAccountGuard, type GuardDeps } from './account-guards';
export type AssertMayUploadFacesDeps = GuardDeps;
export const makeAssertMayUploadFaces =
  (deps: AssertMayUploadFacesDeps) =>
  async (userId: UserId): Promise<void> => {
    await checkAccountGuard(deps, userId, 'ai_consent');
    await checkAccountGuard(deps, userId, 'age');
  };
