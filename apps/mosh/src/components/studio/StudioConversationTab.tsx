'use client';
import type { ComposerSettings, ComposerSettingsByMode } from './composer-spec';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChatCircle, ListFilter, RotateCw, TriangleAlert, User } from '@/components/mosh/icons';
import { Alert, AlertActions, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Button } from '@/components/mosh/button';
import { cn } from '@/lib/utils';
import { useAppPreferences } from '@/hooks/use-app-preferences';
import type { StudioAsset } from './studio.types';
import type { PersonaCastEntry } from './PersonaPickerModal.types';
import type { PersonaAngleSlot } from './persona-references';
import { PersonaStudio } from './PersonaStudio';
import type { AssetReportTarget } from './AssetReportDialog';
import type { LightboxState } from './ImageLightbox';
import {
  getBrowserMediaUrl,
  getCastMemberDisplayName,
  isUserUploadedCastPersona,
  trimPersonaDisplayName,
} from './studio.utils';
import { AdminPromptViewerSheet, useAdminPromptViewer } from './AdminPromptViewer';
import { AdminGenerationDebugSheet, useAdminGenerationDebug } from './AdminGenerationDebug';
import { useAdminGenerationTraces } from './AdminGenerationTrace';
import { useConversationFeedScroll } from './use-conversation-feed-scroll';
import { ConversationSettingsSheet } from './ConversationSettingsSheet';
import { RiotCastDrawer } from '@/components/riot-studio/RiotCastDrawer';
import { RiotStudioComposer } from '@/components/riot-studio/RiotStudioComposer';
import { RiotThreadActions } from '@/components/riot-studio/RiotThreadActions';
import { RiotCastPanel, RiotNewFacePanel } from '@/components/riot-studio/RiotCastPanel';
import { EmptyState, ConversationLoadingState } from './studio-conversation-tab.primitives';
import { RenamePersonaDialog, DeleteConversationDialog } from './StudioConversationDialogs';
import type {
  ConversationComposerMode,
  TimelineItem,
  TimelineGroup,
  ConversationTimelineTypeFilter,
} from './studio-conversation-tab.types';
import { DEFAULT_TIMELINE_TYPE_FILTERS } from './studio-conversation-tab.constants';
import { ConversationTimelineFilterSheet } from './ConversationTimelineFilterSheet';
import { RiotConversationHeader as ConversationHeader } from '@/components/riot-studio/RiotConversationHeader';
import { WelcomeHero } from './WelcomeHero';
import { ChatThread } from './ChatThread';
import { buildUseInUgcHref } from '@/modes/ugc-reaction/ugc-reactions';
import { RiotPersonaRail as PersonaChipRail } from '@/components/riot-studio/RiotPersonaRail';
import { timelineItemMatchesFilters, isDefaultTimelineFilters } from './studio-conversation-tab.utils';
type Props = {
  settings: ComposerSettingsByMode;
  onSettingsChange: (mode: ConversationComposerMode, patch: Partial<ComposerSettings>) => void;
  personas: StudioAsset[];
  conversationRailPersonas: StudioAsset[];
  generatingPersonaIds: Set<string>;
  selectedPersonaId: string | null;
  onSelectPersona: (id: string) => void;
  timelineGroups: TimelineGroup[];
  composerMode: ConversationComposerMode;
  onComposerModeChange: (mode: ConversationComposerMode) => void;
  onGenerate: () => void;
  generating: boolean;
  submitting: boolean;
  generationCreditCost: number;
  loadingAssets: boolean;
  assetsLoadError: boolean;
  onRetryAssets: () => void;
  hasMoreTimeline: boolean;
  loadingMoreTimeline: boolean;
  onLoadMoreTimeline: () => void;
  isMobileContactsView: boolean;
  onMobileOpenConversation: () => void;
  onMobileBackToContacts: () => void;
  selectedPersonaThumb: {
    url: string | null;
    name: string;
  } | null;
  selectablePersonas: StudioAsset[];
  selectablePhotos: StudioAsset[];
  onDeletePersona: (id: string) => Promise<void>;
  deletingPersonaId: string | null;
  photoshootPersonaSelectionValue: string;
  selfiesPersonaSelectionValue: string;
  photoshootFrameOptions: number[];
  selfiesFrameOptions: number[];
  socialMagicFrameOptions: number[];
  newRealFrameOptions: number[];
  customFrameOptions: number[];
  inspirationFrameOptions: number[];
  onClearVideoStartingFrame: () => void;
  onMakeVideoFromAsset: (params: { url: string; assetId: string | null }) => void;
  onVaryFromAsset: (params: { url: string; assetId: string | null }) => void;
  onUseAsBaseFromAsset: (params: { url: string; assetId: string | null }) => void;
  cast: {
    hint: string | null;
    onClearBaseRef: () => void;
    activeBaseUrl: string | null;
    personas: PersonaCastEntry[];
    activeBaseAssetId: string | null;
    onPickPersonaBase: (personaId: string, assetId: string) => void;
    onUploadPersonaBase: (personaId: string) => void;
    onUploadPersonaAngle: (personaId: string, slot: PersonaAngleSlot) => void;
    onDeletePersonaExtra: (id: string) => void;
    onSetPersonaThumbnail: (personaId: string, assetId: string) => void;
    manageId: string | null;
    onOpenManage: (personaId: string) => void;
    onCloseManage: () => void;
    busyId: string | null;
    uploading: boolean;
    uploadTarget: 'base' | PersonaAngleSlot | null;
    error: string | null;
  };
  onClearVariationsSourceFrame: () => void;
  variationsFrameOptions: number[];
  onEditFromAsset: (params: { url: string; assetId: string | null }) => void;
  onRegenFrame?: (params: { assetId: string }) => void;
  regeneratingAssetIds?: Set<string>;
  onReportAsset?: (target: AssetReportTarget) => void;
  onClearEditSourceFrame: () => void;
  editFrameOptions: number[];
  personaPickerOpen: boolean;
  selfiesPersonaPickerOpen: boolean;
  onPersonaPickerOpenChange: (open: boolean) => void;
  onSelfiesPersonaPickerOpenChange: (open: boolean) => void;
  onPhotoshootPersonaSelect: (value: string) => void;
  onSelfiesPersonaSelect: (value: string) => void;
  onLightboxOpen: (state: LightboxState) => void;
  canUploadCustomPersona: boolean;
  customPersonaUploadError: string | null;
  uploadingCustomPersona: boolean;
  onUploadCustomPersona: (file: File, name: string) => Promise<void>;
  onOpenUpgrade: () => void;
  canUsePaidModes: boolean;
  onPaidModeLockedClick: () => void;
  isAdmin?: boolean;
  onDeleteConversation: () => Promise<void>;
  deletingConversation: boolean;
  onRenamePersona: (assetId: string, name: string) => Promise<void>;
  renamingPersona: boolean;
  onCancelGeneration?: (item: TimelineItem) => Promise<void>;
  cancellingGenerationIds?: Set<string>;
  onDeleteGenerationPhoto?: (item: TimelineItem, index: number) => Promise<void>;
  deletingGenerationPhotoKeys?: Set<string>;
};
export function StudioConversationTab(props: Props) {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const apply = () => setIsDesktop(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);
  const composerFooterRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const node = composerFooterRef.current;
    const root = document.documentElement;
    if (!node) {
      root.style.removeProperty('--app-bottom-bar-h');
      return;
    }
    const publish = () => {
      root.style.setProperty('--app-bottom-bar-h', `${Math.round(node.offsetHeight)}px`);
    };
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--app-bottom-bar-h');
    };
  }, [props.personas.length, isDesktop]);
  const [timelineFiltersOpen, setTimelineFiltersOpen] = useState(false);
  const [timelineFiltersState, setTimelineFiltersState] = useState<{
    subjectId: string | null;
    filters: Record<ConversationTimelineTypeFilter, boolean>;
  }>(() => ({
    subjectId: null,
    filters: { ...DEFAULT_TIMELINE_TYPE_FILTERS },
  }));
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [railPickerOpen, setRailPickerOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const { promptViewer, openPromptViewer, closePromptViewer } = useAdminPromptViewer();
  const { generationDebug, openGenerationDebug, setGenerationDebugTab, closeGenerationDebug } =
    useAdminGenerationDebug();
  const appPreferences = useAppPreferences();
  const router = useRouter();
  const hideFailedGenerations = appPreferences.hideFailedGenerations;
  const {
    onPersonaPickerOpenChange,
    onSelfiesPersonaPickerOpenChange,
    cast: { onCloseManage },
  } = props;
  const closePersonaStudio = useCallback(() => {
    onPersonaPickerOpenChange(false);
    onSelfiesPersonaPickerOpenChange(false);
    setRailPickerOpen(false);
    onCloseManage();
  }, [onPersonaPickerOpenChange, onSelfiesPersonaPickerOpenChange, onCloseManage]);
  const activePersona = useMemo(
    () => props.personas.find((persona) => persona.id === props.selectedPersonaId) ?? null,
    [props.personas, props.selectedPersonaId],
  );
  const filteredRailPersonas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return props.conversationRailPersonas;
    return props.conversationRailPersonas.filter((a) => (a.name ?? '').toLowerCase().includes(q));
  }, [props.conversationRailPersonas, searchQuery]);
  const activePersonaName = activePersona
    ? getCastMemberDisplayName(
        activePersona,
        isUserUploadedCastPersona(activePersona) ? 'Your photo' : 'Unnamed avatar',
      )
    : null;
  const activePersonaNameForUi = activePersonaName ? trimPersonaDisplayName(activePersonaName, 36) : null;
  const conversationSubjectId = activePersona?.id ?? null;
  const timelineTypeFilters =
    timelineFiltersState.subjectId === conversationSubjectId
      ? timelineFiltersState.filters
      : DEFAULT_TIMELINE_TYPE_FILTERS;
  const setTimelineTypeFilters = useCallback(
    (filters: Record<ConversationTimelineTypeFilter, boolean>) => {
      setTimelineFiltersState({
        subjectId: conversationSubjectId,
        filters,
      });
    },
    [conversationSubjectId],
  );
  const timelineFiltersActive = !isDefaultTimelineFilters(timelineTypeFilters);
  const resolvePersonaSelection = (selectionValue: string) => {
    if (selectionValue.startsWith('asset:')) {
      const id = selectionValue.slice('asset:'.length);
      const persona = props.selectablePersonas.find((a) => a.id === id);
      if (persona) {
        return {
          label: trimPersonaDisplayName(
            getCastMemberDisplayName(
              persona,
              isUserUploadedCastPersona(persona) ? 'Your photo' : 'Unnamed avatar',
            ),
            28,
          ),
          thumb: persona.url || null,
        };
      }
    }
    return { label: 'Choose avatar', thumb: null as string | null };
  };
  const photoshootSelection = resolvePersonaSelection(props.photoshootPersonaSelectionValue);
  const selfiesSelection = resolvePersonaSelection(props.selfiesPersonaSelectionValue);
  const settingsMode = props.composerMode;
  const { feedScrollRef, topSentinelRef, triggerLoadOlder } = useConversationFeedScroll({
    conversationSubjectId,
    generating: props.generating,
    timelineGroups: props.timelineGroups,
    hasMoreTimeline: props.hasMoreTimeline,
    loadingMoreTimeline: props.loadingMoreTimeline,
    onLoadMoreTimeline: props.onLoadMoreTimeline,
  });
  const hasSelectedPersona = Boolean(props.selectedPersonaId);
  const canGenerate =
    props.composerMode === 'video'
      ? Boolean(props.settings.video.videoStartingFrameUrl) &&
        props.settings.video.videoCustomPrompt.trim().length > 0
      : props.composerMode === 'custom'
        ? hasSelectedPersona && props.settings.custom.prompt.trim().length > 0
        : props.composerMode === 'edit'
          ? hasSelectedPersona &&
            Boolean(props.settings.edit.sourceFrameUrl) &&
            props.settings.custom.prompt.trim().length > 0
          : hasSelectedPersona;
  const showConversationChrome = props.personas.length > 0;
  const flatChatItems = useMemo(() => {
    const list: TimelineItem[] = [];
    for (const group of props.timelineGroups) {
      list.push(...group.items);
    }
    return list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [props.timelineGroups]);
  const filteredChatItems = useMemo(
    () =>
      flatChatItems.filter(
        (item) =>
          timelineItemMatchesFilters(item, timelineTypeFilters) &&
          !(hideFailedGenerations && item.status === 'failed'),
      ),
    [flatChatItems, timelineTypeFilters, hideFailedGenerations],
  );
  const adminTraces = useAdminGenerationTraces(filteredChatItems, Boolean(props.isAdmin));
  const personaStudioOpen =
    props.personaPickerOpen || props.selfiesPersonaPickerOpen || railPickerOpen || Boolean(props.cast.manageId);
  const castPanelPersona = (() => {
    const wanted = props.cast.manageId ?? props.selectedPersonaId ?? null;
    return props.cast.personas.find((persona) => persona.anchor.id === wanted) ?? props.cast.personas[0] ?? null;
  })();
  const castPanelIsShooting = castPanelPersona?.anchor.id === props.selectedPersonaId;
  const castPanelTimelineBaseUrl =
    castPanelIsShooting &&
    props.cast.activeBaseAssetId !== null &&
    castPanelPersona !== null &&
    !castPanelPersona.bases.some((base) => base.id === props.cast.activeBaseAssetId)
      ? props.cast.activeBaseUrl
      : null;
  const desktopCastPanel = personaStudioOpen ? (
    railPickerOpen || !castPanelPersona ? (
      <RiotNewFacePanel
        onBack={closePersonaStudio}
        canUploadCustomPersona={props.canUploadCustomPersona}
        onUploadCustomPersona={props.onUploadCustomPersona}
        onOpenUpgrade={props.onOpenUpgrade}
        uploading={props.uploadingCustomPersona}
        uploadError={props.customPersonaUploadError}
      />
    ) : (
      <RiotCastPanel
        key={castPanelPersona.anchor.id}
        persona={castPanelPersona}
        isShooting={castPanelIsShooting}
        activeBaseAssetId={props.cast.activeBaseAssetId}
        timelineBaseUrl={castPanelTimelineBaseUrl}
        onClearBaseRef={props.cast.onClearBaseRef}
        onBack={closePersonaStudio}
        onPickBase={props.cast.onPickPersonaBase}
        onRename={(personaId, name) => {
          void props.onRenamePersona(personaId, name);
        }}
        onSetThumbnail={props.cast.onSetPersonaThumbnail}
        onUploadBase={props.cast.onUploadPersonaBase}
        onUploadAngle={props.cast.onUploadPersonaAngle}
        onDeleteExtra={props.cast.onDeletePersonaExtra}
        onDeletePersona={(personaId) => {
          closePersonaStudio();
          if (personaId !== props.selectedPersonaId) props.onSelectPersona(personaId);
          setDeleteConfirmOpen(true);
        }}
        busyId={props.cast.busyId}
        uploading={props.cast.uploading}
        uploadTarget={props.cast.uploadTarget}
        error={props.cast.error}
      />
    )
  ) : null;
  const settingsContent = (
    <ConversationSettingsSheet
      mode={settingsMode}
      settings={props.settings}
      onSettingsChange={props.onSettingsChange}
      photoshootSelection={photoshootSelection}
      selfiesSelection={selfiesSelection}
      selectedPersonaThumb={props.selectedPersonaThumb}
      cast={props.cast}
      photoshootFrameOptions={props.photoshootFrameOptions}
      selfiesFrameOptions={props.selfiesFrameOptions}
      socialMagicFrameOptions={props.socialMagicFrameOptions}
      newRealFrameOptions={props.newRealFrameOptions}
      customFrameOptions={props.customFrameOptions}
      inspirationFrameOptions={props.inspirationFrameOptions}
      variationsFrameOptions={props.variationsFrameOptions}
      editFrameOptions={props.editFrameOptions}
      onPersonaPickerOpenChange={props.onPersonaPickerOpenChange}
      onSelfiesPersonaPickerOpenChange={props.onSelfiesPersonaPickerOpenChange}
      onClearVariationsSourceFrame={props.onClearVariationsSourceFrame}
      onClearEditSourceFrame={props.onClearEditSourceFrame}
      onClearVideoStartingFrame={props.onClearVideoStartingFrame}
    />
  );
  return (
    <div className="relative flex h-full min-h-0 w-full flex-1 overflow-hidden">
      <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-20 shrink-0 bg-mosh-bg">
          <PersonaChipRail
            desktop={isDesktop}
            trailing={
              isDesktop && showConversationChrome ? (
                <RiotThreadActions
                  showFilter={Boolean(conversationSubjectId)}
                  filterActive={timelineFiltersActive}
                  onOpenFilter={() => setTimelineFiltersOpen(true)}
                  canRename={Boolean(activePersona) && !props.renamingPersona}
                  canDelete={Boolean(conversationSubjectId) && !props.deletingConversation}
                  onRequestRename={() => setRenameDialogOpen(true)}
                  onRequestDelete={() => setDeleteConfirmOpen(true)}
                />
              ) : undefined
            }
            personas={filteredRailPersonas}
            generatingPersonaIds={props.generatingPersonaIds}
            searchOpen={searchOpen}
            searchQuery={searchQuery}
            onSearchToggle={() => {
              setSearchOpen((v) => !v);
              if (searchOpen) setSearchQuery('');
            }}
            onSearchChange={setSearchQuery}
            selectedPersonaId={props.selectedPersonaId}
            onSelect={(id) => {
              props.onSelectPersona(id);
              props.onMobileOpenConversation();
            }}
            onManage={props.cast.onOpenManage}
            onAdd={() => setRailPickerOpen(true)}
          />
          {showConversationChrome && !isDesktop && (
            <ConversationHeader
              personaThumb={activePersona?.url ?? null}
              personaName={activePersonaNameForUi}
              personaNameFull={activePersonaName}
              showFilter={Boolean(conversationSubjectId)}
              filterActive={timelineFiltersActive}
              onOpenFilter={() => setTimelineFiltersOpen(true)}
              canRename={Boolean(activePersona) && !props.renamingPersona}
              canDelete={Boolean(conversationSubjectId) && !props.deletingConversation}
              onRequestRename={() => setRenameDialogOpen(true)}
              onRequestDelete={() => setDeleteConfirmOpen(true)}
            />
          )}
        </header>

        {showConversationChrome && props.assetsLoadError && (
          <Alert variant="warn" className="z-10 mx-3 mt-2 shrink-0 sm:mx-4">
            <AlertIcon />
            <AlertDescription className="min-w-0 flex-1">
              Some of your creations didn&apos;t load.
            </AlertDescription>
            <AlertActions>
              <Button variant="link" size="sm" onClick={props.onRetryAssets}>
                Retry
              </Button>
            </AlertActions>
          </Alert>
        )}

        <div
          ref={feedScrollRef}
          className={cn(
            '@container relative h-0 min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-3 sm:px-4',
            showConversationChrome ? 'pt-2 pb-3 md:pt-4 md:pb-4' : 'py-10 md:py-16',
          )}
        >
          {conversationSubjectId && filteredChatItems.length > 0 && props.hasMoreTimeline ? (
            <div ref={topSentinelRef} aria-hidden className="pointer-events-none h-px w-full" />
          ) : null}
          {!showConversationChrome ? (
            props.loadingAssets ? (
              <ConversationLoadingState />
            ) : props.assetsLoadError ? (
              <EmptyState
                icon={<TriangleAlert className="h-5 w-5" />}
                title="Couldn't load your studio."
                copy="Check your connection and try again."
                action={
                  <Button size="sm" onClick={props.onRetryAssets}>
                    <RotateCw />
                    Retry
                  </Button>
                }
              />
            ) : (
              <WelcomeHero
                canUploadCustomPersona={props.canUploadCustomPersona}
                onOpenCastPicker={() => setRailPickerOpen(true)}
                onOpenUpgrade={props.onOpenUpgrade}
              />
            )
          ) : !conversationSubjectId ? (
            <EmptyState
              icon={<User className="h-5 w-5" />}
              title="No one selected"
              copy="Pick an avatar in the rail above."
            />
          ) : flatChatItems.length === 0 ? (
            <EmptyState
              icon={<ChatCircle className="h-5 w-5" />}
              title="Empty room"
              copy="Send a message to start."
            />
          ) : filteredChatItems.length === 0 ? (
            <EmptyState
              icon={<ListFilter className="h-5 w-5" />}
              title="No matches"
              copy="Turn on more types, or reset the filters."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setTimelineTypeFilters({ ...DEFAULT_TIMELINE_TYPE_FILTERS });
                    setTimelineFiltersOpen(true);
                  }}
                >
                  Open filters
                </Button>
              }
            />
          ) : (
            <ChatThread
              items={filteredChatItems}
              adminTraces={props.isAdmin ? adminTraces : undefined}
              personaName={trimPersonaDisplayName(activePersonaName ?? 'avatar', 28)}
              personaNameFull={activePersonaName ?? 'avatar'}
              personaThumb={activePersona?.url ?? null}
              hasMore={props.hasMoreTimeline}
              loadingMore={props.loadingMoreTimeline}
              onLoadMore={triggerLoadOlder}
              hideFailed={hideFailedGenerations}
              onLightbox={(item, index) =>
                props.onLightboxOpen({
                  urls: item.urls.map(getBrowserMediaUrl),
                  posterUrls: item.posterUrls?.map((poster) => (poster ? getBrowserMediaUrl(poster) : null)),
                  index,
                  kinds: item.urls.map(() => (item.type === 'video' ? 'video' : 'image')),
                  assetIds: item.urls.map((_, idx) => item.assetIds?.[idx] ?? null),
                  deleteTarget:
                    item.status === 'success' && props.onDeleteGenerationPhoto && item.assetIds?.some(Boolean)
                      ? {
                          timelineItemId: item.id,
                          itemType: item.type,
                          recordId: item.recordId ?? null,
                        }
                      : undefined,
                  reportTargets: item.urls.map((url, idx) => {
                    if (!url) return null;
                    return {
                      generationId: item.sourceGenerationId ?? null,
                      assetId: item.assetIds?.[idx] ?? null,
                      url,
                      index: idx,
                      assetType: item.type === 'video' ? 'video' : 'image',
                      mode: item.type,
                    };
                  }),
                })
              }
              onMakeVideo={(item, index) => {
                const url = item.urls[index];
                if (!url) return;
                const assetId = item.assetIds?.[index] ?? null;
                props.onMakeVideoFromAsset({
                  url: getBrowserMediaUrl(url),
                  assetId,
                });
              }}
              onVary={(item, index) => {
                const url = item.urls[index];
                if (!url) return;
                const assetId = item.assetIds?.[index] ?? null;
                if (!assetId) return;
                props.onVaryFromAsset({
                  url: getBrowserMediaUrl(url),
                  assetId,
                });
              }}
              onUseAsBase={(item, index) => {
                const url = item.urls[index];
                if (!url) return;
                const assetId = item.assetIds?.[index] ?? null;
                if (!assetId) return;
                props.onUseAsBaseFromAsset({
                  url: getBrowserMediaUrl(url),
                  assetId,
                });
              }}
              onUseInUgc={
                activePersona?.kind === 'avatar'
                  ? (item, index) => {
                      const assetId = item.assetIds?.[index] ?? null;
                      if (!assetId) return;
                      router.push(buildUseInUgcHref(activePersona.id, assetId));
                    }
                  : undefined
              }
              onEdit={(item, index) => {
                const url = item.urls[index];
                if (!url) return;
                const assetId = item.assetIds?.[index] ?? null;
                if (!assetId) return;
                props.onEditFromAsset({
                  url: getBrowserMediaUrl(url),
                  assetId,
                });
              }}
              onRegen={
                props.onRegenFrame
                  ? (item, index) => {
                      const assetId = item.assetIds?.[index] ?? null;
                      if (!assetId) return;
                      props.onRegenFrame?.({ assetId });
                    }
                  : undefined
              }
              onReport={
                props.onReportAsset
                  ? (item, index) => {
                      const url = item.urls[index];
                      if (!url) return;
                      props.onReportAsset?.({
                        generationId: item.sourceGenerationId ?? null,
                        assetId: item.assetIds?.[index] ?? null,
                        url,
                        index,
                        assetType: item.type === 'video' ? 'video' : 'image',
                        mode: item.type,
                      });
                    }
                  : undefined
              }
              onShowPrompt={
                props.isAdmin
                  ? (item, index) => {
                      const assetId = item.assetIds?.[index] ?? null;
                      if (!assetId) return;
                      void openPromptViewer(assetId);
                    }
                  : undefined
              }
              onShowGenerationDebug={
                props.isAdmin
                  ? (item, tab) => {
                      if (!item.sourceGenerationId) return;
                      void openGenerationDebug(item.sourceGenerationId, tab);
                    }
                  : undefined
              }
              regeneratingAssetIds={props.regeneratingAssetIds}
              onCancelGeneration={props.onCancelGeneration}
              cancellingGenerationIds={props.cancellingGenerationIds}
              onDeleteGenerationPhoto={props.onDeleteGenerationPhoto}
              deletingGenerationPhotoKeys={props.deletingGenerationPhotoKeys}
            />
          )}
        </div>

        {showConversationChrome && (
          <RiotStudioComposer
            ref={composerFooterRef}
            showModePicker
            mode={props.composerMode}
            onModeChange={props.onComposerModeChange}
            onGenerate={props.onGenerate}
            generating={props.generating}
            submitting={props.submitting}
            canGenerate={canGenerate}
            creditCost={props.generationCreditCost}
            customPrompt={props.settings.custom.prompt}
            onCustomPromptChange={(value) => props.onSettingsChange('custom', { prompt: value })}
            videoCustomPrompt={props.settings.video.videoCustomPrompt}
            onVideoCustomPromptChange={(value) => props.onSettingsChange('video', { videoCustomPrompt: value })}
            canUsePaidModes={props.canUsePaidModes}
            onPaidModeLockedClick={props.onPaidModeLockedClick}
            isAdmin={props.isAdmin}
          >
            {settingsContent}
          </RiotStudioComposer>
        )}
      </div>

      <RiotCastDrawer open={isDesktop && personaStudioOpen} onClose={closePersonaStudio}>
        {desktopCastPanel}
      </RiotCastDrawer>

      <AdminPromptViewerSheet viewer={promptViewer} onClose={closePromptViewer} />
      <AdminGenerationDebugSheet
        debug={generationDebug}
        onTabChange={setGenerationDebugTab}
        onClose={closeGenerationDebug}
      />

      <ConversationTimelineFilterSheet
        open={timelineFiltersOpen}
        onClose={() => setTimelineFiltersOpen(false)}
        filters={timelineTypeFilters}
        onFiltersChange={setTimelineTypeFilters}
      />

      <PersonaStudio
        open={!isDesktop && personaStudioOpen}
        onClose={closePersonaStudio}
        personas={props.cast.personas}
        activePersonaId={props.selectedPersonaId}
        activeBaseAssetId={props.cast.activeBaseAssetId}
        activeBaseUrl={props.cast.activeBaseUrl}
        focusPersonaId={props.cast.manageId}
        onClearBaseRef={props.cast.onClearBaseRef}
        onPickPersonaBase={props.cast.onPickPersonaBase}
        onRenamePersona={(personaId, name) => {
          void props.onRenamePersona(personaId, name);
        }}
        onSetThumbnail={props.cast.onSetPersonaThumbnail}
        onUploadBase={props.cast.onUploadPersonaBase}
        onUploadAngle={props.cast.onUploadPersonaAngle}
        onDeleteExtra={props.cast.onDeletePersonaExtra}
        onDeletePersona={(personaId) => {
          closePersonaStudio();
          if (personaId !== props.selectedPersonaId) props.onSelectPersona(personaId);
          setDeleteConfirmOpen(true);
        }}
        canUploadCustomPersona={props.canUploadCustomPersona}
        onUploadCustomPersona={props.onUploadCustomPersona}
        onOpenUpgrade={props.onOpenUpgrade}
        uploadingCustomPersona={props.uploadingCustomPersona}
        customPersonaUploadError={props.customPersonaUploadError}
        busyId={props.cast.busyId}
        uploading={props.cast.uploading}
        uploadTarget={props.cast.uploadTarget}
        error={props.cast.error}
      />

      <RenamePersonaDialog
        open={renameDialogOpen}
        onClose={() => {
          if (props.renamingPersona) return;
          setRenameDialogOpen(false);
        }}
        initialName={
          activePersona
            ? getCastMemberDisplayName(
                activePersona,
                isUserUploadedCastPersona(activePersona) ? 'Your photo' : 'Unnamed avatar',
              )
            : ''
        }
        saving={props.renamingPersona}
        onSave={async (name) => {
          if (!activePersona) return;
          await props.onRenamePersona(activePersona.id, name);
          setRenameDialogOpen(false);
        }}
      />

      <DeleteConversationDialog
        open={deleteConfirmOpen}
        onClose={() => {
          if (props.deletingConversation) return;
          setDeleteConfirmOpen(false);
        }}
        personaName={activePersonaNameForUi}
        personaNameFull={activePersonaName}
        deleting={props.deletingConversation}
        onConfirm={async () => {
          await props.onDeleteConversation();
          setDeleteConfirmOpen(false);
        }}
      />
    </div>
  );
}
