import type { Actor, Logger } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { AccountDataContributor, AccountErasure, RetainedCategory } from '@/server/contexts/accounts';
import type { makeGetSubscriptionSummary } from '@/server/contexts/billing';
import type { makeListLedger } from '@/server/contexts/credits';
import type { makeListRuns } from '@/server/contexts/generation';
import type { AssetRepository, BlobStore, makeListAssets } from '@/server/contexts/media';
import type { makeCaptureEvidenceBeforeErasure } from '@/server/contexts/moderation';
import type { PushPreferencesRepository, PushTokensRepository } from '@/server/contexts/notifications';
import type { makeListPersonas } from '@/server/contexts/personas';
import type { makeGetFeedbackGiftStatus, makeGetStreak } from '@/server/contexts/rewards';
import type { makeListWorkflows } from '@/server/contexts/workflows';
import type { makeDeleteAuthUser, makeGetAccountEmail } from '@/server/contexts/identity';
function selfActor(userId: UserId): Actor {
  return { kind: 'user', userId, isAdmin: false };
}
function contributor(section: string, collect: (userId: UserId) => Promise<unknown>): AccountDataContributor {
  return { section, collect };
}
const EXPORT_PAGE_SIZE = 500;
export type AccountExportAdapterDeps = {
  readonly credits: {
    readonly listLedger: ReturnType<typeof makeListLedger>;
  };
  readonly generation: {
    readonly listRuns: ReturnType<typeof makeListRuns>;
  };
  readonly billing: {
    readonly getSubscriptionSummary: ReturnType<typeof makeGetSubscriptionSummary>;
  };
  readonly personas: {
    readonly listPersonas: ReturnType<typeof makeListPersonas>;
  };
  readonly media: {
    readonly listAssets: ReturnType<typeof makeListAssets>;
  };
  readonly rewards: {
    readonly getStreak: ReturnType<typeof makeGetStreak>;
    readonly getFeedbackGiftStatus: ReturnType<typeof makeGetFeedbackGiftStatus>;
  };
  readonly workflows: {
    readonly listWorkflows: ReturnType<typeof makeListWorkflows>;
  };
  readonly notifications: {
    readonly pushTokens: PushTokensRepository;
    readonly pushPreferences: PushPreferencesRepository;
  };
};
export function makeAccountDataContributors(deps: AccountExportAdapterDeps): readonly AccountDataContributor[] {
  return [
    contributor('credits', async (userId) =>
      deps.credits.listLedger(selfActor(userId), { limit: EXPORT_PAGE_SIZE }),
    ),
    contributor('generation', async (userId) =>
      deps.generation.listRuns(selfActor(userId), { limit: EXPORT_PAGE_SIZE }),
    ),
    contributor('billing', async (userId) => deps.billing.getSubscriptionSummary(selfActor(userId), userId)),
    contributor('personas', async (userId) =>
      deps.personas.listPersonas(selfActor(userId), { limit: EXPORT_PAGE_SIZE }),
    ),
    contributor('media', async (userId) => deps.media.listAssets(selfActor(userId), { limit: EXPORT_PAGE_SIZE })),
    contributor('rewards', async (userId) => {
      const actor = selfActor(userId);
      const [streak, feedbackGift] = await Promise.all([
        deps.rewards.getStreak(actor),
        deps.rewards.getFeedbackGiftStatus(actor),
      ]);
      return { streak, feedbackGift };
    }),
    contributor('workflows', async (userId) =>
      deps.workflows.listWorkflows(selfActor(userId), { limit: EXPORT_PAGE_SIZE }),
    ),
    contributor('notifications', async (userId) => {
      const [pushTokens, pushPreference] = await Promise.all([
        deps.notifications.pushTokens.listForUser(userId),
        deps.notifications.pushPreferences.get(userId),
      ]);
      return { pushTokens, pushPreference };
    }),
  ];
}
export type AccountErasureAdapterDeps = {
  readonly getAccountEmail: ReturnType<typeof makeGetAccountEmail>;
  readonly captureEvidenceBeforeErasure: ReturnType<typeof makeCaptureEvidenceBeforeErasure>;
  readonly deleteAuthUser: ReturnType<typeof makeDeleteAuthUser>;
  readonly assets: Pick<AssetRepository, 'listBlobKeysForOwner'>;
  readonly blobStore: Pick<BlobStore, 'delete'>;
  readonly logger: Logger;
};
export function makeAccountErasure(deps: AccountErasureAdapterDeps): AccountErasure {
  return {
    async erase(userId) {
      const email = await deps.getAccountEmail(userId);
      const evidence = await deps.captureEvidenceBeforeErasure({ userId, email });
      const blobKeys = await deps.assets.listBlobKeysForOwner(userId);
      await deps.deleteAuthUser(userId);
      let failedBlobDeletes = 0;
      for (const key of blobKeys) {
        try {
          await deps.blobStore.delete(key);
        } catch (error) {
          failedBlobDeletes += 1;
          deps.logger.warn('Account erasure: blob delete failed — object is now orphaned', {
            userId,
            objectKey: key,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
      if (failedBlobDeletes > 0) {
        deps.logger.warn('Account erasure left orphaned blobs behind', {
          userId,
          failedBlobDeletes,
          total: blobKeys.length,
        });
      }
      const retainedCategories: RetainedCategory[] = [];
      if (evidence) {
        retainedCategories.push('moderation_evidence');
        if (evidence.blockedIdentity) retainedCategories.push('ban_evasion_identifiers');
      }
      return { retainedCategories, evidenceId: evidence?.evidenceId ?? null };
    },
  };
}
