'use client';
import { useEffect, useRef } from 'react';
import { toast } from '@/components/mosh/toast';
import type { StudioToast } from './studio.types';
const STUDIO_TOAST_ID = 'studio-generation-toast';
function StudioToastDescription({ toast: entry }: { toast: StudioToast }) {
  return (
    <>
      <p>{entry.message}</p>
      {entry.intent === 'policy-block' && (
        <p className="mt-1.5 font-bold text-mosh-danger-text">Try another prompt.</p>
      )}
      {entry.intent === 'account-block' && (
        <p className="mt-1.5 font-bold text-mosh-danger-text">Contact the studio operator to request a review.</p>
      )}
    </>
  );
}
export function StudioGenerationToast({
  toast: studioToast,
  onDismiss,
}: {
  toast: StudioToast | null;
  onDismiss: () => void;
}) {
  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  });
  useEffect(() => {
    if (!studioToast) return;
    toast.error(studioToast.title, {
      id: STUDIO_TOAST_ID,
      description: <StudioToastDescription toast={studioToast} />,
      duration: studioToast.durationMs ?? 5200,
      onDismiss: () => onDismissRef.current(),
    });
  }, [studioToast]);
  if (!studioToast) return null;
  return (
    <p role="alert" className="sr-only">
      {studioToast.title}. {studioToast.message}
    </p>
  );
}
