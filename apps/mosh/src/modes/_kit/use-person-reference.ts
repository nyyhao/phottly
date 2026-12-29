'use client';
import { useAiConsent } from '@/providers/AiConsentContext';
import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAppUser } from '@/providers/AppUserContext';
import { useCreditPaywall } from '@/providers/CreditPaywallContext';
import { toast } from '@/components/mosh/toast';
import { getAssetResponse } from '@/contracts/media';
import { apiClient, paths } from '@/features/api/index';
import { uploadModePhoto } from './upload-mode-photo';
export type PersonReference = {
  personaId: string;
  baseRefAssetId: string | null;
  url: string;
  name: string;
};
export function usePersonReference(screenPath: string) {
  const { ensureConsent } = useAiConsent();
  const { credits } = useAppUser();
  const { openCreditPaywall } = useCreditPaywall();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [reference, setReference] = useState<PersonReference | null>(null);
  const [uploading, setUploading] = useState(false);
  const handoffPersonaId = searchParams.get('avatar');
  const handoffRefId = searchParams.get('ref');
  useEffect(() => {
    if (!handoffPersonaId) return;
    let cancelled = false;
    void (async () => {
      const assetId = handoffRefId ?? handoffPersonaId;
      try {
        const asset = await apiClient.request({
          method: 'GET',
          path: paths.asset(assetId),
          response: getAssetResponse,
        });
        if (cancelled) return;
        setReference({
          personaId: handoffPersonaId,
          baseRefAssetId: handoffRefId && handoffRefId !== handoffPersonaId ? handoffRefId : null,
          url: paths.assetContent(asset.id, 'original'),
          name: handoffRefId ? 'Studio frame' : (asset.name ?? 'Avatar'),
        });
      } catch {
        if (!cancelled) toast.error('That photo is no longer available.');
      }
      if (!cancelled) router.replace(screenPath, { scroll: false });
    })();
    return () => {
      cancelled = true;
    };
  }, [handoffPersonaId, handoffRefId, router, screenPath]);
  const upload = useCallback(
    async (file: File) => {
      setUploading(true);
      try {
        if (!(await ensureConsent())) return;
        const photo = await uploadModePhoto(file, 'avatar', (requiredCredits) =>
          openCreditPaywall({ requiredCredits, currentCredits: credits }),
        );
        if (photo) {
          setReference({ personaId: photo.assetId, baseRefAssetId: null, url: photo.url, name: 'Your photo' });
        }
      } finally {
        setUploading(false);
      }
    },
    [ensureConsent, credits, openCreditPaywall],
  );
  return { reference, setReference, uploading, upload };
}
