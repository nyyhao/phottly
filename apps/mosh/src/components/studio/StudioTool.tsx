'use client';
import { useIsModeVisible, useIsModelVisible } from '@/modes/_kit/mode-visibility';
import { firstMode, initialSettings } from './available-settings';
import { errorMessage } from '@/lib/errors';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { meResponse } from '@/contracts/accounts';
import { startRunResponse } from '@/contracts/generation';
import { apiClient, ApiError, newIdempotencyKey, paths } from '@/features/api';
import { Tabs, TabsContent } from '@/components/mosh/tabs';
import { cn } from '@/lib/utils';
import { useAppUser } from '@/providers/AppUserContext';
import { useCreditPaywall } from '@/providers/CreditPaywallContext';
import { useAiConsent } from '@/providers/AiConsentContext';
import { planAllowsCustomPersonaUpload, planAllowsVideoMode, planTierAtLeast } from '@/config/subscription-plans';
import {
  getPersonaPhotoshootPlatformCreditCost,
  getVideoPlatformCreditCost,
} from '@/lib/pricing/platform-economics';
import type { ImageResolution } from '@/server/contexts/generation/domain/models/render-spec';
import {
  FRAME_COUNT_OPTIONS,
  EDIT_FRAME_COUNT_OPTIONS,
  INSPIRATION_FRAME_COUNT_OPTIONS,
} from './studio.constants';
import type { StudioAsset, Photoshoot, StudioToast } from './studio.types';
import {
  getPhotoshootGenerationStatus,
  getCastMemberDisplayName,
  isPendingAsset,
  sortPersonaAssets,
  type PersonaSortOrder,
  accountBlockedToast,
  isAccountBlockMessage,
  isPolicyBlockMessage,
  policyBlockedToast,
  mergePhotoshootLists,
  mergeVideoBackfill,
  runStatusToGenerationStatus,
} from './studio.utils';
import { useAutoSelectPersona } from './use-auto-select-persona';
import { videoStudioModelOption } from './video-models';
import { useStudioTab } from './use-studio-tab';
import { useRegenFrame } from './use-regen-frame';
import { useFrameActions } from './use-frame-actions';
import { useVideoPolling } from './useVideoPolling';
import { AssetReportDialog, type AssetReportTarget } from './AssetReportDialog';
import { ImageLightbox, type LightboxState } from './ImageLightbox';
import { StudioLibraryTab } from './StudioLibraryTab';
import { AdminProviderStatsTab } from './AdminProviderStatsTab';
import { StudioConversationTab } from './StudioConversationTab';
import { FirstGenerationNoticeDialog } from './StudioConversationDialogs';
import { StudioGenerationToast } from './StudioGenerationToast';
import { hasSeenFirstGenerationNotice, markFirstGenerationNoticeSeen } from './first-generation-notice';
import type { ConversationComposerMode } from './studio-conversation-tab.types';
import { buildConversationTimelineGroups } from './studio-timeline';
import { useStudioAssets } from './useStudioAssets';
import { useSubjectTimeline } from './useSubjectTimeline';
import { useGenerationPolling } from './useGenerationPolling';
import { usePersonaExtras } from './usePersonaExtras';
import type { PersonaAngleSlot } from './persona-references';
import { collectConversationRailPersonas, collectGeneratingConversationSubjects } from './studio-rail';
import {
  COMPOSER_MODE_SPEC,
  applySettingsPatch,
  backendModeFor,
  type ComposerRequestContext,
  type ComposerSettings,
  type ComposerSettingsByMode,
} from './composer-spec';
const STANDARD_FRAME_OPTIONS = [...FRAME_COUNT_OPTIONS];
const INSPIRATION_FRAME_OPTIONS = [...INSPIRATION_FRAME_COUNT_OPTIONS];
const EDIT_FRAME_OPTIONS = [...EDIT_FRAME_COUNT_OPTIONS];
export default function StudioTool() {
  const initialMode = firstMode(useIsModeVisible());
  if (!initialMode)
    return (
      <p className="m-auto max-w-md px-6 text-center text-mosh-muted">
        No studio modes are available yet. Ask your administrator to connect an image or video provider.
      </p>
    );
  return <ComposerStudio initialMode={initialMode} />;
}
function ComposerStudio({ initialMode }: { initialMode: ConversationComposerMode }) {
  const available = useIsModelVisible();

  const { setCredits, subscriptionPlan, hasActiveSubscription, isAdmin, credits } = useAppUser();
  const { openCreditPaywall } = useCreditPaywall();
  const { ensureConsent } = useAiConsent();
  const ensureCreditsForGeneration = useCallback(
    (requiredCredits: number) => {
      if (requiredCredits <= 0) return true;
      if (typeof credits === 'number' && credits >= requiredCredits) {
        return true;
      }
      openCreditPaywall({
        requiredCredits,
        currentCredits: credits,
      });
      return false;
    },
    [credits, openCreditPaywall],
  );
  const handleOpenUpgradePaywall = useCallback(() => {
    openCreditPaywall({ requiredCredits: 0, currentCredits: credits });
  }, [credits, openCreditPaywall]);
  const { activeTab, navigateTab } = useStudioTab(isAdmin);
  const [conversationPersonaId, setConversationPersonaId] = useState<string | null>(null);
  const {
    personas,
    photoshoots,
    videos,
    conversationSubjectLatestAt,
    loadingAssets,
    assetsLoadError,
    uploadedPhotoAssets,
    selectablePersonas,
    generationRailIds,
    generationRailLatestUsage,
    setPhotoshoots,
    setVideos,
    setAssetsLoadError,
    refreshAssets,
    handleDeleteAsset,
    handleDeletePersonaFromPicker,
    handleDeleteConversation: deleteConversationAssets,
    handleDeleteGenerationPhoto,
    handleCancelGeneration,
    handleRenamePersona,
    handleUploadCustomPersona,
    deletingPersonaId,
    deletingConversation,
    cancellingGenerationIds,
    deletingGenerationPhotoKeys,
    customPersonaUploadError,
    uploadingCustomPersona,
    editingPersonaId,
    setEditingPersonaId,
    personaNameDraft,
    setPersonaNameDraft,
    savingPersonaNameId,
    personaLibraryError,
  } = useStudioAssets({
    conversationPersonaId,
    ensureConsent,
    setCredits,
    onSubjectDeleted: useCallback((assetId: string) => {
      setPhotoshootPersonaId((prev) => (prev === assetId ? '' : prev));
      setSelfiesPersonaId((prev) => (prev === assetId ? '' : prev));
      setConversationPersonaId((prev) => (prev === assetId ? null : prev));
    }, []),
    onConversationDeleted: useCallback((personaId: string) => {
      setPhotoshootPersonaId((prev) => (prev === personaId ? '' : prev));
      setSelfiesPersonaId((prev) => (prev === personaId ? '' : prev));
      setConversationPersonaId(null);
    }, []),
    onPersonaUploaded: useCallback((assetId: string) => {
      setConversationPersonaId(assetId);
      setConversationComposerMode('photoshoot');
    }, []),
    onGenerationRemoved: useCallback((generationId: string) => {
      setPhotoshootGenerationId((prev) => (prev === generationId ? null : prev));
      setSelfiesGenerationId((prev) => (prev === generationId ? null : prev));
      setVideoGenerationId((prev) => (prev === generationId ? null : prev));
    }, []),
  });
  const [personaSort, setPersonaSort] = useState<PersonaSortOrder>('newest');
  const sortedPersonas = useMemo(() => sortPersonaAssets(personas, personaSort), [personas, personaSort]);
  const [photoshootPersonaId, setPhotoshootPersonaId] = useState<string>('');
  const [photoshootGenerationId, setPhotoshootGenerationId] = useState<string | null>(null);
  const [personaPickerOpen, setPersonaPickerOpen] = useState(false);
  const [selfiesPersonaId, setSelfiesPersonaId] = useState<string>('');
  const [selfiesGenerationId, setSelfiesGenerationId] = useState<string | null>(null);
  const [selfiesPersonaPickerOpen, setSelfiesPersonaPickerOpen] = useState(false);
  const [lightboxState, setLightboxState] = useState<LightboxState | null>(null);
  const [assetReportTarget, setAssetReportTarget] = useState<AssetReportTarget | null>(null);
  const [videoGenerationId, setVideoGenerationId] = useState<string | null>(null);
  const convImageResolution: ImageResolution = '1K';
  const [activeBaseAssetId, setActiveBaseAssetId] = useState<string | null>(null);
  const [activeBaseUrl, setActiveBaseUrl] = useState<string | null>(null);
  const [activeBaseFromTimeline, setActiveBaseFromTimeline] = useState(false);
  const [personaManageId, setPersonaManageId] = useState<string | null>(null);
  const [isMobileContactsView, setIsMobileContactsView] = useState(true);
  const [conversationComposerMode, setConversationComposerMode] = useState<ConversationComposerMode>(initialMode);
  const [studioToast, setStudioToast] = useState<StudioToast | null>(null);
  const { regeneratingAssetIds, handleRegenFrame } = useRegenFrame({
    photoshoots,
    setPhotoshoots,
    setStudioToast,
  });
  const canUploadCustomPersona = isAdmin || planAllowsCustomPersonaUpload(subscriptionPlan);
  const canUsePaidModes = isAdmin || planAllowsVideoMode(subscriptionPlan);
  const showGenerationError = useCallback(
    (error: unknown, fallback: string) => {
      const message = errorMessage(error, fallback);
      if (isAccountBlockMessage(message)) {
        setStudioToast(accountBlockedToast(message));
        return;
      }
      if (isPolicyBlockMessage(message)) {
        setStudioToast(policyBlockedToast());
        return;
      }
      if (error instanceof ApiError && error.status === 402) {
        setStudioToast({ id: Date.now(), title: 'Upgrade required', message, intent: 'error' });
        handleOpenUpgradePaywall();
        return;
      }
      if (error instanceof ApiError && error.status === 429) {
        setStudioToast({
          id: Date.now(),
          title: 'Too many requests',
          message:
            typeof error.retryAfterSeconds === 'number' && error.retryAfterSeconds > 0
              ? `Try again in ${error.retryAfterSeconds}s.`
              : 'Try again shortly.',
          intent: 'error',
        });
        return;
      }
      setStudioToast({ id: Date.now(), title: 'Generation failed', message, intent: 'error' });
    },
    [handleOpenUpgradePaywall],
  );
  useEffect(() => {
    if (!studioToast) return;
    const timeout = window.setTimeout(() => setStudioToast(null), studioToast.durationMs ?? 5200);
    return () => window.clearTimeout(timeout);
  }, [studioToast]);
  const photoshootGenerationIdRef = useRef(photoshootGenerationId);
  photoshootGenerationIdRef.current = photoshootGenerationId;
  const selfiesGenerationIdRef = useRef(selfiesGenerationId);
  selfiesGenerationIdRef.current = selfiesGenerationId;
  const photoshootPersonaSelectionValue = photoshootPersonaId ? `asset:${photoshootPersonaId}` : '';
  const conversationRailPersonas = useMemo(
    () =>
      collectConversationRailPersonas({
        personas,
        conversationPersonaId,
        conversationSubjectLatestAt,
        generationRailIds,
        generationRailLatestUsage,
      }),
    [personas, conversationPersonaId, conversationSubjectLatestAt, generationRailIds, generationRailLatestUsage],
  );
  const generatingConversationSubjects = useMemo(
    () => collectGeneratingConversationSubjects({ personas, photoshoots, videos }),
    [personas, photoshoots, videos],
  );
  useEffect(() => {
    const { personaIds } = generationRailIds;
    const personaTiedToComposer =
      conversationPersonaId != null &&
      (conversationPersonaId === photoshootPersonaId || conversationPersonaId === selfiesPersonaId);
    const personaInLibrary =
      conversationPersonaId != null &&
      personas.some((asset) => asset.kind === 'avatar' && asset.id === conversationPersonaId);
    const personasOk =
      conversationPersonaId != null &&
      (personaIds.has(conversationPersonaId) || personaTiedToComposer || personaInLibrary);
    if (personasOk) {
      return;
    }
    const pickPersona =
      conversationRailPersonas.find((asset) => !isPendingAsset(asset)) ?? conversationRailPersonas[0];
    if (pickPersona) {
      setConversationPersonaId(pickPersona.id);
      return;
    }
    if (conversationPersonaId != null) {
      setConversationPersonaId(null);
    }
  }, [
    personas,
    generationRailIds,
    conversationRailPersonas,
    conversationPersonaId,
    photoshootPersonaId,
    selfiesPersonaId,
  ]);
  useEffect(() => {
    if (!conversationPersonaId) return;
    setPhotoshootPersonaId(conversationPersonaId);
    setSelfiesPersonaId(conversationPersonaId);
  }, [conversationPersonaId]);
  const selectablePhotos = useMemo(() => {
    if (!canUploadCustomPersona) return [] as StudioAsset[];
    return uploadedPhotoAssets.filter((asset) => !isPendingAsset(asset));
  }, [canUploadCustomPersona, uploadedPhotoAssets]);
  useAutoSelectPersona({
    selectedPersonaId: photoshootPersonaId,
    personas: selectablePersonas,
    onSelectPersona: setPhotoshootPersonaId,
  });
  const selfiesPersonaSelectionValue = selfiesPersonaId ? `asset:${selfiesPersonaId}` : '';
  useAutoSelectPersona({
    selectedPersonaId: selfiesPersonaId,
    personas: selectablePersonas,
    onSelectPersona: setSelfiesPersonaId,
  });
  const selfiesItems = useMemo(
    () => photoshoots.filter((s) => (s.metadata as Record<string, unknown>)?.generationMode === 'wall_text'),
    [photoshoots],
  );
  useEffect(() => {
    if (!selfiesGenerationId) return;
    const match = selfiesItems.find((s) => s.sourceGenerationId === selfiesGenerationId && s.frames.length > 0);
    if (match) {
      setSelfiesGenerationId(null);
    }
  }, [selfiesItems, selfiesGenerationId]);
  const pendingPhotoshootGenerationIdsKey = useMemo(() => {
    const generationIds = new Set<string>();
    for (const shoot of photoshoots) {
      const status = getPhotoshootGenerationStatus(shoot);
      const sourceGenerationId = typeof shoot.sourceGenerationId === 'string' ? shoot.sourceGenerationId : '';
      const shouldTrackGeneration = shoot.frames.length === 0 && status !== 'failed' && sourceGenerationId;
      if (shouldTrackGeneration) {
        generationIds.add(sourceGenerationId);
      }
    }
    if (photoshootGenerationId) {
      generationIds.add(photoshootGenerationId);
    }
    if (selfiesGenerationId) {
      generationIds.add(selfiesGenerationId);
    }
    return Array.from(generationIds).sort().join('|');
  }, [photoshoots, photoshootGenerationId, selfiesGenerationId]);
  const subjectTimeline = useSubjectTimeline({
    conversationPersonaId,
    onPhotoshootPage: useCallback(
      (rows: Photoshoot[]) => setPhotoshoots((prev) => mergePhotoshootLists(prev, rows)),
      [setPhotoshoots],
    ),
    onVideoPage: useCallback(
      (rows: StudioAsset[]) => setVideos((prev) => mergeVideoBackfill(prev, rows)),
      [setVideos],
    ),
    onLoadFailed: useCallback(() => setAssetsLoadError(true), [setAssetsLoadError]),
  });
  const conversationTimelineHasMore = subjectTimeline.hasMore;
  const conversationTimelineLoading = subjectTimeline.loading;
  const handleLoadOlderTimeline = subjectTimeline.loadOlder;
  const handleDeleteConversation = useCallback(async () => {
    const personaId = conversationPersonaId;
    await deleteConversationAssets();
    if (personaId) {
      subjectTimeline.forget(personaId);
    }
  }, [conversationPersonaId, deleteConversationAssets, subjectTimeline]);
  const handleRetryAssets = useCallback(() => {
    setAssetsLoadError(false);
    subjectTimeline.reload();
    void refreshAssets();
  }, [refreshAssets, setAssetsLoadError, subjectTimeline]);
  useGenerationPolling({
    pendingGenerationIdsKey: pendingPhotoshootGenerationIdsKey,
    trackedPhotoshootGenerationIdRef: photoshootGenerationIdRef,
    trackedSelfiesGenerationIdRef: selfiesGenerationIdRef,
    onPhotoshoots: setPhotoshoots,
    onPhotoshootGenerationSettled: useCallback(() => setPhotoshootGenerationId(null), []),
    onSelfiesGenerationSettled: useCallback(() => setSelfiesGenerationId(null), []),
    onCredits: setCredits,
    onRefreshAssets: refreshAssets,
  });
  const lightboxDeletingPhoto = useMemo(() => {
    if (!lightboxState?.deleteTarget) {
      return false;
    }
    return deletingGenerationPhotoKeys.has(`${lightboxState.deleteTarget.timelineItemId}:${lightboxState.index}`);
  }, [deletingGenerationPhotoKeys, lightboxState]);
  const handleLightboxDeletePhoto = useCallback(async () => {
    if (!lightboxState?.deleteTarget) {
      return;
    }
    const { timelineItemId, itemType, recordId } = lightboxState.deleteTarget;
    const index = lightboxState.index;
    const assetId = lightboxState.assetIds?.[index];
    if (!assetId) {
      return;
    }
    await handleDeleteGenerationPhoto(
      {
        id: timelineItemId,
        type: itemType,
        status: 'success',
        title: '',
        createdAt: '',
        urls: lightboxState.urls,
        assetIds: lightboxState.assetIds,
        skeletonCount: lightboxState.urls.length,
        recordId: recordId ?? null,
      },
      index,
    );
    setLightboxState(null);
  }, [handleDeleteGenerationPhoto, lightboxState]);
  const [composerSettings, setComposerSettings] = useState<ComposerSettingsByMode>(() =>
    initialSettings(available),
  );
  const updateComposerSettings = useCallback(
    (mode: ConversationComposerMode, patch: Partial<ComposerSettings>) => {
      setComposerSettings((prev) => applySettingsPatch(prev, mode, patch));
    },
    [],
  );
  const submitGeneration = useCallback(
    async (mode: ConversationComposerMode) => {
      const spec = COMPOSER_MODE_SPEC[mode];
      const personaAssetId =
        spec.subject === 'photoshoot'
          ? photoshootPersonaId
          : spec.subject === 'selfies'
            ? selfiesPersonaId
            : (conversationPersonaId ?? '');
      const context: ComposerRequestContext = {
        personaAssetId,
        baseRefAssetId: activeBaseAssetId,
        imageResolution: convImageResolution,
        settings: composerSettings[mode],
      };
      const blocked = spec.validate(context);
      if (blocked !== null) {
        setStudioToast({
          id: Date.now(),
          title: 'Can’t generate yet',
          message: blocked,
          intent: 'error',
        });
        return;
      }
      try {
        const run = await apiClient.request({
          method: 'POST',
          path: paths.runs(),
          body: spec.buildRunBody(context),
          response: startRunResponse,
          idempotencyKey: newIdempotencyKey(),
        });
        const generationId = run.runId;
        const status = runStatusToGenerationStatus(run.status);
        const now = new Date().toISOString();
        if (spec.tracking === 'photoshoot') {
          setPhotoshootGenerationId(generationId);
        } else if (spec.tracking === 'selfies') {
          setSelfiesGenerationId(generationId);
        } else if (spec.tracking === 'video') {
          setVideoGenerationId(generationId);
        }
        const pending = spec.buildPending(context);
        if (pending.kind === 'video') {
          const placeholderVideo: StudioAsset = {
            id: `${pending.idPrefix}${generationId}`,
            kind: 'video',
            name: videoStudioModelOption(context.settings.videoModel).label,
            contentType: 'video/mp4',
            sizeBytes: 0,
            retention: 'permanent',
            expiresAt: null,
            sourceGenerationId: generationId,
            metadata: {
              generationStatus: 'pending',
              avatarAssetId: personaAssetId || null,
              startingFrameAssetId: context.settings.videoStartingFrameAssetId ?? null,
              generationMode: 'video',
              videoEngine: context.settings.videoModel,
              videoMode: context.settings.videoMode,
              durationSeconds: context.settings.videoDuration,
            },
            createdAt: now,
            updatedAt: now,
            url: '',
          };
          setVideos((prev) => [placeholderVideo, ...prev]);
        } else {
          const fallbackPending: Photoshoot = {
            id: `${pending.idPrefix}${generationId}`,
            title: pending.title,
            personaAssetId: personaAssetId || null,
            productAssetId: null,
            frameCount: pending.frameCount,
            frameAssetIds: [],
            frames: [],
            customCaptions: [],
            sourceGenerationId: generationId,
            metadata: {
              generationMode: spec.backendMode,
              ...pending.extraMetadata,
              generationStatus: status,
              assetRetention: pending.retention,
              avatarAssetId: personaAssetId || null,
            },
            createdAt: now,
            updatedAt: now,
            generationStatus: status,
          };
          setPhotoshoots((prev) => mergePhotoshootLists([fallbackPending], prev));
        }
        try {
          const me = await apiClient.request({
            method: 'GET',
            path: paths.me(),
            response: meResponse,
          });
          if (Number.isFinite(me.creditsBalance)) {
            setCredits(Math.max(0, me.creditsBalance));
          }
        } catch {}
      } catch (error) {
        showGenerationError(error, spec.failureMessage);
      }
    },
    [
      activeBaseAssetId,
      composerSettings,
      conversationPersonaId,
      convImageResolution,
      photoshootPersonaId,
      setPhotoshoots,
      setVideos,
      selfiesPersonaId,
      setCredits,
      showGenerationError,
    ],
  );
  useVideoPolling({
    videos,
    setVideos,
    videoGenerationId,
    setVideoGenerationId,
    setCredits,
    refreshAssets,
  });
  const conversationTimelineGroups = useMemo(
    () =>
      buildConversationTimelineGroups({
        personas,
        photoshoots,
        videos,
        conversationPersonaId,
      }),
    [personas, conversationPersonaId, photoshoots, videos],
  );
  const isConversationGenerating = useMemo(() => {
    if (conversationPersonaId) {
      return generatingConversationSubjects.personaIds.has(conversationPersonaId);
    }
    return false;
  }, [conversationPersonaId, generatingConversationSubjects]);
  const conversationGenerationCreditCost = useMemo(() => {
    if (conversationComposerMode === 'video') {
      const { videoModel, videoMode, videoDuration } = composerSettings.video;
      return getVideoPlatformCreditCost(videoModel, videoMode, videoDuration);
    }
    const settings = composerSettings[conversationComposerMode];
    return getPersonaPhotoshootPlatformCreditCost({
      resolution: convImageResolution,
      frameCount: settings.frameCount,
      generationMode: backendModeFor(conversationComposerMode) ?? 'photoshoot',
      model: settings.renderModel,
    });
  }, [composerSettings, conversationComposerMode, convImageResolution]);
  useEffect(() => {
    setActiveBaseAssetId(null);
    setActiveBaseUrl(null);
    setActiveBaseFromTimeline(false);
  }, [conversationPersonaId]);
  const {
    personaList,
    personaBases,
    personaAngles,
    personaBusyId,
    personaUploading,
    personaUploadTarget,
    personaError,
    uploadPersonaExtra,
    deletePersonaExtra,
    setPersonaThumbnail,
    handlePickPersonaBase,
  } = usePersonaExtras({
    personas,
    conversationPersonaId,
    activeBaseAssetId,
    personaManageId,
    onPersonaBasePicked: useCallback(
      ({ personaId, assetId, url }: { personaId: string; assetId: string | null; url: string | null }) => {
        setPhotoshootPersonaId(personaId);
        setSelfiesPersonaId(personaId);
        setConversationPersonaId(personaId);
        setActiveBaseAssetId(assetId);
        setActiveBaseUrl(url);
        setActiveBaseFromTimeline(false);
      },
      [],
    ),
    onActiveBaseDropped: useCallback(() => {
      setActiveBaseAssetId(null);
      setActiveBaseUrl(null);
      setActiveBaseFromTimeline(false);
    }, []),
    onPersonaChanged: refreshAssets,
    onUpgradeRequired: handleOpenUpgradePaywall,
  });
  const handleUseAsBase = useCallback(({ url, assetId }: { url: string; assetId: string | null }) => {
    if (!assetId) {
      setStudioToast({
        id: Date.now(),
        title: 'Can\u2019t use as base',
        message: 'This photo has no asset id yet - pick another one from the thread.',
        intent: 'error',
      });
      return;
    }
    setActiveBaseAssetId(assetId);
    setActiveBaseUrl(url);
    setActiveBaseFromTimeline(true);
  }, []);
  const handleClearBaseRef = useCallback(() => {
    setActiveBaseAssetId(null);
    setActiveBaseUrl(null);
    setActiveBaseFromTimeline(false);
  }, []);
  const activeBaseName = useMemo(() => {
    if (activeBaseFromTimeline) return null;
    return personaBases.find((base) => base.id === activeBaseAssetId)?.name ?? null;
  }, [activeBaseAssetId, activeBaseFromTimeline, personaBases]);
  const castHint = useMemo(() => {
    if (activeBaseFromTimeline) return 'From timeline';
    const parts: string[] = [];
    if (activeBaseName) parts.push(activeBaseName);
    if (personaAngles.length > 0) {
      parts.push(`${personaAngles.length} angle${personaAngles.length === 1 ? '' : 's'}`);
    }
    return parts.length > 0 ? parts.join(' \u00b7 ') : null;
  }, [activeBaseFromTimeline, activeBaseName, personaAngles.length]);
  const {
    handleMakeVideoFromAsset,
    handleClearVideoStartingFrame,
    handleVaryFromAsset,
    handleClearVariationsSourceFrame,
    handleEditFromAsset,
    handleClearEditSourceFrame,
  } = useFrameActions({
    updateComposerSettings,
    setConversationComposerMode,
    canUseUltraReal: canUsePaidModes,
    onUpgradeRequired: handleOpenUpgradePaywall,
    setStudioToast,
  });
  const submittingGenerationRef = useRef(false);
  const [isSubmittingGeneration, setIsSubmittingGeneration] = useState(false);
  const [firstGenNoticeOpen, setFirstGenNoticeOpen] = useState(false);
  const handleConversationGenerate = useCallback(async () => {
    if (submittingGenerationRef.current) {
      return;
    }
    submittingGenerationRef.current = true;
    setIsSubmittingGeneration(true);
    try {
      if (!(await ensureConsent())) {
        return;
      }
      if (!ensureCreditsForGeneration(conversationGenerationCreditCost)) {
        return;
      }
      if (hasActiveSubscription && !hasSeenFirstGenerationNotice()) {
        markFirstGenerationNoticeSeen();
        setFirstGenNoticeOpen(true);
      }
      await submitGeneration(conversationComposerMode);
    } finally {
      submittingGenerationRef.current = false;
      setIsSubmittingGeneration(false);
    }
  }, [
    conversationComposerMode,
    conversationGenerationCreditCost,
    ensureConsent,
    ensureCreditsForGeneration,
    hasActiveSubscription,
    submitGeneration,
  ]);
  const selectedConversationPersonaThumb = useMemo(() => {
    if (!conversationPersonaId) return null;
    const persona = personas.find((item) => item.id === conversationPersonaId);
    if (!persona) return null;
    return {
      url: persona.url,
      name: getCastMemberDisplayName(persona, 'Your photo'),
    };
  }, [personas, conversationPersonaId]);
  if (activeTab === 'conversation') {
    return (
      <div className="relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden">
        <StudioConversationTab
          settings={composerSettings}
          onSettingsChange={updateComposerSettings}
          cast={{
            hint: castHint,
            onClearBaseRef: handleClearBaseRef,
            activeBaseUrl,
            personas: personaList,
            activeBaseAssetId,
            onPickPersonaBase: handlePickPersonaBase,
            onUploadPersonaBase: (personaId: string) => {
              setPersonaManageId(personaId);
              void uploadPersonaExtra('persona_ref', undefined, personaId);
            },
            onUploadPersonaAngle: (personaId: string, slot: PersonaAngleSlot) => {
              setPersonaManageId(personaId);
              void uploadPersonaExtra('persona_angle', slot, personaId);
            },
            onDeletePersonaExtra: (id: string) => void deletePersonaExtra(id),
            onSetPersonaThumbnail: setPersonaThumbnail,
            manageId: personaManageId,
            onOpenManage: setPersonaManageId,
            onCloseManage: () => setPersonaManageId(null),
            busyId: personaBusyId,
            uploading: personaUploading,
            uploadTarget: personaUploadTarget,
            error: personaError,
          }}
          personas={selectablePersonas}
          conversationRailPersonas={conversationRailPersonas}
          generatingPersonaIds={generatingConversationSubjects.personaIds}
          selectedPersonaId={conversationPersonaId}
          onSelectPersona={(id) => {
            setPhotoshootPersonaId(id);
            setSelfiesPersonaId(id);
            setConversationPersonaId(id);
          }}
          timelineGroups={conversationTimelineGroups}
          composerMode={conversationComposerMode}
          onComposerModeChange={(nextMode) => {
            if (nextMode === 'video' && !canUsePaidModes) {
              openCreditPaywall({ requiredCredits: 0, currentCredits: credits });
              return;
            }
            if (nextMode === 'variations' && !canUsePaidModes) {
              handleOpenUpgradePaywall();
              return;
            }
            if (nextMode === 'photoshoot') {
              updateComposerSettings('photoshoot', { prompt: '' });
            }
            setConversationComposerMode(nextMode);
          }}
          onGenerate={() => void handleConversationGenerate()}
          generating={isConversationGenerating || isSubmittingGeneration}
          submitting={isSubmittingGeneration}
          generationCreditCost={conversationGenerationCreditCost}
          loadingAssets={loadingAssets}
          assetsLoadError={assetsLoadError}
          onRetryAssets={handleRetryAssets}
          hasMoreTimeline={conversationTimelineHasMore}
          loadingMoreTimeline={conversationTimelineLoading}
          onLoadMoreTimeline={handleLoadOlderTimeline}
          isMobileContactsView={isMobileContactsView}
          onMobileOpenConversation={() => setIsMobileContactsView(false)}
          onMobileBackToContacts={() => setIsMobileContactsView(true)}
          selectedPersonaThumb={selectedConversationPersonaThumb}
          selectablePersonas={selectablePersonas}
          selectablePhotos={selectablePhotos}
          onDeletePersona={handleDeletePersonaFromPicker}
          deletingPersonaId={deletingPersonaId}
          photoshootPersonaSelectionValue={photoshootPersonaSelectionValue}
          selfiesPersonaSelectionValue={selfiesPersonaSelectionValue}
          photoshootFrameOptions={STANDARD_FRAME_OPTIONS}
          selfiesFrameOptions={STANDARD_FRAME_OPTIONS}
          socialMagicFrameOptions={STANDARD_FRAME_OPTIONS}
          newRealFrameOptions={STANDARD_FRAME_OPTIONS}
          customFrameOptions={STANDARD_FRAME_OPTIONS}
          inspirationFrameOptions={INSPIRATION_FRAME_OPTIONS}
          onClearVideoStartingFrame={handleClearVideoStartingFrame}
          onMakeVideoFromAsset={handleMakeVideoFromAsset}
          onVaryFromAsset={handleVaryFromAsset}
          onUseAsBaseFromAsset={handleUseAsBase}
          onClearVariationsSourceFrame={handleClearVariationsSourceFrame}
          variationsFrameOptions={STANDARD_FRAME_OPTIONS}
          onEditFromAsset={handleEditFromAsset}
          onRegenFrame={
            isAdmin || (hasActiveSubscription && planTierAtLeast(subscriptionPlan, 'maison'))
              ? handleRegenFrame
              : undefined
          }
          regeneratingAssetIds={regeneratingAssetIds}
          onReportAsset={(target) => setAssetReportTarget(target)}
          onClearEditSourceFrame={handleClearEditSourceFrame}
          editFrameOptions={EDIT_FRAME_OPTIONS}
          personaPickerOpen={personaPickerOpen}
          selfiesPersonaPickerOpen={selfiesPersonaPickerOpen}
          onPersonaPickerOpenChange={setPersonaPickerOpen}
          onSelfiesPersonaPickerOpenChange={setSelfiesPersonaPickerOpen}
          onPhotoshootPersonaSelect={(value) => {
            if (value.startsWith('asset:')) {
              const id = value.slice('asset:'.length);
              setPhotoshootPersonaId(id);
              setConversationPersonaId(id);
            }
          }}
          onSelfiesPersonaSelect={(value) => {
            if (value.startsWith('asset:')) {
              const id = value.slice('asset:'.length);
              setSelfiesPersonaId(id);
              setConversationPersonaId(id);
            }
          }}
          onLightboxOpen={setLightboxState}
          canUploadCustomPersona={canUploadCustomPersona}
          customPersonaUploadError={customPersonaUploadError}
          uploadingCustomPersona={uploadingCustomPersona}
          onUploadCustomPersona={handleUploadCustomPersona}
          onOpenUpgrade={handleOpenUpgradePaywall}
          canUsePaidModes={canUsePaidModes}
          onPaidModeLockedClick={handleOpenUpgradePaywall}
          isAdmin={isAdmin}
          onDeleteConversation={handleDeleteConversation}
          deletingConversation={deletingConversation}
          onRenamePersona={(assetId, name) => handleRenamePersona(assetId, name)}
          renamingPersona={savingPersonaNameId !== null}
          onCancelGeneration={handleCancelGeneration}
          cancellingGenerationIds={cancellingGenerationIds}
          onDeleteGenerationPhoto={handleDeleteGenerationPhoto}
          deletingGenerationPhotoKeys={deletingGenerationPhotoKeys}
        />
        <StudioGenerationToast toast={studioToast} onDismiss={() => setStudioToast(null)} />
        <FirstGenerationNoticeDialog open={firstGenNoticeOpen} onClose={() => setFirstGenNoticeOpen(false)} />
        <ImageLightbox
          state={lightboxState}
          onClose={() => setLightboxState(null)}
          onNavigate={(i) => setLightboxState((prev) => (prev ? { ...prev, index: i } : null))}
          onMakeVideo={({ url, assetId }) => {
            handleMakeVideoFromAsset({ url, assetId });
          }}
          onVary={({ url, assetId }) => {
            handleVaryFromAsset({ url, assetId });
          }}
          onUseAsBase={({ url, assetId }) => {
            handleUseAsBase({ url, assetId });
          }}
          onEdit={({ url, assetId }) => {
            handleEditFromAsset({ url, assetId });
          }}
          onReportAsset={() => {
            if (!lightboxState) return;
            const target = lightboxState.reportTargets?.[lightboxState.index];
            if (!target) return;
            setAssetReportTarget(target);
            setLightboxState(null);
          }}
          onDeletePhoto={handleLightboxDeletePhoto}
          isDeletingPhoto={lightboxDeletingPhoto}
        />

        <AssetReportDialog target={assetReportTarget} onClose={() => setAssetReportTarget(null)} />
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Tabs value={activeTab} onValueChange={navigateTab} className="flex min-h-0 flex-1 flex-col">
          <div
            className={cn(
              'flex-1',
              activeTab === 'avatars' ? 'overflow-y-auto p-5 md:p-8' : 'flex min-h-0 flex-col overflow-hidden',
            )}
          >
            <TabsContent value="avatars" className="focus:outline-none">
              <StudioLibraryTab
                personas={personas}
                sortedPersonas={sortedPersonas}
                loadingAssets={loadingAssets}
                personaLibraryError={personaLibraryError}
                personaSort={personaSort}
                onPersonaSortChange={setPersonaSort}
                editingPersonaId={editingPersonaId}
                personaNameDraft={personaNameDraft}
                savingPersonaNameId={savingPersonaNameId}
                onPersonaNameDraftChange={setPersonaNameDraft}
                onRenamePersona={handleRenamePersona}
                onCancelRename={() => {
                  setEditingPersonaId(null);
                  setPersonaNameDraft('');
                }}
                onStartRename={(assetId, currentName) => {
                  setEditingPersonaId(assetId);
                  setPersonaNameDraft(currentName);
                }}
                onDeleteAsset={handleDeleteAsset}
                onMakePhotoshoot={(personaId) => {
                  setPhotoshootPersonaId(personaId);
                  navigateTab('conversation');
                }}
                onMakeVideo={(personaId) => {
                  setPhotoshootPersonaId(personaId);
                  navigateTab('conversation');
                }}
              />
            </TabsContent>

            <TabsContent value="provider-stats" className="min-h-0 flex-1 overflow-hidden focus:outline-none">
              <AdminProviderStatsTab />
            </TabsContent>
          </div>
        </Tabs>
      </div>

      <ImageLightbox
        state={lightboxState}
        onClose={() => setLightboxState(null)}
        onNavigate={(i) => setLightboxState((prev) => (prev ? { ...prev, index: i } : null))}
        onDeletePhoto={handleLightboxDeletePhoto}
        isDeletingPhoto={lightboxDeletingPhoto}
      />

      <AssetReportDialog target={assetReportTarget} onClose={() => setAssetReportTarget(null)} />
    </div>
  );
}
