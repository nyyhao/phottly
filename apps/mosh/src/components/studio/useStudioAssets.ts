import { meResponse } from '@/contracts/accounts';
import { cancelRunResponse, listRunsResponse } from '@/contracts/generation';
import { archiveAssetResponse, listAssetsResponse } from '@/contracts/media';
import {
  archivePersonaResponse,
  createPersonaResponse,
  listPersonasResponse,
  updatePersonaResponse,
  type PersonaWithActivityResponse,
} from '@/contracts/personas';
import { apiClient, paths } from '@/features/api';
import { errorMessage } from '@/lib/errors';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PHOTOSHOOT_HISTORY_PAGE_SIZE } from './studio.constants';
import {
  PERSONA_NAME_MAX_LENGTH,
  assetItemToStudioAsset,
  collectGenerationRailLatestUsage,
  collectGenerationRailSubjectIds,
  isPendingAsset,
  isStudioImageRun,
  isUserUploadedCastPersona,
  mergeAssetListsById,
  mergePhotoshootLists,
  personaToStudioAsset,
  runViewToPhotoshoot,
} from './studio.utils';
import type { ConversationsPayload, StudioAsset, Photoshoot } from './studio.types';
import type { TimelineItem } from './studio-conversation-tab.types';
type StudioAssetsOptions = {
  conversationPersonaId: string | null;
  ensureConsent: () => Promise<boolean>;
  setCredits: (credits: number) => void;
  onSubjectDeleted: (assetId: string) => void;
  onConversationDeleted: (personaId: string) => void;
  onPersonaUploaded: (assetId: string) => void;
  onGenerationRemoved: (generationId: string) => void;
};
async function fetchAllPersonaEntries(): Promise<PersonaWithActivityResponse[]> {
  const items: PersonaWithActivityResponse[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 10; page += 1) {
    const payload = await apiClient.request({
      method: 'GET',
      path: paths.personas(),
      query: { limit: 100, cursor },
      response: listPersonasResponse,
    });
    items.push(...payload.items);
    if (!payload.nextCursor) break;
    cursor = payload.nextCursor;
  }
  return items;
}
export function useStudioAssets({
  conversationPersonaId,
  ensureConsent,
  setCredits,
  onSubjectDeleted,
  onConversationDeleted,
  onPersonaUploaded,
  onGenerationRemoved,
}: StudioAssetsOptions) {
  const [personas, setPersonas] = useState<StudioAsset[]>([]);
  const [photoshoots, setPhotoshoots] = useState<Photoshoot[]>([]);
  const [conversationSubjectLatestAt, setConversationSubjectLatestAt] = useState<Record<string, number>>({});
  const [videos, setVideos] = useState<StudioAsset[]>([]);
  const [assetsLoadError, setAssetsLoadError] = useState(false);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const refreshSequenceRef = useRef(0);
  const refreshAssets = useCallback(async () => {
    const refreshId = refreshSequenceRef.current + 1;
    refreshSequenceRef.current = refreshId;
    const isLatestRefresh = () => refreshSequenceRef.current === refreshId;
    setLoadingAssets(true);
    const MAX_ATTEMPTS = 3;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      let personasOk = false;
      let personaCount = 0;
      let fetchedPersonaList: StudioAsset[] | null = null;
      let fetchedConversations: ConversationsPayload | null = null;
      const mergeVideoRows = (dbVideos: StudioAsset[]) => {
        setVideos((prev) => {
          const placeholders = prev.filter((v) => v.id.startsWith('pending-'));
          const dbIds = new Set(dbVideos.map((v) => v.id));
          const dbGenerationIds = new Set(dbVideos.map((v) => v.sourceGenerationId).filter(Boolean));
          const activePlaceholders = placeholders.filter(
            (p) => !p.sourceGenerationId || !dbGenerationIds.has(p.sourceGenerationId),
          );
          const localVideos = prev.filter(
            (v) =>
              !v.id.startsWith('pending-') &&
              !dbIds.has(v.id) &&
              (!v.sourceGenerationId || !dbGenerationIds.has(v.sourceGenerationId)),
          );
          return [...activePlaceholders, ...dbVideos, ...localVideos];
        });
      };
      const personasTask = fetchAllPersonaEntries().then((items) => {
        const list = items.map((entry) => personaToStudioAsset(entry.persona));
        fetchedPersonaList = list;
        fetchedConversations = {
          personas: list,
          subjects: items
            .filter((entry) => typeof entry.lastActivityAt === 'string')
            .map((entry) => ({
              id: entry.persona.id,
              kind: 'avatar' as const,
              latestAt: entry.lastActivityAt as string,
            })),
        };
        personasOk = true;
        personaCount = list.length;
      });
      const photoshootTask = apiClient
        .request({
          method: 'GET',
          path: paths.runs(),
          query: { limit: PHOTOSHOOT_HISTORY_PAGE_SIZE },
          response: listRunsResponse,
        })
        .then((payload) => {
          if (!isLatestRefresh()) return;
          const nextPhotoshoots = payload.items.filter(isStudioImageRun).map(runViewToPhotoshoot);
          setPhotoshoots((prev) => mergePhotoshootLists(nextPhotoshoots, prev));
        });
      const videoTask = apiClient
        .request({
          method: 'GET',
          path: paths.assets(),
          query: { limit: 100, mediaType: 'video' },
          response: listAssetsResponse,
        })
        .then((payload) => {
          if (!isLatestRefresh()) return;
          mergeVideoRows(payload.items.map(assetItemToStudioAsset));
        });
      const tasks: Promise<void>[] = [personasTask, photoshootTask, videoTask];
      const initialResults = await Promise.allSettled(tasks);
      if (!isLatestRefresh()) return;
      let attemptHadFailure = false;
      for (const result of initialResults) {
        if (result.status === 'rejected') {
          attemptHadFailure = true;
          console.error('Failed to refresh influencer assets');
        }
      }
      const conversationPersonas: StudioAsset[] = Array.isArray(
        (fetchedConversations as ConversationsPayload | null)?.personas,
      )
        ? ((fetchedConversations as ConversationsPayload | null)!.personas as StudioAsset[])
        : [];
      if (fetchedPersonaList !== null || conversationPersonas.length > 0) {
        setPersonas(mergeAssetListsById(fetchedPersonaList ?? [], conversationPersonas));
      }
      const subjects = Array.isArray((fetchedConversations as ConversationsPayload | null)?.subjects)
        ? ((fetchedConversations as ConversationsPayload | null)!.subjects as NonNullable<
            ConversationsPayload['subjects']
          >)
        : null;
      if (subjects) {
        const latestBySubject: Record<string, number> = {};
        for (const subject of subjects) {
          if (subject.kind !== 'avatar') continue;
          const ts = new Date(subject.latestAt).getTime();
          if (Number.isFinite(ts)) {
            latestBySubject[subject.id] = ts;
          }
        }
        setConversationSubjectLatestAt(latestBySubject);
      }
      const recoverableEmpty = personaCount === 0 && !personasOk;
      if (!recoverableEmpty || attempt >= MAX_ATTEMPTS) {
        setAssetsLoadError(attemptHadFailure);
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 500));
      if (!isLatestRefresh()) return;
    }
    if (isLatestRefresh()) {
      setLoadingAssets(false);
    }
  }, []);
  useEffect(() => {
    refreshAssets();
  }, [refreshAssets]);
  const [deletingPersonaId, setDeletingPersonaId] = useState<string | null>(null);
  const [deletingConversation, setDeletingConversation] = useState(false);
  const [cancellingGenerationIds, setCancellingGenerationIds] = useState<Set<string>>(new Set());
  const [deletingGenerationPhotoKeys, setDeletingGenerationPhotoKeys] = useState<Set<string>>(new Set());
  const [customPersonaUploadError, setCustomPersonaUploadError] = useState<string | null>(null);
  const [uploadingCustomPersona, setUploadingCustomPersona] = useState(false);
  const [editingPersonaId, setEditingPersonaId] = useState<string | null>(null);
  const [personaNameDraft, setPersonaNameDraft] = useState('');
  const [savingPersonaNameId, setSavingPersonaNameId] = useState<string | null>(null);
  const [personaLibraryError, setPersonaLibraryError] = useState<string | null>(null);
  const handleDeleteAsset = useCallback(
    async (assetId: string) => {
      try {
        if (personas.some((item) => item.id === assetId)) {
          await apiClient.request({
            method: 'DELETE',
            path: paths.persona(assetId),
            query: { deleteStudioRuns: 'false' },
            response: archivePersonaResponse,
          });
        } else {
          await apiClient.request({
            method: 'DELETE',
            path: paths.asset(assetId),
            response: archiveAssetResponse,
          });
        }
      } catch {
        return;
      }
      setPersonas((prev) => prev.filter((item) => item.id !== assetId));
      if (editingPersonaId === assetId) {
        setEditingPersonaId(null);
        setPersonaNameDraft('');
      }
      void refreshAssets();
    },
    [personas, editingPersonaId, refreshAssets],
  );
  const handleDeletePersonaFromPicker = useCallback(
    async (assetId: string) => {
      setDeletingPersonaId(assetId);
      try {
        await handleDeleteAsset(assetId);
        onSubjectDeleted(assetId);
      } finally {
        setDeletingPersonaId(null);
      }
    },
    [handleDeleteAsset, onSubjectDeleted],
  );
  const handleDeleteConversation = useCallback(async () => {
    const personaId = conversationPersonaId ?? null;
    if (!personaId) return;
    setDeletingConversation(true);
    try {
      await apiClient.request({
        method: 'DELETE',
        path: paths.persona(personaId),
        query: { deleteStudioRuns: 'true' },
        response: archivePersonaResponse,
      });
      setPersonas((prev) => prev.filter((a) => a.id !== personaId));
      onConversationDeleted(personaId);
      setConversationSubjectLatestAt((prev) => {
        if (prev[personaId] == null) return prev;
        const next = { ...prev };
        delete next[personaId];
        return next;
      });
      setPhotoshoots((prev) =>
        prev.filter((shoot) => {
          const meta = (shoot.metadata ?? {}) as {
            avatarAssetId?: string;
          };
          if (shoot.personaAssetId === personaId) return false;
          if (meta.avatarAssetId === personaId) return false;
          return true;
        }),
      );
      setVideos((prev) =>
        prev.filter((video) => {
          const meta = (video.metadata ?? {}) as {
            avatarAssetId?: string;
          };
          if (meta.avatarAssetId === personaId) return false;
          return true;
        }),
      );
      void refreshAssets();
    } finally {
      setDeletingConversation(false);
    }
  }, [conversationPersonaId, onConversationDeleted, refreshAssets]);
  const removeGenerationFromClientState = useCallback(
    (generationId: string) => {
      setPhotoshoots((prev) =>
        prev.filter((shoot) => {
          if (shoot.sourceGenerationId === generationId) {
            return false;
          }
          if (
            shoot.id === `pending-${generationId}` ||
            shoot.id === `pending-photoshoot-${generationId}` ||
            shoot.id === `pending-hook-${generationId}` ||
            shoot.id === `pending-selfies-${generationId}`
          ) {
            return false;
          }
          return true;
        }),
      );
      setVideos((prev) =>
        prev.filter(
          (video) => video.sourceGenerationId !== generationId && video.id !== `pending-video-${generationId}`,
        ),
      );
      setPersonas((prev) => prev.filter((asset) => asset.sourceGenerationId !== generationId));
      onGenerationRemoved(generationId);
    },
    [onGenerationRemoved, setPersonas, setPhotoshoots, setVideos],
  );
  const handleDeleteGenerationPhoto = useCallback(
    async (item: TimelineItem, index: number) => {
      const assetId = item.assetIds?.[index];
      if (!assetId) {
        return;
      }
      const deleteKey = `${item.id}:${index}`;
      setDeletingGenerationPhotoKeys((prev) => {
        const next = new Set(prev);
        next.add(deleteKey);
        return next;
      });
      try {
        const shoot = item.recordId ? photoshoots.find((candidate) => candidate.id === item.recordId) : undefined;
        const removedLastFrame =
          !!shoot && shoot.frames.length > 0 && shoot.frames.every((frame) => frame.id === assetId);
        if (personas.some((persona) => persona.id === assetId)) {
          await apiClient.request({
            method: 'DELETE',
            path: paths.persona(assetId),
            query: { deleteStudioRuns: 'false' },
            response: archivePersonaResponse,
          });
        } else {
          await apiClient.request({
            method: 'DELETE',
            path: paths.asset(assetId),
            response: archiveAssetResponse,
          });
        }
        if (removedLastFrame && item.recordId) {
          await apiClient.request({ method: 'DELETE', path: paths.run(item.recordId) });
        }
        const deletedPhotoshootIds = new Set(removedLastFrame && item.recordId ? [item.recordId] : []);
        if (item.type === 'video') {
          setVideos((prev) => prev.filter((video) => video.id !== assetId));
        } else if (item.type === 'avatar') {
          setPersonas((prev) => prev.filter((persona) => persona.id !== assetId));
        } else if (item.recordId) {
          setPhotoshoots((prev) => {
            if (deletedPhotoshootIds.has(item.recordId!)) {
              return prev.filter((shoot) => shoot.id !== item.recordId);
            }
            return prev.map((shoot) => {
              if (shoot.id !== item.recordId) {
                return shoot;
              }
              const nextFrames = shoot.frames.filter((frame) => frame.id !== assetId);
              const nextFrameAssetIds = shoot.frameAssetIds.filter((id) => id !== assetId);
              const nextCaptions = shoot.customCaptions.filter((caption) => caption.frameAssetId !== assetId);
              const priorMetadata =
                shoot.metadata && typeof shoot.metadata === 'object' ? { ...shoot.metadata } : {};
              return {
                ...shoot,
                frames: nextFrames,
                frameAssetIds: nextFrameAssetIds,
                frameCount: nextFrames.length,
                customCaptions: nextCaptions,
                metadata: {
                  ...priorMetadata,
                  successfulFrameCount: nextFrames.length,
                  partialFailure: false,
                  partialRefund: null,
                },
              };
            });
          });
        }
        void refreshAssets();
      } catch {
        console.error('Failed to delete generation photo');
      } finally {
        setDeletingGenerationPhotoKeys((prev) => {
          const next = new Set(prev);
          next.delete(deleteKey);
          return next;
        });
      }
    },
    [personas, photoshoots, refreshAssets],
  );
  const handleCancelGeneration = useCallback(
    async (item: TimelineItem) => {
      const generationId = item.sourceGenerationId;
      if (!generationId) {
        return;
      }
      setCancellingGenerationIds((prev) => {
        const next = new Set(prev);
        next.add(item.id);
        return next;
      });
      try {
        await apiClient.request({
          method: 'POST',
          path: paths.runCancellation(generationId),
          response: cancelRunResponse,
        });
        removeGenerationFromClientState(generationId);
        const me = await apiClient.request({
          method: 'GET',
          path: paths.me(),
          response: meResponse,
        });
        setCredits(Math.max(0, me.creditsBalance));
        void refreshAssets();
      } catch {
        console.error('Failed to cancel generation');
      } finally {
        setCancellingGenerationIds((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
      }
    },
    [refreshAssets, removeGenerationFromClientState, setCredits],
  );
  const handleRenamePersona = useCallback(
    async (assetId: string, name?: string) => {
      const trimmed = (name ?? personaNameDraft).trim();
      setSavingPersonaNameId(assetId);
      setPersonaLibraryError(null);
      try {
        const persona = await apiClient.request({
          method: 'PATCH',
          path: paths.persona(assetId),
          body: { name: trimmed || null },
          response: updatePersonaResponse,
        });
        const renamed = personaToStudioAsset(persona);
        setPersonas((prev) => prev.map((item) => (item.id === assetId ? renamed : item)));
        setEditingPersonaId(null);
        setPersonaNameDraft('');
      } catch (error) {
        setPersonaLibraryError(errorMessage(error, 'Failed to update avatar name.'));
      } finally {
        setSavingPersonaNameId(null);
      }
    },
    [personaNameDraft],
  );
  const handleUploadCustomPersona = useCallback(
    async (file: File, name: string) => {
      const cleanName = name.trim().slice(0, PERSONA_NAME_MAX_LENGTH);
      if (!cleanName) {
        const message = 'Give this avatar a name first.';
        setCustomPersonaUploadError(message);
        throw new Error(message);
      }
      if (!(await ensureConsent())) return;
      const pendingUploadId = `pending-custom-avatar-${Date.now()}`;
      const previewUrl = URL.createObjectURL(file);
      const pendingAsset: StudioAsset = {
        id: pendingUploadId,
        kind: 'avatar',
        name: cleanName,
        contentType: file.type || 'image/png',
        sizeBytes: file.size,
        retention: 'permanent',
        expiresAt: null,
        sourceGenerationId: null,
        metadata: {
          uploadPending: true,
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        url: previewUrl,
      };
      setUploadingCustomPersona(true);
      setCustomPersonaUploadError(null);
      setPersonas((prev) => [pendingAsset, ...prev]);
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('name', cleanName);
        const persona = await apiClient.request({
          method: 'POST',
          path: paths.personas(),
          formData,
          response: createPersonaResponse,
        });
        const uploaded = personaToStudioAsset(persona);
        setPersonas((prev) => [
          uploaded,
          ...prev.filter((item) => item.id !== pendingUploadId && item.id !== uploaded.id),
        ]);
        onPersonaUploaded(uploaded.id);
        void refreshAssets();
      } catch (error) {
        const message = errorMessage(error, 'Failed to upload avatar.');
        setCustomPersonaUploadError(message);
        setPersonas((prev) => prev.filter((item) => item.id !== pendingUploadId));
        throw new Error(message, { cause: error });
      } finally {
        URL.revokeObjectURL(previewUrl);
        setUploadingCustomPersona(false);
      }
    },
    [ensureConsent, onPersonaUploaded, refreshAssets, setPersonas],
  );
  const uploadedPhotoAssets = useMemo(
    () => personas.filter((asset) => isUserUploadedCastPersona(asset)),
    [personas],
  );
  const selectablePersonas = useMemo(() => personas.filter((asset) => !isPendingAsset(asset)), [personas]);
  const generationRailIds = useMemo(
    () => collectGenerationRailSubjectIds(personas, photoshoots, videos),
    [personas, photoshoots, videos],
  );
  const generationRailLatestUsage = useMemo(
    () => collectGenerationRailLatestUsage(personas, photoshoots, videos),
    [personas, photoshoots, videos],
  );
  return {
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
    setPersonas,
    setPhotoshoots,
    setVideos,
    setConversationSubjectLatestAt,
    setAssetsLoadError,
    refreshAssets,
    handleDeleteAsset,
    handleDeletePersonaFromPicker,
    handleDeleteConversation,
    handleDeleteGenerationPhoto,
    handleCancelGeneration,
    handleRenamePersona,
    handleUploadCustomPersona,
    removeGenerationFromClientState,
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
  };
}
