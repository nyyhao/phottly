import { listRunsResponse } from '@/contracts/generation';
import { apiClient, paths } from '@/features/api';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PHOTOSHOOT_HISTORY_PAGE_SIZE } from './studio.constants';
import { isStudioImageRun, runToVideoAssets, runViewToPhotoshoot, VIDEO_RUN_MODES } from './studio.utils';
import type { StudioAsset, Photoshoot, SubjectTimelinePaging } from './studio.types';
const EMPTY_SUBJECT_PAGING: SubjectTimelinePaging = {
  initialLoaded: false,
  loading: false,
  photoshootsHasMore: true,
  photoshootsNextCursor: null,
  photoshootsNextCursorId: null,
  videosHasMore: true,
  videosNextCursor: null,
  videosNextCursorId: null,
};
type UseSubjectTimelineOptions = {
  conversationPersonaId: string | null;
  onPhotoshootPage: (rows: Photoshoot[]) => void;
  onVideoPage: (rows: StudioAsset[]) => void;
  onLoadFailed: () => void;
};
type SubjectTimelineControls = {
  hasMore: boolean;
  loading: boolean;
  loadOlder: () => void;
  reload: () => void;
  forget: (subjectId: string) => void;
};
export function useSubjectTimeline({
  conversationPersonaId,
  onPhotoshootPage,
  onVideoPage,
  onLoadFailed,
}: UseSubjectTimelineOptions): SubjectTimelineControls {
  const [paging, setPaging] = useState<Record<string, SubjectTimelinePaging>>({});
  const pagingRef = useRef<Record<string, SubjectTimelinePaging>>({});
  const handlers = useRef({ onPhotoshootPage, onVideoPage, onLoadFailed });
  useEffect(() => {
    handlers.current = { onPhotoshootPage, onVideoPage, onLoadFailed };
  }, [onLoadFailed, onPhotoshootPage, onVideoPage]);
  const updatePaging = useCallback((subjectId: string, patch: Partial<SubjectTimelinePaging>) => {
    const current = pagingRef.current[subjectId] ?? EMPTY_SUBJECT_PAGING;
    pagingRef.current = {
      ...pagingRef.current,
      [subjectId]: { ...current, ...patch },
    };
    setPaging(pagingRef.current);
  }, []);
  const load = useCallback(
    async (subjectId: string, mode: 'initial' | 'older') => {
      const current = pagingRef.current[subjectId] ?? EMPTY_SUBJECT_PAGING;
      if (current.loading) return;
      const effectiveMode = mode === 'older' && !current.initialLoaded ? 'initial' : mode;
      const wantPhotoshoots =
        effectiveMode === 'initial' || (current.photoshootsHasMore && Boolean(current.photoshootsNextCursor));
      const wantVideos =
        effectiveMode === 'initial' || (current.videosHasMore && Boolean(current.videosNextCursor));
      if (!wantPhotoshoots && !wantVideos) {
        updatePaging(subjectId, {
          photoshootsHasMore: false,
          videosHasMore: false,
        });
        return;
      }
      updatePaging(subjectId, { loading: true });
      const tasks: Promise<void>[] = [];
      const sharedCursor = current.photoshootsNextCursor ?? current.videosNextCursor;
      tasks.push(
        apiClient
          .request({
            method: 'GET',
            path: paths.runs(),
            query: {
              limit: PHOTOSHOOT_HISTORY_PAGE_SIZE,
              subjectPersonaId: subjectId,
              cursor: effectiveMode === 'older' && sharedCursor ? sharedCursor : undefined,
            },
            response: listRunsResponse,
          })
          .then((payload) => {
            handlers.current.onPhotoshootPage(payload.items.filter(isStudioImageRun).map(runViewToPhotoshoot));
            handlers.current.onVideoPage(
              payload.items.filter((run) => VIDEO_RUN_MODES.has(run.mode)).flatMap(runToVideoAssets),
            );
            updatePaging(subjectId, {
              photoshootsHasMore: Boolean(payload.nextCursor),
              photoshootsNextCursor: payload.nextCursor ?? null,
              photoshootsNextCursorId: null,
              videosHasMore: Boolean(payload.nextCursor),
              videosNextCursor: payload.nextCursor ?? null,
              videosNextCursorId: null,
            });
          }),
      );
      const results = await Promise.allSettled(tasks);
      let failed = false;
      for (const result of results) {
        if (result.status === 'rejected') {
          failed = true;
          console.error('Failed to load conversation timeline');
        }
      }
      const afterLoad = pagingRef.current[subjectId] ?? EMPTY_SUBJECT_PAGING;
      updatePaging(subjectId, {
        loading: false,
        initialLoaded: afterLoad.initialLoaded || (effectiveMode === 'initial' && !failed),
      });
      if (failed) {
        handlers.current.onLoadFailed();
      }
    },
    [updatePaging],
  );
  useEffect(() => {
    if (!conversationPersonaId) return;
    const entry = pagingRef.current[conversationPersonaId];
    if (entry?.initialLoaded || entry?.loading) return;
    void load(conversationPersonaId, 'initial');
  }, [conversationPersonaId, load]);
  const selected = conversationPersonaId ? paging[conversationPersonaId] : undefined;
  const loadOlder = useCallback(() => {
    if (!conversationPersonaId) return;
    void load(conversationPersonaId, 'older');
  }, [conversationPersonaId, load]);
  const reload = useCallback(() => {
    pagingRef.current = {};
    setPaging({});
    if (conversationPersonaId) {
      void load(conversationPersonaId, 'initial');
    }
  }, [conversationPersonaId, load]);
  const forget = useCallback((subjectId: string) => {
    if (!pagingRef.current[subjectId]) return;
    const next = { ...pagingRef.current };
    delete next[subjectId];
    pagingRef.current = next;
    setPaging(next);
  }, []);
  return useMemo(
    () => ({
      hasMore: conversationPersonaId
        ? selected
          ? selected.photoshootsHasMore || selected.videosHasMore
          : true
        : false,
      loading: selected?.loading ?? false,
      loadOlder,
      reload,
      forget,
    }),
    [conversationPersonaId, forget, loadOlder, reload, selected],
  );
}
