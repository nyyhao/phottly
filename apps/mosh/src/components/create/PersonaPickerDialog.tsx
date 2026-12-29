'use client';
import { useEffect, useState } from 'react';
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/components/mosh/dialog';
import { EmptyState } from '@/components/mosh/empty-state';
import { Spinner } from '@/components/mosh/spinner';
import { useAppUser } from '@/providers/AppUserContext';
import { PickerSection } from '@/components/studio/PersonaPickerModal.parts';
import type { PersonaItem } from '@/components/studio/PersonaPickerModal.types';
import { listPersonasResponse } from '@/contracts/personas';
import { apiClient, paths } from '@/features/api';
let rosterOwnerId: string | null = null;
let rosterCache: PersonaItem[] | null = null;
let rosterFetch: Promise<PersonaItem[]> | null = null;
function rosterFor(userId: string | null): PersonaItem[] | null {
  return userId && rosterOwnerId === userId ? rosterCache : null;
}
export function usePersonaRoster(): {
  personas: PersonaItem[];
  loading: boolean;
} {
  const { userId } = useAppUser();
  const [personas, setPersonas] = useState<PersonaItem[]>(rosterFor(userId) ?? []);
  const [loading, setLoading] = useState(rosterFor(userId) === null);
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    if (rosterOwnerId !== userId) {
      rosterOwnerId = userId;
      rosterCache = null;
      rosterFetch = null;
    }
    if (!rosterFetch) {
      const ownerId = userId;
      rosterFetch = apiClient
        .request({
          method: 'GET',
          path: paths.personas(),
          query: { limit: 100 },
          response: listPersonasResponse,
        })
        .then((page) => {
          const roster = page.items.map(({ persona }) => ({
            id: persona.id,
            name: persona.name ?? 'Unnamed avatar',
            url: paths.assetContent(persona.thumbnailAssetId ?? persona.anchorAssetId, 'thumbnail'),
          }));
          if (rosterOwnerId === ownerId) rosterCache = roster;
          return roster;
        })
        .catch(() => []);
    }
    void rosterFetch.then((loaded) => {
      if (cancelled) return;
      setPersonas(loaded);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);
  return { personas, loading };
}
export function getCachedPersona(id: string | undefined): PersonaItem | null {
  if (!id || !rosterCache) return null;
  return rosterCache.find((persona) => persona.id === id) ?? null;
}
export function PersonaPickerDialog({
  open,
  onClose,
  selectedId,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  selectedId?: string;
  onSelect: (persona: PersonaItem) => void;
}) {
  const { personas, loading } = usePersonaRoster();
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent size="md">
        <DialogHeader kicker="Cast">
          <DialogTitle>Choose avatar</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Spinner size="lg" label="Loading avatars" />
            </div>
          ) : personas.length === 0 ? (
            <EmptyState size="sm" title="No avatars yet" description="Add one in Studio first." />
          ) : (
            <PickerSection
              title={null}
              items={personas}
              selectedValue={selectedId ? `asset:${selectedId}` : ''}
              onSelect={(item) => {
                onSelect(item);
                onClose();
              }}
            />
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
