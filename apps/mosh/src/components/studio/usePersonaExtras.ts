import { useAiConsent } from '@/providers/AiConsentContext';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { normalizePersonaAngleSlot, type PersonaAngleSlot } from './persona-references';
import {
  addPersonaImageResponse,
  listPersonaImagesResponse,
  listPersonasResponse,
  updatePersonaResponse,
} from '@/contracts/personas';
import { ApiError, apiClient, paths } from '@/features/api';
import type { StudioAsset } from './studio.types';
import type { PersonaAngleItem, PersonaRefItem } from './PersonaPickerModal.types';
type UsePersonaExtrasOptions = {
  personas: StudioAsset[];
  conversationPersonaId: string | null;
  activeBaseAssetId: string | null;
  personaManageId: string | null;
  onPersonaBasePicked: (pick: { personaId: string; assetId: string | null; url: string | null }) => void;
  onActiveBaseDropped: () => void;
  onPersonaChanged: () => Promise<void> | void;
  onUpgradeRequired: () => void;
};
export function usePersonaExtras({
  personas,
  conversationPersonaId,
  activeBaseAssetId,
  personaManageId,
  onPersonaBasePicked,
  onActiveBaseDropped,
  onPersonaChanged,
  onUpgradeRequired,
}: UsePersonaExtrasOptions) {
  const { ensureConsent } = useAiConsent();
  const [personaRefRows, setPersonaRefRows] = useState<StudioAsset[]>([]);
  const [personaAngleRows, setPersonaAngleRows] = useState<StudioAsset[]>([]);
  const personaImageIndexRef = useRef(
    new Map<
      string,
      {
        personaId: string;
        imageId: string;
      }
    >(),
  );
  const [personaBusyId, setPersonaBusyId] = useState<string | null>(null);
  const [personaUploading, setPersonaUploading] = useState(false);
  const [personaUploadTarget, setPersonaUploadTarget] = useState<'base' | PersonaAngleSlot | null>(null);
  const [personaError, setPersonaError] = useState<string | null>(null);
  const loadPersonaExtras = useCallback(async () => {
    try {
      const page = await apiClient.request({
        method: 'GET',
        path: paths.personas(),
        query: { limit: 100 },
        response: listPersonasResponse,
      });
      const index = new Map<
        string,
        {
          personaId: string;
          imageId: string;
        }
      >();
      const refs: StudioAsset[] = [];
      const angles: StudioAsset[] = [];
      await Promise.all(
        page.items.map(async ({ persona }) => {
          let images;
          try {
            images = await apiClient.request({
              method: 'GET',
              path: paths.personaImages(persona.id),
              response: listPersonaImagesResponse,
            });
          } catch {
            return;
          }
          for (const image of images) {
            index.set(image.assetId, { personaId: image.personaId, imageId: image.id });
            const row: StudioAsset = {
              id: image.assetId,
              kind: image.role === 'reference' ? 'persona_ref' : 'persona_angle',
              name: null,
              contentType: 'image/*',
              sizeBytes: 0,
              retention: 'permanent',
              expiresAt: null,
              sourceGenerationId: null,
              metadata: { personaId: image.personaId, angleSlot: image.angleSlot },
              createdAt: image.createdAt,
              updatedAt: image.createdAt,
              url: paths.assetContent(image.assetId, 'original'),
            };
            (image.role === 'reference' ? refs : angles).push(row);
          }
        }),
      );
      personaImageIndexRef.current = index;
      setPersonaRefRows(refs);
      setPersonaAngleRows(angles);
    } catch {
      setPersonaRefRows([]);
      setPersonaAngleRows([]);
    }
  }, []);
  useEffect(() => {
    if (personas.length === 0) return;
    void loadPersonaExtras();
  }, [personas.length, loadPersonaExtras]);
  const personaIdOf = (asset: StudioAsset) =>
    typeof (
      asset.metadata as {
        personaId?: unknown;
      } | null
    )?.personaId === 'string'
      ? (
          asset.metadata as {
            personaId: string;
          }
        ).personaId
      : null;
  const personaExtrasById = useMemo(() => {
    const map = new Map<
      string,
      {
        bases: PersonaRefItem[];
        angles: PersonaAngleItem[];
      }
    >();
    for (const anchor of personas) {
      if (anchor.kind !== 'avatar') continue;
      map.set(anchor.id, {
        bases: [{ id: anchor.id, url: anchor.url, name: anchor.name, isAnchor: true }],
        angles: [],
      });
    }
    for (const row of personaRefRows) {
      const personaId = personaIdOf(row);
      const entry = personaId ? map.get(personaId) : null;
      if (!entry) continue;
      entry.bases.push({ id: row.id, url: row.url, name: row.name, isAnchor: false });
    }
    for (const row of personaAngleRows) {
      const personaId = personaIdOf(row);
      const entry = personaId ? map.get(personaId) : null;
      if (!entry) continue;
      const slot = normalizePersonaAngleSlot(
        (
          row.metadata as {
            angleSlot?: unknown;
          } | null
        )?.angleSlot,
      );
      if (slot) entry.angles.push({ id: row.id, url: row.url, slot });
    }
    return map;
  }, [personas, personaRefRows, personaAngleRows]);
  const personaBases = useMemo(
    () => (conversationPersonaId ? (personaExtrasById.get(conversationPersonaId)?.bases ?? []) : []),
    [conversationPersonaId, personaExtrasById],
  );
  const personaAngles = useMemo(
    () => (conversationPersonaId ? (personaExtrasById.get(conversationPersonaId)?.angles ?? []) : []),
    [conversationPersonaId, personaExtrasById],
  );
  const personaThumbUrl = useCallback(
    (anchor: StudioAsset) => {
      const pick = (
        anchor.metadata as {
          thumbAssetId?: unknown;
        } | null
      )?.thumbAssetId;
      if (typeof pick !== 'string' || pick === anchor.id) return anchor.url;
      const entry = personaExtrasById.get(anchor.id);
      return (
        entry?.bases.find((b) => b.id === pick)?.url ?? entry?.angles.find((a) => a.id === pick)?.url ?? anchor.url
      );
    },
    [personaExtrasById],
  );
  const uploadPersonaExtra = useCallback(
    async (kind: 'persona_ref' | 'persona_angle', slot?: PersonaAngleSlot, forPersonaId?: string) => {
      const personaId = forPersonaId ?? personaManageId;
      if (!personaId) return;
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/png,image/jpeg,image/webp';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        if (!(await ensureConsent())) return;
        setPersonaUploading(true);
        setPersonaUploadTarget(slot ?? 'base');
        setPersonaError(null);
        try {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('role', kind === 'persona_ref' ? 'reference' : 'angle');
          if (slot) formData.append('angleSlot', slot);
          await apiClient.request({
            method: 'POST',
            path: paths.personaImages(personaId),
            formData,
            response: addPersonaImageResponse,
          });
          await loadPersonaExtras();
        } catch (uploadError) {
          if (uploadError instanceof ApiError && uploadError.status === 402) {
            setPersonaError(null);
            onUpgradeRequired();
            return;
          }
          setPersonaError('Upload failed.');
          return;
        } finally {
          setPersonaUploading(false);
          setPersonaUploadTarget(null);
        }
      };
      input.click();
    },
    [ensureConsent, personaManageId, loadPersonaExtras, onUpgradeRequired],
  );
  const deletePersonaExtra = useCallback(
    async (assetId: string) => {
      setPersonaBusyId(assetId);
      setPersonaError(null);
      try {
        const entry = personaImageIndexRef.current.get(assetId);
        if (!entry) {
          setPersonaError('Could not remove that photo.');
          return;
        }
        await apiClient.request({
          method: 'DELETE',
          path: paths.personaImage(entry.personaId, entry.imageId),
        });
        if (activeBaseAssetId === assetId) {
          onActiveBaseDropped();
        }
        await loadPersonaExtras();
      } finally {
        setPersonaBusyId(null);
      }
    },
    [activeBaseAssetId, loadPersonaExtras, onActiveBaseDropped],
  );
  const handlePickPersonaBase = useCallback(
    (personaId: string, assetId: string) => {
      const base = personaExtrasById.get(personaId)?.bases.find((item) => item.id === assetId);
      const isAnchor = base?.isAnchor ?? assetId === personaId;
      onPersonaBasePicked({
        personaId,
        assetId: isAnchor ? null : assetId,
        url: isAnchor ? null : (base?.url ?? null),
      });
    },
    [onPersonaBasePicked, personaExtrasById],
  );
  const setPersonaThumbnail = useCallback(
    async (personaId: string, assetId: string) => {
      setPersonaBusyId(assetId);
      try {
        await apiClient.request({
          method: 'PATCH',
          path: paths.persona(personaId),
          body: { thumbnailAssetId: assetId === personaId ? null : assetId },
          response: updatePersonaResponse,
        });
        await onPersonaChanged();
      } finally {
        setPersonaBusyId(null);
      }
    },
    [onPersonaChanged],
  );
  const personaList = useMemo(
    () =>
      personas
        .filter((asset) => asset.kind === 'avatar')
        .map((anchor) => {
          const entry = personaExtrasById.get(anchor.id);
          return {
            anchor,
            thumbUrl: personaThumbUrl(anchor),
            bases: entry?.bases ?? [],
            angles: entry?.angles ?? [],
          };
        }),
    [personas, personaExtrasById, personaThumbUrl],
  );
  return {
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
  };
}
