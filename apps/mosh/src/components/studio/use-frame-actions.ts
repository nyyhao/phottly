'use client';
import { useCallback, type Dispatch, type SetStateAction } from 'react';
import type { StudioToast } from './studio.types';
import type { ConversationComposerMode } from './studio-conversation-tab.types';
import type { ComposerSettings } from './composer-spec';
type FrameRef = {
  url: string;
  assetId: string | null;
};
export function useFrameActions({
  updateComposerSettings,
  setConversationComposerMode,
  canUseUltraReal,
  onUpgradeRequired,
  setStudioToast,
}: {
  updateComposerSettings: (mode: ConversationComposerMode, patch: Partial<ComposerSettings>) => void;
  setConversationComposerMode: Dispatch<SetStateAction<ConversationComposerMode>>;
  canUseUltraReal: boolean;
  onUpgradeRequired: () => void;
  setStudioToast: Dispatch<SetStateAction<StudioToast | null>>;
}) {
  const handleMakeVideoFromAsset = useCallback(
    ({ url, assetId }: FrameRef) => {
      updateComposerSettings('video', {
        videoStartingFrameUrl: url,
        videoStartingFrameAssetId: assetId,
      });
      setConversationComposerMode('video');
    },
    [updateComposerSettings, setConversationComposerMode],
  );
  const handleClearVideoStartingFrame = useCallback(() => {
    updateComposerSettings('video', {
      videoStartingFrameUrl: null,
      videoStartingFrameAssetId: null,
    });
  }, [updateComposerSettings]);
  const handleVaryFromAsset = useCallback(
    ({ url, assetId }: FrameRef) => {
      if (!canUseUltraReal) {
        onUpgradeRequired();
        return;
      }
      if (!assetId) {
        setStudioToast({
          id: Date.now(),
          title: 'Remix unavailable',
          message: 'This photo can’t be remixed - pick another one from the thread.',
          intent: 'error',
        });
        return;
      }
      updateComposerSettings('variations', {
        sourceFrameUrl: url,
        sourceFrameAssetId: assetId,
      });
      setConversationComposerMode('variations');
    },
    [canUseUltraReal, onUpgradeRequired, updateComposerSettings, setConversationComposerMode, setStudioToast],
  );
  const handleClearVariationsSourceFrame = useCallback(() => {
    updateComposerSettings('variations', {
      sourceFrameUrl: null,
      sourceFrameAssetId: null,
    });
  }, [updateComposerSettings]);
  const handleEditFromAsset = useCallback(
    ({ url, assetId }: FrameRef) => {
      updateComposerSettings('edit', {
        sourceFrameUrl: assetId ? url : null,
        sourceFrameAssetId: assetId,
      });
      setConversationComposerMode('edit');
    },
    [updateComposerSettings, setConversationComposerMode],
  );
  const handleClearEditSourceFrame = useCallback(() => {
    updateComposerSettings('edit', {
      sourceFrameUrl: null,
      sourceFrameAssetId: null,
    });
  }, [updateComposerSettings]);
  return {
    handleMakeVideoFromAsset,
    handleClearVideoStartingFrame,
    handleVaryFromAsset,
    handleClearVariationsSourceFrame,
    handleEditFromAsset,
    handleClearEditSourceFrame,
  };
}
