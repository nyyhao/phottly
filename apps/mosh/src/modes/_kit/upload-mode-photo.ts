'use client';
import { toast } from '@/components/mosh/toast';
import { createPersonaResponse } from '@/contracts/personas';
import { uploadAssetResponse } from '@/contracts/media';
import { ApiError, apiClient, paths } from '@/features/api/index';
export type UploadedPhoto = {
  assetId: string;
  url: string;
};
export async function uploadModePhoto(
  file: File,
  kind: 'avatar' | 'creation',
  onPaywall: (requiredCredits: number) => void,
): Promise<UploadedPhoto | null> {
  try {
    const formData = new FormData();
    formData.append('file', file);
    if (file.name) formData.append('name', file.name.slice(0, 140));
    if (kind === 'avatar') {
      const persona = await apiClient.request({
        method: 'POST',
        path: paths.personas(),
        formData,
        response: createPersonaResponse,
      });
      return {
        assetId: persona.id,
        url: paths.assetContent(persona.anchorAssetId, 'original'),
      };
    }
    formData.append('purpose', 'inspiration');
    const asset = await apiClient.request({
      method: 'POST',
      path: paths.assets(),
      formData,
      response: uploadAssetResponse,
    });
    return { assetId: asset.id, url: paths.assetContent(asset.id, 'original') };
  } catch (error) {
    if (error instanceof ApiError && error.status === 402) {
      onPaywall(typeof error.details?.requested === 'number' ? error.details.requested : 0);
      return null;
    }
    toast.error(error instanceof ApiError ? error.message : 'That photo could not be uploaded.');
    return null;
  }
}
