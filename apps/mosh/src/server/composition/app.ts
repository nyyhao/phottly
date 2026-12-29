import { liveAvailability } from '@/server/contexts/generation/application/model-availability';
import { previewAccess } from './local-preview';
import { createPolicy } from '@/server/contexts/moderation/infrastructure/policy';
import {
  makeBanAuthUser,
  makeBeginOAuthSignIn,
  makeCompleteOAuthSignIn,
  makeCompletePasswordReset,
  makeDeleteAuthUser,
  makeFindAccountByEmail,
  makeSearchAccountsByEmail,
  makeGetAccountCreatedAt,
  makeGetAccountEmail,
  makeGetIdentitySummary,
  makeGetRole,
  makeGetSignupPolicy,
  makeRefreshSession,
  makeRequestPasswordReset,
  makeResolveActor,
  makeSetRole,
  makeSetSignupPolicy,
  makeSignInWithPassword,
  makeSignOut,
  makeSignUpWithPassword,
  makeUnbanAuthUser,
  makeVerifyPasswordRecovery,
  makeVerifySession,
} from '@/server/contexts/identity';
import { createDisposableDomainsRepository } from '@/server/contexts/identity/infrastructure/db/disposable-domains-repository';
import { identityConfig } from '@/server/contexts/identity/infrastructure/config';
import { createAccountStatusRepository } from '@/server/contexts/identity/infrastructure/db/account-status-repository';
import { createRoleRepository } from '@/server/contexts/identity/infrastructure/db/role-repository';
import { createSignupPolicyRepository } from '@/server/contexts/identity/infrastructure/db/signup-policy-repository';
import { createGoTrueAuthProvider } from '@/server/contexts/identity/infrastructure/gotrue/gotrue-auth-provider';
import { createLocalHumanVerification } from '@/server/contexts/identity/infrastructure/turnstile/local-human-verification';
import { createTurnstileHumanVerification } from '@/server/contexts/identity/infrastructure/turnstile/turnstile-human-verification';
import { kernelConfig } from '@/server/kernel/infrastructure/config';
import {
  makeNotifyOps,
  makeNotifyRunFinished,
  makeRegisterPushToken,
  makeSendOpsEvent,
  makeSendPush,
  makeSetPushPreference,
  makeUnregisterPushTokens,
} from '@/server/contexts/notifications';
import { createPushPreferencesRepository } from '@/server/contexts/notifications/infrastructure/db/push-preferences-repository';
import { createPushTokensRepository } from '@/server/contexts/notifications/infrastructure/db/push-tokens-repository';
import { createDiscordWebhook } from '@/server/contexts/notifications/infrastructure/discord/discord-webhook';
import { notificationsConfig } from '@/server/contexts/notifications/infrastructure/config';
import { createExpoPushSender } from '@/server/contexts/notifications/infrastructure/expo/expo-push-sender';
import { notificationsTasks } from '@/server/contexts/notifications/interface/tasks/notifications-tasks';
import {
  makeAdjust,
  makeClawBack,
  makeGetBalance,
  makeGrant,
  makeListLedger,
  makeRefund,
  makeSpend,
} from '@/server/contexts/credits';
import { createLedgerQueries } from '@/server/contexts/credits/infrastructure/db/ledger-queries';
import { createLedgerRepository } from '@/server/contexts/credits/infrastructure/db/ledger-repository';
import {
  makeAssertNotBlocked,
  makeCaptureEvidenceBeforeErasure,
  makeCheckImages,
  makeCheckOutput,
  makeCheckPrompt,
  makeCheckUpload,
  makeGetModerationStatus,
  makeLiftSuspension,
  makeListReports,
  makePurgeExpiredHolds,
  makeRecordProviderRefusal,
  makeReportAsset,
  makeResolveReport,
  makeSubmitRemovalRequest,
  makeSuspendUser,
} from '@/server/contexts/moderation';
import { moderationConfig } from '@/server/contexts/moderation/infrastructure/config';
import { createBlockedIdentitiesRepository } from '@/server/contexts/moderation/infrastructure/db/blocked-identities-repository';
import { createEventsRepository } from '@/server/contexts/moderation/infrastructure/db/events-repository';
import { createEvidenceRepository } from '@/server/contexts/moderation/infrastructure/db/evidence-repository';
import { createRemovalRequestsRepository } from '@/server/contexts/moderation/infrastructure/db/removal-requests-repository';
import { createReportsRepository } from '@/server/contexts/moderation/infrastructure/db/reports-repository';
import { createSuspensionsRepository } from '@/server/contexts/moderation/infrastructure/db/suspensions-repository';
import { moderationTasks } from '@/server/contexts/moderation/interface/tasks/moderation-tasks';
import {
  makeArchiveAsset,
  makeArchiveAssets,
  makeBackfillThumbnails,
  makeFindUsableAssets,
  makeGetAsset,
  makeGetDeliveryUrl,
  makeGetOwnerAssetCounts,
  makeGetStorageReconciliation,
  makeGetBucketReconciliation,
  makePresignObjectKey,
  makeGetStorageStats,
  makeIssueProviderReferenceUrls,
  makeCountAdminAssets,
  makeListAdminAssets,
  makeListAssets,
  makeListDeliveryUrls,
  makeListDerivedAssets,
  makeReadAssetContent,
  makeReapExpiredAssets,
  makeRenameAsset,
  makeStoreDerivedOutput,
  makeStoreGeneratedOutput,
  makeUploadAsset,
} from '@/server/contexts/media';
import { createAssetLibraryQueries } from '@/server/contexts/media/infrastructure/db/asset-library-queries';
import { createAssetRepository } from '@/server/contexts/media/infrastructure/db/asset-repository';
import { createSharpImageProcessor } from '@/server/contexts/media/infrastructure/image/sharp-image-processor';
import { mediaTasks } from '@/server/contexts/media/interface/tasks/media-tasks';
import {
  makeAssertMayGenerate,
  makeAssertMayUploadFaces,
  makeClaimTeaser,
  makeCompleteOnboarding,
  makeCountAccounts,
  makeEnsureAccount,
  makeExportAccountData,
  makeGetAccountSummary,
  makeListAccounts,
  makeRecordConsent,
  makeReleaseTeaser,
  makeRequestAccountDeletion,
  makeRevokeConsent,
  makeSetAudience,
  makeUpdatePreferences,
  makeVerifyAge,
} from '@/server/contexts/accounts';
import { createAgeVerificationRepository } from '@/server/contexts/accounts/infrastructure/db/age-verification-repository';
import { createConsentRepository } from '@/server/contexts/accounts/infrastructure/db/consent-repository';
import { createDeletionRequestRepository } from '@/server/contexts/accounts/infrastructure/db/deletion-request-repository';
import { createPreferencesRepository } from '@/server/contexts/accounts/infrastructure/db/preferences-repository';
import { createProfileRepository } from '@/server/contexts/accounts/infrastructure/db/profile-repository';
import { createTeaserClaimRepository } from '@/server/contexts/accounts/infrastructure/db/teaser-claim-repository';
import {
  makeAddReferenceImage,
  makeArchivePersona,
  makeCreatePersonaFromUpload,
  makeFindUsablePersonas,
  makeGetPersona,
  makeListPersonaImages,
  makeListPersonas,
  makeRemovePersonaImage,
  makeRenamePersona,
  makeResolveIdentityReferences,
  makeSetIdentityAngle,
  makeSetPersonaThumbnail,
} from '@/server/contexts/personas';
import { createPersonaImageRepository } from '@/server/contexts/personas/infrastructure/db/persona-image-repository';
import { createPersonaRepository } from '@/server/contexts/personas/infrastructure/db/persona-repository';
import {
  makeAdminGrantCompSubscription,
  makeGetEntitlements,
  makeGetPlanCatalog,
  makeGetSubscriptionSummary,
  makeGrantDueSubscriptionCredits,
  makeHandleRevenueCatEvent,
  makeHandleStripeEvent,
  makeListCreditPacks,
  makeOpenBillingPortal,
  makeReleaseAllowance,
  makeScheduleDueGrants,
  makeStartCheckout,
  makeTryUseAllowance,
  pricingPolicy as buildPricingPolicy,
} from '@/server/contexts/billing';
import { createAllowanceUsageRepository } from '@/server/contexts/billing/infrastructure/db/allowance-usage-repository';
import { createPurchaseRepository } from '@/server/contexts/billing/infrastructure/db/purchase-repository';
import { createRefundRepository } from '@/server/contexts/billing/infrastructure/db/refund-repository';
import { createSubscriptionRepository } from '@/server/contexts/billing/infrastructure/db/subscription-repository';
import { createWebhookEventRepository } from '@/server/contexts/billing/infrastructure/db/webhook-event-repository';
import { billingTasks } from '@/server/contexts/billing/interface/tasks/billing-tasks';
import {
  makeClaimDailyStreak,
  makeGetFeedbackGiftStatus,
  makeGetStreak,
  makeResetFeedbackGift,
  makeSubmitFeedbackGift,
} from '@/server/contexts/rewards';
import { createFeedbackGiftRepository } from '@/server/contexts/rewards/infrastructure/db/feedback-gift-repository';
import {
  createStreakClaimRepository,
  createStreakRepository,
} from '@/server/contexts/rewards/infrastructure/db/streak-repository';
import {
  makeBurnSlideshowDeck,
  makeCancelProviderTasks,
  makeCancelRun,
  makeCountOwnerRuns,
  makeCountQueueRuns,
  makeDeleteRun,
  makeExecuteRun,
  makeFailRun,
  makeFinalizeRun,
  makeGetModeCatalog,
  makeGetRun,
  makeGetRunTrace,
  makeGetSlideshowDeck,
  makeGetSlotPrompt,
  makeListAdminModes,
  makeListAdminProviders,
  makeListQueue,
  makeListRuns,
  makeListVisibleModes,
  makeProviderUsage,
  makeQuoteRun,
  makeRegenerateSlot,
  makeRenderSlot,
  makeResolveInspirationLink,
  makeSaveProviderRouting,
  makeSetModeAvailability,
  makeStartRun,
  makeSweepStuckRuns,
} from '@/server/contexts/generation';
import { generationConfig } from '@/server/contexts/generation/infrastructure/config';
import { createLinkImageResolver } from '@/server/contexts/generation/infrastructure/inspiration-link/link-image-resolver';
import { burnSlideText } from '@/modes/slideshow-deck/server/text-render';
import { createProviderCalls } from '@/server/contexts/generation/infrastructure/db/provider-calls';
import { createRecentPlans } from '@/server/contexts/generation/infrastructure/db/recent-plans';
import { createStuckRunsPort } from '@/server/contexts/generation/infrastructure/db/stuck-runs';
import {
  createModeSettingsRepository,
  createProviderSettingsRepository,
} from '@/server/contexts/generation/infrastructure/db/settings-repositories';
import {
  createProviderDirectory,
  expectedProviderOf,
  providerGroupLimits,
} from '@/server/contexts/generation/infrastructure/providers';
import { createProviderTaskCancel } from '@/server/contexts/generation/infrastructure/providers/cancel';
import { createRunRepository } from '@/server/contexts/generation/infrastructure/db/run-repository';
import {
  createAdminRunQueries,
  createRunQueries,
} from '@/server/contexts/generation/infrastructure/db/run-queries';
import { createRunsCleanup } from '@/server/contexts/generation/infrastructure/db/runs-cleanup';
import { createStudioActivityQuery } from '@/server/contexts/generation/infrastructure/db/studio-activity';
import { createSuccessfulRunCount } from '@/server/contexts/generation/infrastructure/db/successful-run-count';
import { generationTasks } from '@/server/contexts/generation/interface/tasks/generation-tasks';
import {
  makeAdvanceWorkflowRun,
  makeCancelWorkflowRun,
  makeCreateWorkflow,
  makeDeleteWorkflow,
  makeGetWorkflow,
  makeGetWorkflowRun,
  makeListWorkflows,
  makeOnGenerationRunFinished,
  makeQuoteWorkflowRun,
  makeStartWorkflowRun,
  makeUpdateWorkflow,
} from '@/server/contexts/workflows';
import { createWorkflowQueries } from '@/server/contexts/workflows/infrastructure/db/workflow-queries';
import { createWorkflowRepository } from '@/server/contexts/workflows/infrastructure/db/workflow-repository';
import { createWorkflowRunQueries } from '@/server/contexts/workflows/infrastructure/db/workflow-run-queries';
import { createWorkflowRunRepository } from '@/server/contexts/workflows/infrastructure/db/workflow-run-repository';
import { workflowTasks } from '@/server/contexts/workflows/interface/tasks/workflow-tasks';
import {
  billingAllowsSandboxWebhooks,
  buildBillingRevenueCatGateway,
  buildBillingStripeGateway,
  makeBillingCreditsLedgerPort,
  makeBillingIdentityPort,
  makeBillingOpsNotifierPort,
} from './adapters/billing';
import { makeAccountDataContributors, makeAccountErasure } from './adapters/accounts';
import {
  buildModeAdapters,
  makeGenerationAccountsPort,
  makeGenerationCreditsPort,
  makeGenerationEntitlementsPort,
  makeGenerationMediaPort,
  makeGenerationModerationPort,
  makeGenerationPersonasPort,
  makeGenerationReferencesPort,
  makeGenerationRunLifecyclePort,
} from './adapters/generation';
import { makeMediaUploadModerationPort } from './adapters/media';
import {
  makeModerationCreditsRefundsPort,
  makeModerationIdentityBansPort,
  makeModerationOpsNotifierPort,
} from './adapters/moderation';
import {
  makePersonasAccountGuardsPort,
  makePersonasMediaAssetsPort,
  makePersonasRunsCleanupPort,
  makePersonasStudioActivityPort,
} from './adapters/personas';
import { makeRewardsCreditsPort, makeRewardsEntitlementsPort, makeRewardsUsagePort } from './adapters/rewards';
import { makeWorkflowsGenerationPort, makeWorkflowsMediaPort } from './adapters/workflows';
import { createPlatform, type Platform } from './platform';
export type CreateAppOptions = {
  readonly textModelDnsLookup?: Parameters<typeof buildModeAdapters>[0]['textModelDnsLookup'];
};
export function createApp(platform: Platform, options: CreateAppOptions = {}) {
  const { db, uow, clock, ids, queue, fetch } = platform;
  const identityCfg = identityConfig();
  const authProvider = createGoTrueAuthProvider({
    fetch,
    baseUrl: identityCfg.GOTRUE_URL,
    jwtSecret: identityCfg.SUPABASE_JWT_SECRET,
    clock,
  });
  const humanVerification =
    kernelConfig().APP_ENV === 'local' && !identityCfg.TURNSTILE_SECRET_KEY
      ? createLocalHumanVerification()
      : createTurnstileHumanVerification({ fetch, secretKey: identityCfg.TURNSTILE_SECRET_KEY });
  const roleRepository = createRoleRepository(db);
  const accountStatusRepository = createAccountStatusRepository(db);
  const signupPolicyRepository = createSignupPolicyRepository(db);
  const disposableDomainsRepository = createDisposableDomainsRepository(db);
  const identity = {
    resolveActor: makeResolveActor({
      auth: authProvider,
      roles: roleRepository,
      accountStatus: accountStatusRepository,
    }),
    getRole: makeGetRole({ roles: roleRepository }),
    setRole: makeSetRole({ uow, roles: roleRepository }),
    getSignupPolicy: makeGetSignupPolicy({ signupPolicy: signupPolicyRepository }),
    setSignupPolicy: makeSetSignupPolicy({ signupPolicy: signupPolicyRepository }),
    signInWithPassword: makeSignInWithPassword({ auth: authProvider }),
    signUpWithPassword: makeSignUpWithPassword({
      auth: authProvider,
      humanVerification,
      signupPolicy: signupPolicyRepository,
      disposableDomains: disposableDomainsRepository,
    }),
    signOut: makeSignOut({ auth: authProvider }),
    beginOAuthSignIn: makeBeginOAuthSignIn({ auth: authProvider }),
    completeOAuthSignIn: makeCompleteOAuthSignIn({ auth: authProvider }),
    requestPasswordReset: makeRequestPasswordReset({ auth: authProvider }),
    verifyPasswordRecovery: makeVerifyPasswordRecovery({ auth: authProvider }),
    completePasswordReset: makeCompletePasswordReset({ auth: authProvider }),
    banAuthUser: makeBanAuthUser({ auth: authProvider }),
    unbanAuthUser: makeUnbanAuthUser({ auth: authProvider }),
    deleteAuthUser: makeDeleteAuthUser({ auth: authProvider }),
    getAccountCreatedAt: makeGetAccountCreatedAt({ auth: authProvider }),
    getAccountEmail: makeGetAccountEmail({ auth: authProvider }),
    findAccountByEmail: makeFindAccountByEmail({ auth: authProvider }),
    searchAccountsByEmail: makeSearchAccountsByEmail({ auth: authProvider }),
    getIdentitySummary: makeGetIdentitySummary({ auth: authProvider }),
    verifySession: makeVerifySession({ auth: authProvider }),
    refreshSession: makeRefreshSession({ auth: authProvider }),
  };
  const notificationsCfg = notificationsConfig();
  const discordWebhook = createDiscordWebhook({ fetch, webhookUrl: notificationsCfg.DISCORD_WEBHOOK_URL });
  const expoPushSender = createExpoPushSender({ fetch, accessToken: notificationsCfg.EXPO_ACCESS_TOKEN });
  const pushTokensRepository = createPushTokensRepository(db);
  const pushPreferencesRepository = createPushPreferencesRepository(db);
  const notifications = {
    notifyOps: makeNotifyOps({ uow, queue, ids }),
    notifyRunFinished: makeNotifyRunFinished({ uow, queue, preferences: pushPreferencesRepository, ids }),
    sendOpsEvent: makeSendOpsEvent({ discord: discordWebhook }),
    sendPush: makeSendPush({ uow, expo: expoPushSender, pushTokens: pushTokensRepository }),
    registerPushToken: makeRegisterPushToken({ uow, pushTokens: pushTokensRepository, clock, ids }),
    unregisterPushTokens: makeUnregisterPushTokens({ uow, pushTokens: pushTokensRepository }),
    setPushPreference: makeSetPushPreference({ uow, preferences: pushPreferencesRepository }),
  };
  const notificationsTaskList = notificationsTasks({
    sendPush: notifications.sendPush,
    sendOpsEvent: notifications.sendOpsEvent,
  });
  const ledgerRepository = createLedgerRepository(db);
  const ledgerQueries = createLedgerQueries(db);
  const credits = {
    getBalance: makeGetBalance({ ledgerQueries }),
    listLedger: makeListLedger({ ledgerQueries }),
    spend: makeSpend({ uow, ledger: ledgerRepository, clock, ids }),
    grant: makeGrant({ uow, ledger: ledgerRepository, clock, ids }),
    refund: makeRefund({ uow, ledger: ledgerRepository, clock, ids }),
    clawBack: makeClawBack({ uow, ledger: ledgerRepository, clock, ids }),
    adjust: makeAdjust({ uow, ledger: ledgerRepository, clock, ids }),
  };
  const moderationCfg = moderationConfig();
  const { textClassifier, imageClassifier } = createPolicy(moderationCfg);
  const eventsRepository = createEventsRepository(db);
  const suspensionsRepository = createSuspensionsRepository(db);
  const blockedIdentitiesRepository = createBlockedIdentitiesRepository(db);
  const evidenceRepository = createEvidenceRepository(db);
  const reportsRepository = createReportsRepository(db);
  const removalRequestsRepository = createRemovalRequestsRepository(db);
  const moderationOpsNotifier = makeModerationOpsNotifierPort({ notifyOps: notifications.notifyOps });
  const moderationIdentityBans = makeModerationIdentityBansPort({
    banAuthUser: identity.banAuthUser,
    unbanAuthUser: identity.unbanAuthUser,
  });
  const moderationCreditsRefunds = makeModerationCreditsRefundsPort({ refund: credits.refund });
  const moderation = {
    assertNotBlocked: makeAssertNotBlocked({
      suspensions: suspensionsRepository,
      blockedIdentities: blockedIdentitiesRepository,
      clock,
      hmacSecret: moderationCfg.MODERATION_HMAC_SECRET,
    }),
    checkPrompt: makeCheckPrompt({
      uow,
      events: eventsRepository,
      textClassifier,
      notifier: moderationOpsNotifier,
      clock,
      ids,
    }),
    checkImages: makeCheckImages({
      uow,
      events: eventsRepository,
      imageClassifier,
      notifier: moderationOpsNotifier,
      clock,
      ids,
    }),
    checkOutput: makeCheckOutput({
      uow,
      events: eventsRepository,
      imageClassifier,
      notifier: moderationOpsNotifier,
      clock,
      ids,
    }),
    recordProviderRefusal: makeRecordProviderRefusal({
      uow,
      events: eventsRepository,
      notifier: moderationOpsNotifier,
      clock,
      ids,
    }),
    checkUpload: makeCheckUpload({
      uow,
      events: eventsRepository,
      imageClassifier,
      notifier: moderationOpsNotifier,
      clock,
      ids,
    }),
    suspendUser: makeSuspendUser({
      uow,
      suspensions: suspensionsRepository,
      events: eventsRepository,
      identity: moderationIdentityBans,
      clock,
      ids,
    }),
    liftSuspension: makeLiftSuspension({
      uow,
      suspensions: suspensionsRepository,
      events: eventsRepository,
      identity: moderationIdentityBans,
      clock,
      ids,
    }),
    getModerationStatus: makeGetModerationStatus({ suspensions: suspensionsRepository, clock }),
    reportAsset: makeReportAsset({ uow, reports: reportsRepository, notifier: moderationOpsNotifier, clock, ids }),
    listReports: makeListReports({ reports: reportsRepository }),
    resolveReport: makeResolveReport({
      uow,
      reports: reportsRepository,
      credits: moderationCreditsRefunds,
      clock,
    }),
    submitRemovalRequest: makeSubmitRemovalRequest({
      uow,
      removalRequests: removalRequestsRepository,
      humanVerification,
      rateLimiter: platform.rateLimiter,
      notifier: moderationOpsNotifier,
      clock,
      ids,
    }),
    captureEvidenceBeforeErasure: makeCaptureEvidenceBeforeErasure({
      uow,
      suspensions: suspensionsRepository,
      events: eventsRepository,
      evidence: evidenceRepository,
      blockedIdentities: blockedIdentitiesRepository,
      clock,
      ids,
      hmacSecret: moderationCfg.MODERATION_HMAC_SECRET,
    }),
    purgeExpiredHolds: makePurgeExpiredHolds({
      uow,
      evidence: evidenceRepository,
      blockedIdentities: blockedIdentitiesRepository,
      clock,
    }),
  };
  const moderationTaskList = moderationTasks({ purgeExpiredHolds: moderation.purgeExpiredHolds });
  const assetRepository = createAssetRepository(db);
  const assetLibraryQueries = createAssetLibraryQueries(db);
  const imageProcessor = createSharpImageProcessor();
  const mediaUploadModeration = makeMediaUploadModerationPort({ checkUpload: moderation.checkUpload });
  const media = {
    uploadAsset: makeUploadAsset({
      uow,
      assets: assetRepository,
      blobStore: platform.blobStore,
      imageProcessor,
      moderation: mediaUploadModeration,
      clock,
      ids,
    }),
    getAsset: makeGetAsset({ assets: assetRepository }),
    listAssets: makeListAssets({ library: assetLibraryQueries, blobStore: platform.blobStore, clock }),
    getDeliveryUrl: makeGetDeliveryUrl({ assets: assetRepository, blobStore: platform.blobStore, clock }),
    listDeliveryUrls: makeListDeliveryUrls({ assets: assetRepository, blobStore: platform.blobStore, clock }),
    issueProviderReferenceUrls: makeIssueProviderReferenceUrls({
      assets: assetRepository,
      blobStore: platform.blobStore,
      clock,
    }),
    findUsableAssets: makeFindUsableAssets({ assets: assetRepository, clock }),
    renameAsset: makeRenameAsset({ uow, assets: assetRepository }),
    archiveAsset: makeArchiveAsset({ uow, assets: assetRepository, blobStore: platform.blobStore, clock }),
    archiveAssets: makeArchiveAssets({ uow, assets: assetRepository, clock }),
    listAdminAssets: makeListAdminAssets({ assets: assetRepository }),
    countAdminAssets: makeCountAdminAssets({ assets: assetRepository }),
    readAssetContent: makeReadAssetContent({ assets: assetRepository, blobStore: platform.blobStore }),
    listDerivedAssets: makeListDerivedAssets({ assets: assetRepository }),
    storeDerivedOutput: makeStoreDerivedOutput({
      uow,
      assets: assetRepository,
      blobStore: platform.blobStore,
      imageProcessor,
      clock,
      ids,
    }),
    storeGeneratedOutput: makeStoreGeneratedOutput({
      uow,
      assets: assetRepository,
      blobStore: platform.blobStore,
      imageProcessor,
      clock,
      ids,
    }),
    reapExpiredAssets: makeReapExpiredAssets({ assets: assetRepository, blobStore: platform.blobStore, clock }),
    getStorageReconciliation: makeGetStorageReconciliation({
      assets: assetRepository,
      blobStore: platform.blobStore,
    }),
    getBucketReconciliation: makeGetBucketReconciliation({
      assets: assetRepository,
      blobStore: platform.blobStore,
    }),
    presignObjectKey: makePresignObjectKey({ blobStore: platform.blobStore }),
    getStorageStats: makeGetStorageStats({ assets: assetRepository }),
    getOwnerAssetCounts: makeGetOwnerAssetCounts({ assets: assetRepository }),
    backfillThumbnails: makeBackfillThumbnails({
      uow,
      assets: assetRepository,
      blobStore: platform.blobStore,
      imageProcessor,
      queue,
    }),
  };
  const mediaTaskList = mediaTasks({
    reapExpiredAssets: media.reapExpiredAssets,
    backfillThumbnails: media.backfillThumbnails,
  });
  const profileRepository = createProfileRepository(db);
  const consentRepository = createConsentRepository(db);
  const ageVerificationRepository = createAgeVerificationRepository(db);
  const preferencesRepository = createPreferencesRepository(db);
  const teaserClaimRepository = createTeaserClaimRepository(db);
  const deletionRequestRepository = createDeletionRequestRepository(db);
  const accountGuardDeps = { consents: consentRepository, ageVerifications: ageVerificationRepository, clock };
  const accountsBase = {
    ensureAccount: makeEnsureAccount({ uow, profiles: profileRepository }),
    getAccountSummary: makeGetAccountSummary({
      profiles: profileRepository,
      consents: consentRepository,
      ageVerifications: ageVerificationRepository,
      preferences: preferencesRepository,
      teaserClaims: teaserClaimRepository,
      clock,
    }),
    recordConsent: makeRecordConsent({ uow, consents: consentRepository, clock, ids }),
    revokeConsent: makeRevokeConsent({ uow, consents: consentRepository, clock, ids }),
    verifyAge: makeVerifyAge({ uow, ageVerifications: ageVerificationRepository, clock }),
    setAudience: makeSetAudience({ uow, profiles: profileRepository, clock }),
    updatePreferences: makeUpdatePreferences({ uow, preferences: preferencesRepository }),
    completeOnboarding: makeCompleteOnboarding({ uow, profiles: profileRepository, clock }),
    claimTeaser: makeClaimTeaser({ teaserClaims: teaserClaimRepository, clock }),
    releaseTeaser: makeReleaseTeaser({ teaserClaims: teaserClaimRepository }),
    assertMayGenerate: makeAssertMayGenerate(accountGuardDeps),
    assertMayUploadFaces: makeAssertMayUploadFaces(accountGuardDeps),
    listAccounts: makeListAccounts({ profiles: profileRepository }),
    countAccounts: makeCountAccounts({ profiles: profileRepository }),
  };
  const personaRepository = createPersonaRepository(db);
  const personaImageRepository = createPersonaImageRepository(db);
  const personasMediaAssets = makePersonasMediaAssetsPort({
    uploadAsset: media.uploadAsset,
    archiveAsset: media.archiveAsset,
    findUsableAssets: media.findUsableAssets,
  });
  const personasAccountGuards = makePersonasAccountGuardsPort({
    assertMayUploadFaces: accountsBase.assertMayUploadFaces,
  });
  const personasStudioActivity = makePersonasStudioActivityPort({ latestActivity: createStudioActivityQuery(db) });
  const personasRunsCleanup = makePersonasRunsCleanupPort({ deleteRunsForPersona: createRunsCleanup(db) });
  const personas = {
    createPersonaFromUpload: makeCreatePersonaFromUpload({
      uow,
      personas: personaRepository,
      mediaAssets: personasMediaAssets,
      accountGuards: personasAccountGuards,
      clock,
      ids,
    }),
    renamePersona: makeRenamePersona({ uow, personas: personaRepository }),
    archivePersona: makeArchivePersona({
      uow,
      personas: personaRepository,
      personaImages: personaImageRepository,
      mediaAssets: personasMediaAssets,
      runsCleanup: personasRunsCleanup,
      clock,
    }),
    setPersonaThumbnail: makeSetPersonaThumbnail({
      uow,
      personas: personaRepository,
      personaImages: personaImageRepository,
    }),
    addReferenceImage: makeAddReferenceImage({
      uow,
      personas: personaRepository,
      personaImages: personaImageRepository,
      mediaAssets: personasMediaAssets,
      clock,
      ids,
    }),
    setIdentityAngle: makeSetIdentityAngle({
      uow,
      personas: personaRepository,
      personaImages: personaImageRepository,
      mediaAssets: personasMediaAssets,
      clock,
      ids,
    }),
    removePersonaImage: makeRemovePersonaImage({
      uow,
      personas: personaRepository,
      personaImages: personaImageRepository,
      mediaAssets: personasMediaAssets,
    }),
    getPersona: makeGetPersona({ personas: personaRepository }),
    listPersonaImages: makeListPersonaImages({
      personas: personaRepository,
      personaImages: personaImageRepository,
    }),
    listPersonas: makeListPersonas({ personas: personaRepository, studioActivity: personasStudioActivity }),
    findUsablePersonas: makeFindUsablePersonas({ personas: personaRepository }),
    resolveIdentityReferences: makeResolveIdentityReferences({
      personas: personaRepository,
      personaImages: personaImageRepository,
    }),
  };
  const subscriptionRepository = createSubscriptionRepository(db);
  const purchaseRepository = createPurchaseRepository(db);
  const refundRepository = createRefundRepository(db);
  const webhookEventRepository = createWebhookEventRepository(db);
  const allowanceUsageRepository = createAllowanceUsageRepository(db);
  const billingCreditsLedger = makeBillingCreditsLedgerPort({ grant: credits.grant, clawBack: credits.clawBack });
  const billingOpsNotifier = makeBillingOpsNotifierPort({ notifyOps: notifications.notifyOps });
  const billingIdentity = makeBillingIdentityPort({ accountCreatedAt: identity.getAccountCreatedAt });
  const stripeGateway = buildBillingStripeGateway(platform);
  const revenueCatGateway = buildBillingRevenueCatGateway();
  const billing = {
    getEntitlements: makeGetEntitlements({ subscriptions: subscriptionRepository, clock }),
    getPlanCatalog: makeGetPlanCatalog({
      subscriptions: subscriptionRepository,
      identity: billingIdentity,
      clock,
    }),
    getSubscriptionSummary: makeGetSubscriptionSummary({ subscriptions: subscriptionRepository, clock }),
    listCreditPacks: makeListCreditPacks(),
    startCheckout: makeStartCheckout({
      subscriptions: subscriptionRepository,
      stripe: stripeGateway,
      identity: billingIdentity,
      clock,
    }),
    openBillingPortal: makeOpenBillingPortal({ subscriptions: subscriptionRepository, stripe: stripeGateway }),
    tryUseAllowance: makeTryUseAllowance({
      subscriptions: subscriptionRepository,
      allowanceUsage: allowanceUsageRepository,
      clock,
    }),
    releaseAllowance: makeReleaseAllowance({ allowanceUsage: allowanceUsageRepository, clock }),
    scheduleDueGrants: makeScheduleDueGrants({ uow, subscriptions: subscriptionRepository, queue, clock }),
    grantDueSubscriptionCredits: makeGrantDueSubscriptionCredits({
      uow,
      subscriptions: subscriptionRepository,
      credits: billingCreditsLedger,
      clock,
    }),
    adminGrantCompSubscription: makeAdminGrantCompSubscription({
      uow,
      subscriptions: subscriptionRepository,
      ids,
      clock,
    }),
    handleStripeEvent: makeHandleStripeEvent({
      uow,
      subscriptions: subscriptionRepository,
      purchases: purchaseRepository,
      refunds: refundRepository,
      webhookEvents: webhookEventRepository,
      credits: billingCreditsLedger,
      ops: billingOpsNotifier,
      stripe: stripeGateway,
      clock,
      ids,
    }),
    handleRevenueCatEvent: makeHandleRevenueCatEvent({
      uow,
      subscriptions: subscriptionRepository,
      purchases: purchaseRepository,
      refunds: refundRepository,
      webhookEvents: webhookEventRepository,
      credits: billingCreditsLedger,
      ops: billingOpsNotifier,
      revenueCat: revenueCatGateway,
      allowSandbox: billingAllowsSandboxWebhooks(),
      clock,
      ids,
    }),
  };
  const billingTaskList = billingTasks({
    scheduleDueGrants: billing.scheduleDueGrants,
    grantDueSubscriptionCredits: billing.grantDueSubscriptionCredits,
  });
  const streakRepository = createStreakRepository(db);
  const streakClaimRepository = createStreakClaimRepository(db);
  const feedbackGiftRepository = createFeedbackGiftRepository(db);
  const rewardsCredits = makeRewardsCreditsPort({ grant: credits.grant, adjust: credits.adjust });
  const rewardsEntitlements = makeRewardsEntitlementsPort({ getEntitlements: billing.getEntitlements });
  const rewardsUsage = makeRewardsUsagePort({ successfulRunCount: createSuccessfulRunCount(db) });
  const rewards = {
    getStreak: makeGetStreak({
      streaks: streakRepository,
      streakClaims: streakClaimRepository,
      entitlements: rewardsEntitlements,
      clock,
    }),
    claimDailyStreak: makeClaimDailyStreak({
      uow,
      streaks: streakRepository,
      streakClaims: streakClaimRepository,
      credits: rewardsCredits,
      entitlements: rewardsEntitlements,
      clock,
      ids,
    }),
    getFeedbackGiftStatus: makeGetFeedbackGiftStatus({
      feedbackGifts: feedbackGiftRepository,
      entitlements: rewardsEntitlements,
      usage: rewardsUsage,
    }),
    submitFeedbackGift: makeSubmitFeedbackGift({
      uow,
      feedbackGifts: feedbackGiftRepository,
      credits: rewardsCredits,
      entitlements: rewardsEntitlements,
      usage: rewardsUsage,
      clock,
    }),
    resetFeedbackGift: makeResetFeedbackGift({
      uow,
      feedbackGifts: feedbackGiftRepository,
      credits: rewardsCredits,
    }),
  };
  const runRepository = createRunRepository(db);
  const runQueries = createRunQueries(db);
  const adminRunQueries = createAdminRunQueries(db);
  const providerCalls = createProviderCalls(db, ids, providerGroupLimits(), (model) => expectedProviderOf(model));
  const modeSettings = createModeSettingsRepository(db);
  const providerSettings = createProviderSettingsRepository(db, { clock });
  const providerDirectory = createProviderDirectory();
  const availability =
    generationConfig().GENERATION_PROVIDERS === 'fake'
      ? undefined
      : liveAvailability(providerDirectory, providerSettings);
  const providerTaskCancel = createProviderTaskCancel();
  const stuckRuns = createStuckRunsPort(db);
  const pricingPolicy = buildPricingPolicy();
  const generationCredits = makeGenerationCreditsPort({ spend: credits.spend, refund: credits.refund });
  const generationAccounts = makeGenerationAccountsPort({
    assertMayGenerate: accountsBase.assertMayGenerate,
    claimTeaser: accountsBase.claimTeaser,
    releaseTeaser: accountsBase.releaseTeaser,
  });
  const generationEntitlements = makeGenerationEntitlementsPort({
    getEntitlements: billing.getEntitlements,
    tryUseAllowance: billing.tryUseAllowance,
    releaseAllowance: billing.releaseAllowance,
  });
  const generationModeration = makeGenerationModerationPort({
    moderation: {
      assertNotBlocked: moderation.assertNotBlocked,
      checkPrompt: moderation.checkPrompt,
      checkImages: moderation.checkImages,
      checkOutput: moderation.checkOutput,
      recordProviderRefusal: moderation.recordProviderRefusal,
    },
    media: { issueProviderReferenceUrls: media.issueProviderReferenceUrls },
  });
  const generationReferences = makeGenerationReferencesPort({
    media: { findUsableAssets: media.findUsableAssets },
    personas: { findUsablePersonas: personas.findUsablePersonas },
  });
  const generationMedia = makeGenerationMediaPort({
    issueProviderReferenceUrls: media.issueProviderReferenceUrls,
    listDeliveryUrls: media.listDeliveryUrls,
    storeGeneratedOutput: media.storeGeneratedOutput,
    storeDerivedOutput: media.storeDerivedOutput,
    listDerivedAssets: media.listDerivedAssets,
    readAssetContent: media.readAssetContent,
    archiveAssets: media.archiveAssets,
    uploadAsset: media.uploadAsset,
  });
  const inspirationLinkResolver = createLinkImageResolver({
    fetch: platform.fetch,
    lookup: options.textModelDnsLookup,
  });
  const generationPersonas = makeGenerationPersonasPort({
    resolveIdentityReferences: personas.resolveIdentityReferences,
  });
  const generationLifecycle = makeGenerationRunLifecyclePort({
    queue,
    notifyRunFinished: notifications.notifyRunFinished,
  });
  const { adapters: modeAdapters } = buildModeAdapters({
    platform,
    recentPlans: createRecentPlans(db),
    providerRouting: providerSettings,
    textModelDnsLookup: options.textModelDnsLookup,
  });
  const generationSettlement = {
    credits: generationCredits,
    accounts: generationAccounts,
    entitlements: generationEntitlements,
  };
  const generationEndRun = { ...generationSettlement, lifecycle: generationLifecycle };
  const generationReferenceSigning = { media: generationMedia, personas: generationPersonas };
  const generation = {
    startRun: makeStartRun({
      availability,
      uow,
      runs: runRepository,
      modeSettings,
      credits: generationCredits,
      accounts: generationAccounts,
      entitlements: generationEntitlements,
      moderation: generationModeration,
      references: generationReferences,
      queue,
      clock,
      ids,
      pricingPolicy,
    }),
    getRun: makeGetRun({ runQueries, media: generationMedia }),
    listRuns: makeListRuns({ runQueries, media: generationMedia }),
    cancelRun: makeCancelRun({
      ...generationEndRun,
      uow,
      runs: runRepository,
      providerCalls,
      media: generationMedia,
      queue,
      clock,
    }),
    deleteRun: makeDeleteRun({ uow, runs: runRepository, media: generationMedia, clock }),
    resolveInspirationLink: makeResolveInspirationLink({
      linkResolver: inspirationLinkResolver,
      media: generationMedia,
    }),
    regenerateSlot: makeRegenerateSlot({
      availability,
      uow,
      runs: runRepository,
      modeSettings,
      runQueries,
      credits: generationCredits,
      accounts: generationAccounts,
      entitlements: generationEntitlements,
      moderation: generationModeration,
      references: generationReferences,
      queue,
      clock,
      ids,
      pricingPolicy,
    }),
    getModeCatalog: makeGetModeCatalog({
      availability,
      entitlements: generationEntitlements,
      modeSettings,
      pricingPolicy,
    }),
    quoteRun: makeQuoteRun({ availability, entitlements: generationEntitlements, modeSettings, pricingPolicy }),
    executeRun: makeExecuteRun({
      ...generationReferenceSigning,
      ...generationEndRun,
      uow,
      runs: runRepository,
      adapters: modeAdapters,
      queue,
      clock,
    }),
    renderSlot: makeRenderSlot({
      ...generationReferenceSigning,
      uow,
      runs: runRepository,
      adapters: modeAdapters,
      providerCalls,
      moderation: generationModeration,
      media: generationMedia,
      queue,
      clock,
    }),
    finalizeRun: makeFinalizeRun({ ...generationEndRun, uow, runs: runRepository, clock }),
    failRun: makeFailRun({ ...generationEndRun, uow, runs: runRepository, providerCalls, queue, clock }),
    cancelProviderTasks: makeCancelProviderTasks({ providerCalls, providerTaskCancel }),
    sweepStuckRuns: makeSweepStuckRuns({
      stuckRuns,
      uow,
      runs: runRepository,
      providerCalls,
      queue,
      clock,
      staleAfterMs: generationConfig().GENERATION_STUCK_RUN_MINUTES * 60000,
    }),
    listQueue: makeListQueue({ adminRunQueries }),
    countOwnerRuns: makeCountOwnerRuns({ adminRunQueries }),
    countQueueRuns: makeCountQueueRuns({ adminRunQueries }),
    getRunTrace: makeGetRunTrace({ adminRunQueries, media: generationMedia }),
    providerUsage: makeProviderUsage({ adminRunQueries }),
    listVisibleModes: makeListVisibleModes({ availability, modeSettings }),
    listAdminModes: makeListAdminModes({ modeSettings }),
    setModeAvailability: makeSetModeAvailability({ modeSettings }),
    listAdminProviders: makeListAdminProviders({ providerDirectory, providerSettings }),
    saveProviderRouting: makeSaveProviderRouting({ providerDirectory, providerSettings }),
    getSlotPrompt: makeGetSlotPrompt({ adminRunQueries }),
    getSlideshowDeck: makeGetSlideshowDeck({ runQueries, media: generationMedia }),
    burnSlideshowDeck: makeBurnSlideshowDeck({ runQueries, media: generationMedia, burnText: burnSlideText }),
  };
  const generationTaskList = generationTasks({
    executeRun: generation.executeRun,
    renderSlot: generation.renderSlot,
    finalizeRun: generation.finalizeRun,
    failRun: generation.failRun,
    cancelProviderTasks: generation.cancelProviderTasks,
    sweepStuckRuns: generation.sweepStuckRuns,
  });
  const workflowRepository = createWorkflowRepository(db);
  const workflowQueries = createWorkflowQueries(db);
  const workflowRunRepository = createWorkflowRunRepository(db);
  const workflowRunQueries = createWorkflowRunQueries(db);
  const workflowsGeneration = makeWorkflowsGenerationPort({
    quoteRun: generation.quoteRun,
    startRun: generation.startRun,
    getRun: generation.getRun,
    cancelRun: generation.cancelRun,
  });
  const workflowsMedia = makeWorkflowsMediaPort({ findUsableAssets: media.findUsableAssets });
  const workflows = {
    createWorkflow: makeCreateWorkflow({ uow, workflows: workflowRepository, media: workflowsMedia, clock, ids }),
    updateWorkflow: makeUpdateWorkflow({ uow, workflows: workflowRepository, media: workflowsMedia, clock }),
    deleteWorkflow: makeDeleteWorkflow({ uow, workflows: workflowRepository }),
    getWorkflow: makeGetWorkflow({ workflows: workflowRepository }),
    listWorkflows: makeListWorkflows({ workflowQueries }),
    quoteWorkflowRun: makeQuoteWorkflowRun({ workflows: workflowRepository, generation: workflowsGeneration }),
    startWorkflowRun: makeStartWorkflowRun({
      uow,
      workflows: workflowRepository,
      workflowRuns: workflowRunRepository,
      generation: workflowsGeneration,
      queue,
      clock,
      ids,
    }),
    getWorkflowRun: makeGetWorkflowRun({ workflowRunQueries }),
    cancelWorkflowRun: makeCancelWorkflowRun({
      uow,
      workflowRuns: workflowRunRepository,
      generation: workflowsGeneration,
      clock,
    }),
    advanceWorkflowRun: makeAdvanceWorkflowRun({
      uow,
      workflowRuns: workflowRunRepository,
      generation: workflowsGeneration,
      clock,
    }),
    onGenerationRunFinished: makeOnGenerationRunFinished({
      uow,
      workflowRuns: workflowRunRepository,
      generation: workflowsGeneration,
      queue,
    }),
  };
  const workflowsTaskList = workflowTasks({
    advanceWorkflowRun: workflows.advanceWorkflowRun,
    onGenerationRunFinished: workflows.onGenerationRunFinished,
  });
  const accountErasure = makeAccountErasure({
    getAccountEmail: identity.getAccountEmail,
    captureEvidenceBeforeErasure: moderation.captureEvidenceBeforeErasure,
    deleteAuthUser: identity.deleteAuthUser,
    assets: assetRepository,
    blobStore: platform.blobStore,
    logger: platform.logger,
  });
  const accountDataContributors = makeAccountDataContributors({
    credits: { listLedger: credits.listLedger },
    generation: { listRuns: generation.listRuns },
    billing: { getSubscriptionSummary: billing.getSubscriptionSummary },
    personas: { listPersonas: personas.listPersonas },
    media: { listAssets: media.listAssets },
    rewards: { getStreak: rewards.getStreak, getFeedbackGiftStatus: rewards.getFeedbackGiftStatus },
    workflows: { listWorkflows: workflows.listWorkflows },
    notifications: { pushTokens: pushTokensRepository, pushPreferences: pushPreferencesRepository },
  });
  const accounts = {
    ...accountsBase,
    requestAccountDeletion: makeRequestAccountDeletion({
      deletionRequests: deletionRequestRepository,
      erasure: accountErasure,
      clock,
      ids,
    }),
    exportAccountData: makeExportAccountData({
      profiles: profileRepository,
      consents: consentRepository,
      ageVerifications: ageVerificationRepository,
      preferences: preferencesRepository,
      teaserClaims: teaserClaimRepository,
      contributors: accountDataContributors,
      clock,
    }),
  };
  const preview = previewAccess({ uow, clock, ids, subscriptions: subscriptionRepository, grant: credits.grant });
  return {
    identity: {
      ...identity,
      signUpWithPassword: preview(identity.signUpWithPassword),
      signInWithPassword: preview(identity.signInWithPassword),
      completeOAuthSignIn: preview(identity.completeOAuthSignIn),
    },
    notifications,
    credits,
    moderation,
    media,
    accounts,
    personas,
    billing,
    rewards,
    generation,
    workflows,
    tasks: [
      ...notificationsTaskList,
      ...moderationTaskList,
      ...mediaTaskList,
      ...billingTaskList,
      ...generationTaskList,
      ...workflowsTaskList,
    ],
  };
}
export type App = ReturnType<typeof createApp>;
let processPlatform: Platform | null = null;
let processApp: App | null = null;
export function getPlatform(): Platform {
  if (!processPlatform) processPlatform = createPlatform();
  return processPlatform;
}
export function getApp(): App {
  if (!processApp) processApp = createApp(getPlatform());
  return processApp;
}
