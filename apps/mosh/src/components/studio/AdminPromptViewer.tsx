'use client';
import { useCallback, useState } from 'react';
import { adminAssetPromptResponse } from '@/contracts/admin';
import { apiClient, paths } from '@/features/api';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/mosh/sheet';
import { Spinner } from '@/components/mosh/spinner';
import { legacyGenerationModeForRunMode } from './studio.utils';
type PromptViewerState = {
  assetId: string;
  loading: boolean;
  error: string | null;
  scenePrompt: string | null;
  jobPrompt: string | null;
  model: string | null;
  generationMode: string | null;
} | null;
export function useAdminPromptViewer() {
  const [promptViewer, setPromptViewer] = useState<PromptViewerState>(null);
  const openPromptViewer = useCallback(async (assetId: string) => {
    setPromptViewer({
      assetId,
      loading: true,
      error: null,
      scenePrompt: null,
      jobPrompt: null,
      model: null,
      generationMode: null,
    });
    try {
      const data = await apiClient.request({
        method: 'GET',
        path: paths.adminAssetPrompt(assetId),
        response: adminAssetPromptResponse,
      });
      setPromptViewer((prev) =>
        prev && prev.assetId === assetId
          ? {
              ...prev,
              loading: false,
              scenePrompt: data.prompt,
              jobPrompt: data.jobPrompt,
              model: data.model,
              generationMode: data.mode !== null ? legacyGenerationModeForRunMode(data.mode) : null,
            }
          : prev,
      );
    } catch (error) {
      setPromptViewer((prev) =>
        prev && prev.assetId === assetId
          ? {
              ...prev,
              loading: false,
              error: error instanceof Error ? error.message : 'Failed to load prompt.',
            }
          : prev,
      );
    }
  }, []);
  const closePromptViewer = useCallback(() => setPromptViewer(null), []);
  return { promptViewer, openPromptViewer, closePromptViewer };
}
export function AdminPromptViewerSheet({ viewer, onClose }: { viewer: PromptViewerState; onClose: () => void }) {
  return (
    <Sheet open={viewer !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent side="auto" size="md">
        <SheetHeader>
          <SheetTitle>Generation prompt</SheetTitle>
        </SheetHeader>
        <SheetBody>
          {viewer && (
            <div className="space-y-4 pb-2 text-[13px]">
              {viewer.loading ? (
                <p className="flex items-center gap-2 text-mosh-muted">
                  <Spinner size="sm" />
                  Loading prompt…
                </p>
              ) : viewer.error ? (
                <p className="text-mosh-muted">{viewer.error}</p>
              ) : (
                <>
                  {(viewer.model || viewer.generationMode) && (
                    <p className="text-mosh-muted">
                      {[viewer.generationMode, viewer.model].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  {viewer.scenePrompt && (
                    <div className="space-y-1.5">
                      <p className="mosh-kicker text-[11px] text-mosh-faint">Frame prompt</p>
                      <p className="whitespace-pre-wrap break-words leading-relaxed text-mosh-fg">
                        {viewer.scenePrompt}
                      </p>
                    </div>
                  )}
                  {viewer.jobPrompt && viewer.jobPrompt !== viewer.scenePrompt && (
                    <div className="space-y-1.5">
                      <p className="mosh-kicker text-[11px] text-mosh-faint">Job prompt</p>
                      <p className="whitespace-pre-wrap break-words leading-relaxed text-mosh-fg">
                        {viewer.jobPrompt}
                      </p>
                    </div>
                  )}
                  {!viewer.scenePrompt && !viewer.jobPrompt && (
                    <p className="text-mosh-muted">No prompt recorded for this asset.</p>
                  )}
                </>
              )}
            </div>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
