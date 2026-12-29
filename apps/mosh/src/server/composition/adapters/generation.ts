import type { Actor, JobQueue, Transaction } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import type { UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { makeAssertMayGenerate, makeClaimTeaser, makeReleaseTeaser } from '@/server/contexts/accounts';
import type { makeGetEntitlements, makeReleaseAllowance, makeTryUseAllowance } from '@/server/contexts/billing';
import type { makeRefund, makeSpend } from '@/server/contexts/credits';
import type {
  AccountsPort,
  CreditsPort,
  EntitlementsPort,
  GenerationRunState,
  MediaPort,
  ModerationPort,
  PersonasPort,
  ReferencesPort,
  RunLifecyclePort,
} from '@/server/contexts/generation';
import { findModeDefinition } from '@/server/contexts/generation';
import { createRecentPlans } from '@/server/contexts/generation/infrastructure/db/recent-plans';
import { createModeAdapters } from '@/server/contexts/generation/infrastructure/modes';
import type { ModeAdapterDeps } from '@/server/contexts/generation/infrastructure/modes/mode-adapter-deps';
import { generationConfig } from '@/server/contexts/generation/infrastructure/config';
import type { ProviderSettingsRepository } from '@/server/contexts/generation';
import { createProviderModels, providerGroupLimits } from '@/server/contexts/generation/infrastructure/providers';
import { fakeProvidersConfig } from '@/server/contexts/generation/infrastructure/providers/fake/config';
import { createFakeImageModels } from '@/server/contexts/generation/infrastructure/providers/fake/fake-image-model';
import { createFakeTextModels } from '@/server/contexts/generation/infrastructure/providers/fake/fake-text-model';
import { createFakeVideoModels } from '@/server/contexts/generation/infrastructure/providers/fake/fake-video-model';
import {
  downloadProviderOutput,
  OutputDownloadFailed,
} from '@/server/contexts/generation/infrastructure/providers/output-download';
import { createTextModels } from '@/server/contexts/generation/infrastructure/providers/text';
import type { DnsLookup } from '@/server/contexts/generation/infrastructure/providers/text/remote-image';
import type {
  makeArchiveAssets,
  makeFindUsableAssets,
  makeIssueProviderReferenceUrls,
  makeListDeliveryUrls,
  makeListDerivedAssets,
  makeReadAssetContent,
  makeStoreDerivedOutput,
  makeStoreGeneratedOutput,
  makeUploadAsset,
} from '@/server/contexts/media';
import type {
  makeAssertNotBlocked,
  makeCheckImages,
  makeCheckOutput,
  makeCheckPrompt,
  makeRecordProviderRefusal,
} from '@/server/contexts/moderation';
import type { makeNotifyRunFinished } from '@/server/contexts/notifications';
import type { makeFindUsablePersonas, makeResolveIdentityReferences } from '@/server/contexts/personas';
import { WORKFLOW_TASKS } from '@/server/contexts/workflows';
import type { Platform } from '../platform';
export type GenerationCreditsAdapterDeps = {
  readonly spend: ReturnType<typeof makeSpend>;
  readonly refund: ReturnType<typeof makeRefund>;
};
export function makeGenerationCreditsPort(deps: GenerationCreditsAdapterDeps): CreditsPort {
  return {
    async spendForRun(tx, movement) {
      const result = await deps.spend(
        {
          userId: movement.userId,
          amount: movement.credits,
          reason: 'generation_charge',
          reference: { type: 'run', id: movement.runId },
          idempotencyKey: movement.idempotencyKey,
        },
        tx,
      );
      return result.entryId;
    },
    async refundRun(tx, movement) {
      const result = await deps.refund(
        {
          userId: movement.userId,
          amount: movement.credits,
          reason: 'generation_refund',
          reference: { type: 'run', id: movement.runId },
          idempotencyKey: movement.idempotencyKey,
        },
        tx,
      );
      return result.entryId;
    },
  };
}
export type GenerationAccountsAdapterDeps = {
  readonly assertMayGenerate: ReturnType<typeof makeAssertMayGenerate>;
  readonly claimTeaser: ReturnType<typeof makeClaimTeaser>;
  readonly releaseTeaser: ReturnType<typeof makeReleaseTeaser>;
};
export function makeGenerationAccountsPort(deps: GenerationAccountsAdapterDeps): AccountsPort {
  return {
    assertMayGenerate: deps.assertMayGenerate,
    claimTeaser: deps.claimTeaser,
    releaseTeaser: deps.releaseTeaser,
  };
}
export type GenerationEntitlementsAdapterDeps = {
  readonly getEntitlements: ReturnType<typeof makeGetEntitlements>;
  readonly tryUseAllowance: ReturnType<typeof makeTryUseAllowance>;
  readonly releaseAllowance: ReturnType<typeof makeReleaseAllowance>;
};
export function makeGenerationEntitlementsPort(deps: GenerationEntitlementsAdapterDeps): EntitlementsPort {
  return {
    entitlements: async (userId) => (await deps.getEntitlements(userId)).modes,
    tryUseAllowance: deps.tryUseAllowance,
    releaseAllowance: deps.releaseAllowance,
  };
}
export type GenerationModerationAdapterDeps = {
  readonly moderation: {
    readonly assertNotBlocked: ReturnType<typeof makeAssertNotBlocked>;
    readonly checkPrompt: ReturnType<typeof makeCheckPrompt>;
    readonly checkImages: ReturnType<typeof makeCheckImages>;
    readonly checkOutput: ReturnType<typeof makeCheckOutput>;
    readonly recordProviderRefusal: ReturnType<typeof makeRecordProviderRefusal>;
  };
  readonly media: {
    readonly issueProviderReferenceUrls: ReturnType<typeof makeIssueProviderReferenceUrls>;
  };
};
export function makeGenerationModerationPort(deps: GenerationModerationAdapterDeps): ModerationPort {
  return {
    assertNotBlocked: (userId) => deps.moderation.assertNotBlocked(userId),
    checkPrompt: (check) => deps.moderation.checkPrompt(check),
    async checkImages(check) {
      if (check.assetIds.length === 0) return;
      const signed = await deps.media.issueProviderReferenceUrls(check.userId, check.assetIds);
      await deps.moderation.checkImages({
        userId: check.userId,
        runId: check.runId,
        imageUrls: [...signed.values()],
      });
    },
    checkOutput: (check) => deps.moderation.checkOutput(check),
    recordProviderRefusal: (refusal) => deps.moderation.recordProviderRefusal(refusal),
  };
}
export type GenerationReferencesAdapterDeps = {
  readonly media: {
    readonly findUsableAssets: ReturnType<typeof makeFindUsableAssets>;
  };
  readonly personas: {
    readonly findUsablePersonas: ReturnType<typeof makeFindUsablePersonas>;
  };
};
export function makeGenerationReferencesPort(deps: GenerationReferencesAdapterDeps): ReferencesPort {
  return {
    findAssets: deps.media.findUsableAssets,
    findPersonas: deps.personas.findUsablePersonas,
  };
}
export type GenerationMediaAdapterDeps = {
  readonly issueProviderReferenceUrls: ReturnType<typeof makeIssueProviderReferenceUrls>;
  readonly listDeliveryUrls: ReturnType<typeof makeListDeliveryUrls>;
  readonly storeGeneratedOutput: ReturnType<typeof makeStoreGeneratedOutput>;
  readonly storeDerivedOutput: ReturnType<typeof makeStoreDerivedOutput>;
  readonly listDerivedAssets: ReturnType<typeof makeListDerivedAssets>;
  readonly readAssetContent: ReturnType<typeof makeReadAssetContent>;
  readonly archiveAssets: ReturnType<typeof makeArchiveAssets>;
  readonly uploadAsset: ReturnType<typeof makeUploadAsset>;
};
export function makeGenerationMediaPort(deps: GenerationMediaAdapterDeps): MediaPort {
  const actorFor = (ownerId: UserId): Actor => ({ kind: 'user', userId: ownerId, isAdmin: false });
  return {
    signForProvider: deps.issueProviderReferenceUrls,
    deliveryUrls: deps.listDeliveryUrls,
    storeGeneratedOutput: deps.storeGeneratedOutput,
    storeDerivedOutput: deps.storeDerivedOutput,
    async derivedOutputs(ownerId, runId) {
      const derived = await deps.listDerivedAssets(actorFor(ownerId), ownerId, runId);
      return derived.map((asset) => ({ assetId: asset.id, derivedFromAssetId: asset.derivedFromAssetId }));
    },
    async outputBytes(ownerId, assetId) {
      try {
        return await deps.readAssetContent(actorFor(ownerId), assetId);
      } catch (error) {
        if (error instanceof AppError && error.code === 'media.asset_not_found') return null;
        throw error;
      }
    },
    archiveAssets: (tx, ownerId, assetIds) => deps.archiveAssets(actorFor(ownerId), ownerId, assetIds, tx),
    async uploadInspirationImage(ownerId, image) {
      const asset = await deps.uploadAsset(actorFor(ownerId), {
        purpose: 'inspiration',
        bytes: image.bytes,
        contentType: image.contentType,
        originalFileName: null,
      });
      return asset.id;
    },
  };
}
export type GenerationPersonasAdapterDeps = {
  readonly resolveIdentityReferences: ReturnType<typeof makeResolveIdentityReferences>;
};
export function makeGenerationPersonasPort(deps: GenerationPersonasAdapterDeps): PersonasPort {
  return { identityReferences: deps.resolveIdentityReferences };
}
export type GenerationRunLifecycleAdapterDeps = {
  readonly queue: JobQueue;
  readonly notifyRunFinished: ReturnType<typeof makeNotifyRunFinished>;
};
export function makeGenerationRunLifecyclePort(deps: GenerationRunLifecycleAdapterDeps): RunLifecyclePort {
  return {
    async runEnded(tx: Transaction, run: GenerationRunState) {
      if (run.lineage.workflowRunId !== null) {
        await enqueueTask(deps.queue, tx, WORKFLOW_TASKS.onGenerationRunFinished, { runId: run.id });
      }
      if (run.status === 'completed' || run.status === 'failed') {
        const isDocument = findModeDefinition(run.mode)?.outputKind === 'json';
        const firstAssetId = isDocument
          ? null
          : (run.slots.find((slot) => slot.assetId !== null)?.assetId ?? null);
        await deps.notifyRunFinished(
          { userId: run.ownerId, runId: run.id, outcome: run.status, firstAssetId },
          tx,
        );
      }
    },
  };
}
export type ModeAdapterDepsInputs = {
  readonly platform: Platform;
  readonly recentPlans: ReturnType<typeof createRecentPlans>;
  readonly providerRouting: Pick<ProviderSettingsRepository, 'routing'>;
  readonly textModelDnsLookup?: DnsLookup;
};
export function buildModeAdapters(deps: ModeAdapterDepsInputs) {
  const fake = generationConfig().GENERATION_PROVIDERS === 'fake';
  const fakeDeps = { delayMs: fakeProvidersConfig().FAKE_PROVIDER_DELAY_MS };
  const textModels = fake
    ? createFakeTextModels(fakeDeps)
    : createTextModels({
        fetch: deps.platform.fetch,
        lookup: deps.textModelDnsLookup,
        routing: deps.providerRouting,
      });
  const { imageModels, videoModels } = fake
    ? { imageModels: createFakeImageModels(fakeDeps), videoModels: createFakeVideoModels(fakeDeps) }
    : createProviderModels({
        fetch: deps.platform.fetch,
        clock: deps.platform.clock,
        routing: deps.providerRouting,
      });
  const modeAdapterDeps: ModeAdapterDeps = {
    textModels,
    imageModels,
    videoModels,
    download: (url) =>
      downloadProviderOutput(url, {
        fetch: deps.platform.fetch,
        allowLocalPreview: fake,
        lookup: deps.textModelDnsLookup,
      }),
    isFinalDownloadFailure: (error) => error instanceof OutputDownloadFailed,
    recentPlans: deps.recentPlans,
    logger: deps.platform.logger.child({ context: 'generation.modes' }),
  };
  return { adapters: createModeAdapters(modeAdapterDeps), providerLimits: providerGroupLimits() };
}
