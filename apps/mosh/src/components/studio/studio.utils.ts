export { formatDate } from '@/lib/format';
import type { RunViewResponse } from '@/contracts/generation';
import type { AssetLibraryItemResponse } from '@/contracts/media';
import type { PersonaResponse } from '@/contracts/personas';
import { paths } from '@/features/api';
import type { GenerationStatus, StudioAsset, Photoshoot, StudioToast } from './studio.types';
type VideoPosterMetadata = {
  startingFrameAssetId?: string | null;
  posterUrl?: string | null;
};
function legacyMediaAssetId(pathname: string): string | null {
  const match = /^\/api\/influencer\/media\/([^/]+)$/.exec(pathname);
  return match ? decodeURIComponent(match[1]!) : null;
}
function withBrowserMediaParams(url: string, thumb: boolean): string {
  if (!url) return url;
  try {
    const parsed = new URL(url, 'https://local.invalid');
    if (/^\/api\/v1\/assets\/[^/]+\/content$/.test(parsed.pathname)) {
      if (!thumb || parsed.searchParams.get('variant') === 'thumbnail') return url;
      parsed.searchParams.set('variant', 'thumbnail');
      if (url.startsWith('http://') || url.startsWith('https://')) return parsed.toString();
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    const legacyAssetId = legacyMediaAssetId(parsed.pathname);
    if (legacyAssetId) return paths.assetContent(legacyAssetId, thumb ? 'thumbnail' : 'original');
  } catch {}
  return url;
}
export function getBrowserMediaUrl(url: string): string {
  return withBrowserMediaParams(url, false);
}
export function getBrowserMediaThumbUrl(
  url: string,
  _options?: {
    width?: number;
  },
): string {
  return withBrowserMediaParams(url, true);
}
export function getBrowserMediaDownloadUrl(url: string): string {
  if (!url) return url;
  try {
    const legacyAssetId = legacyMediaAssetId(new URL(url, 'https://local.invalid').pathname);
    if (legacyAssetId) return paths.assetContent(legacyAssetId, 'original');
  } catch {}
  return url;
}
export function resolveStudioVideoPosterUrl(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object') {
    return null;
  }
  const meta = metadata as VideoPosterMetadata;
  const directPoster = typeof meta.posterUrl === 'string' ? meta.posterUrl.trim() : '';
  if (directPoster) {
    return directPoster;
  }
  const startingFrameId = typeof meta.startingFrameAssetId === 'string' ? meta.startingFrameAssetId.trim() : '';
  if (startingFrameId) {
    return paths.assetContent(startingFrameId, 'original');
  }
  return null;
}
export function isUserUploadedCastPersona(
  asset: Pick<StudioAsset, 'kind' | 'sourceGenerationId' | 'metadata'>,
): boolean {
  if (asset.kind !== 'avatar') {
    return false;
  }
  const meta = (asset.metadata ?? {}) as Record<string, unknown>;
  if ('originalFileName' in meta) {
    return true;
  }
  if (meta.uploadPending === true) {
    return true;
  }
  return asset.sourceGenerationId == null;
}
export function getCastMemberDisplayName(
  asset: Pick<StudioAsset, 'name' | 'metadata'>,
  fallback = 'Cast member',
): string {
  const savedName = typeof asset.name === 'string' ? asset.name.trim() : '';
  if (savedName) {
    return savedName;
  }
  const meta = (asset.metadata ?? {}) as Record<string, unknown>;
  const originalFileName = typeof meta.originalFileName === 'string' ? meta.originalFileName.trim() : '';
  if (originalFileName) {
    const stem = originalFileName.replace(/\.[^/.]+$/, '').trim();
    if (stem) {
      return stem;
    }
  }
  return fallback;
}
export const PERSONA_NAME_MAX_LENGTH = 140;
export function trimPersonaDisplayName(name: string, maxLength = 32): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length <= maxLength) {
    return trimmed;
  }
  if (maxLength < 5) {
    return `${trimmed.slice(0, Math.max(1, maxLength - 1))}…`;
  }
  const ellipsis = '…';
  const budget = maxLength - ellipsis.length;
  const headLen = Math.ceil(budget / 2);
  const tailLen = Math.floor(budget / 2);
  return `${trimmed.slice(0, headLen)}${ellipsis}${trimmed.slice(-tailLen)}`;
}
export type PersonaSortOrder = 'newest' | 'oldest' | 'name-asc' | 'name-desc';
export function isPendingAsset(asset: StudioAsset): boolean {
  const metadata = asset.metadata && typeof asset.metadata === 'object' ? asset.metadata : {};
  return (
    String(asset.id).startsWith('pending-') ||
    (
      metadata as {
        pending?: unknown;
      }
    ).pending === true
  );
}
export function getPhotoshootGenerationStatus(photoshoot: Photoshoot): GenerationStatus {
  if (photoshoot.generationStatus) {
    return photoshoot.generationStatus;
  }
  const metadata = photoshoot.metadata && typeof photoshoot.metadata === 'object' ? photoshoot.metadata : {};
  const metadataStatus =
    typeof (
      metadata as {
        generationStatus?: unknown;
      }
    ).generationStatus === 'string'
      ? String(
          (
            metadata as {
              generationStatus?: unknown;
            }
          ).generationStatus,
        )
          .trim()
          .toLowerCase()
      : '';
  if (
    metadataStatus === 'pending' ||
    metadataStatus === 'processing' ||
    metadataStatus === 'success' ||
    metadataStatus === 'failed'
  ) {
    return metadataStatus;
  }
  if (photoshoot.frames.length > 0) {
    return 'success';
  }
  if (photoshoot.sourceGenerationId) {
    return 'pending';
  }
  return null;
}
export type PhotoshootPartialSummary = {
  delivered: number;
  requested: number;
  refundCredits: number | null;
  safetyBlocked: number;
};
export function getPhotoshootPartialSummary(photoshoot: Photoshoot): PhotoshootPartialSummary | null {
  const metadata =
    photoshoot.metadata && typeof photoshoot.metadata === 'object'
      ? (photoshoot.metadata as Record<string, unknown>)
      : null;
  if (!metadata) {
    return null;
  }
  const requestedRaw = metadata.requestedFrameCount;
  const requested =
    typeof requestedRaw === 'number' && Number.isFinite(requestedRaw)
      ? Math.max(0, Math.round(requestedRaw))
      : null;
  if (requested === null || requested <= 0) {
    return null;
  }
  const fromFrames = photoshoot.frames.length;
  const successfulRaw = metadata.successfulFrameCount;
  const fromMeta =
    typeof successfulRaw === 'number' && Number.isFinite(successfulRaw)
      ? Math.max(0, Math.round(successfulRaw))
      : null;
  const delivered = fromFrames > 0 ? fromFrames : fromMeta;
  if (delivered === null) {
    return null;
  }
  const partialFailure = metadata.partialFailure === true;
  if (!partialFailure) {
    return null;
  }
  if (delivered >= requested) {
    return null;
  }
  const partialRefund = metadata.partialRefund;
  let refundCredits: number | null = null;
  if (partialRefund && typeof partialRefund === 'object') {
    const raw = (
      partialRefund as {
        amount?: unknown;
      }
    ).amount;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      refundCredits = Math.round(raw);
    }
  }
  const deliveredClamped = Math.min(delivered, requested);
  const missing = Math.max(0, requested - deliveredClamped);
  const safetyRaw = metadata.safetyBlockedFrameCount;
  const safetyBlocked =
    typeof safetyRaw === 'number' && Number.isFinite(safetyRaw)
      ? Math.min(Math.max(0, Math.round(safetyRaw)), missing)
      : 0;
  return {
    delivered: deliveredClamped,
    requested,
    refundCredits,
    safetyBlocked,
  };
}
export function sortPersonaAssets(personas: StudioAsset[], sortOrder: PersonaSortOrder): StudioAsset[] {
  const sorted = [...personas];
  switch (sortOrder) {
    case 'newest':
      sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      break;
    case 'oldest':
      sorted.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      break;
    case 'name-asc':
      sorted.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
      break;
    case 'name-desc':
      sorted.sort((a, b) => (b.name ?? '').localeCompare(a.name ?? ''));
      break;
  }
  return sorted;
}
export function collectGenerationRailSubjectIds(
  personas: StudioAsset[],
  photoshoots: Photoshoot[],
  videos: StudioAsset[],
): {
  personaIds: Set<string>;
} {
  const personaIds = new Set<string>();
  for (const shoot of photoshoots) {
    if (shoot.personaAssetId) {
      personaIds.add(shoot.personaAssetId);
    }
    const sm = shoot.metadata as {
      avatarAssetId?: string;
    } | null;
    if (typeof sm?.avatarAssetId === 'string' && sm.avatarAssetId) {
      personaIds.add(sm.avatarAssetId);
    }
  }
  for (const video of videos) {
    if (video.kind !== 'video') {
      continue;
    }
    const vm = video.metadata as {
      avatarAssetId?: string;
    } | null;
    if (typeof vm?.avatarAssetId === 'string' && vm.avatarAssetId) {
      personaIds.add(vm.avatarAssetId);
    }
  }
  for (const asset of personas) {
    if (asset.kind !== 'avatar') {
      continue;
    }
    const am = asset.metadata as {
      generationMode?: string;
      pending?: unknown;
    } | null;
    const sculptPending =
      am?.generationMode === 'avatar' && (am.pending === true || String(asset.id).startsWith('pending-avatar'));
    if (sculptPending) {
      personaIds.add(asset.id);
    }
    if (
      typeof asset.sourceGenerationId === 'string' &&
      asset.sourceGenerationId.length > 0 &&
      !String(asset.id).startsWith('pending-')
    ) {
      personaIds.add(asset.id);
    }
  }
  return { personaIds };
}
export function collectGenerationRailLatestUsage(
  personas: StudioAsset[],
  photoshoots: Photoshoot[],
  videos: StudioAsset[],
): {
  personaLastUsedAt: Map<string, number>;
} {
  const personaLastUsedAt = new Map<string, number>();
  const setLatest = (
    map: Map<string, number>,
    id: string | null | undefined,
    isoDate: string | null | undefined,
  ) => {
    if (!id || !isoDate) return;
    const ts = new Date(isoDate).getTime();
    if (!Number.isFinite(ts)) return;
    const current = map.get(id);
    if (current == null || ts > current) {
      map.set(id, ts);
    }
  };
  for (const shoot of photoshoots) {
    setLatest(personaLastUsedAt, shoot.personaAssetId, shoot.createdAt);
    const sm = shoot.metadata as {
      avatarAssetId?: string;
    } | null;
    setLatest(personaLastUsedAt, sm?.avatarAssetId, shoot.createdAt);
  }
  for (const video of videos) {
    if (video.kind !== 'video') continue;
    const vm = video.metadata as {
      avatarAssetId?: string;
    } | null;
    setLatest(personaLastUsedAt, vm?.avatarAssetId, video.createdAt);
  }
  for (const asset of personas) {
    if (asset.kind !== 'avatar') continue;
    const am = asset.metadata as {
      generationMode?: string;
      pending?: unknown;
    } | null;
    const sculptPending =
      am?.generationMode === 'avatar' && (am.pending === true || String(asset.id).startsWith('pending-avatar'));
    const sculptCompleted =
      typeof asset.sourceGenerationId === 'string' &&
      asset.sourceGenerationId.length > 0 &&
      !String(asset.id).startsWith('pending-');
    if (sculptPending || sculptCompleted) {
      setLatest(personaLastUsedAt, asset.id, asset.createdAt);
    }
  }
  return { personaLastUsedAt };
}
export function isPolicyBlockMessage(message: string): boolean {
  const normalized = message.toLowerCase();
  return normalized.includes('content policy violation') || normalized.includes('policy violation');
}
export function isAccountBlockMessage(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    normalized.includes('generation on this account is suspended') ||
    normalized.includes('blocked from generating because it is linked')
  );
}
export function accountBlockedToast(message: string): StudioToast {
  const permanent = message.toLowerCase().includes('does not expire');
  return {
    id: Date.now(),
    title: 'Account suspended',
    message: permanent
      ? 'Generation is disabled on this account and the restriction does not expire.'
      : 'Generation is disabled on this account until the restriction expires.',
    intent: 'account-block',
    durationMs: 14000,
  };
}
export function policyBlockedToast(): StudioToast {
  return {
    id: Date.now(),
    title: 'Prompt blocked',
    message: 'Try another prompt.',
    intent: 'policy-block',
  };
}
function getPhotoshootMergeKey(photoshoot: Photoshoot) {
  return photoshoot.sourceGenerationId
    ? `generation:${photoshoot.sourceGenerationId}`
    : `photoshoot:${photoshoot.id}`;
}
export function mergePhotoshootLists(primary: Photoshoot[], secondary: Photoshoot[]) {
  const byKey = new Map<string, Photoshoot>();
  for (const item of [...primary, ...secondary]) {
    const key = getPhotoshootMergeKey(item);
    if (!byKey.has(key)) {
      byKey.set(key, item);
    }
  }
  return Array.from(byKey.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}
export function mergeAssetListsById(primary: StudioAsset[], secondary: StudioAsset[]): StudioAsset[] {
  const byId = new Map<string, StudioAsset>();
  for (const item of [...primary, ...secondary]) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}
export function mergeVideoBackfill(prev: StudioAsset[], incoming: StudioAsset[]): StudioAsset[] {
  if (incoming.length === 0) return prev;
  const existingIds = new Set(prev.map((v) => v.id));
  const existingGenerationIds = new Set(
    prev.map((v) => v.sourceGenerationId).filter((id): id is string => typeof id === 'string' && id.length > 0),
  );
  const fresh = incoming.filter(
    (v) => !existingIds.has(v.id) && (!v.sourceGenerationId || !existingGenerationIds.has(v.sourceGenerationId)),
  );
  return fresh.length > 0 ? [...prev, ...fresh] : prev;
}
export const VIDEO_RUN_MODES = new Set(['video', 'create_video']);
const STUDIO_RUN_SURFACES = new Set(['studio', 'custom', 'inspiration']);
const OWN_SCREEN_RUN_MODES = new Set(['ugc_reaction', 'ultrareal_selfies']);
export function isStudioImageRun(run: Pick<RunViewResponse, 'surface' | 'mode'>): boolean {
  return (
    STUDIO_RUN_SURFACES.has(run.surface) && !VIDEO_RUN_MODES.has(run.mode) && !OWN_SCREEN_RUN_MODES.has(run.mode)
  );
}
const LEGACY_GENERATION_MODE_BY_RUN_MODE: Record<string, string> = {
  posts: 'photoshoot',
  selfies: 'wall_text',
  edit: 'edit',
  custom_scene: 'custom',
  viral: 'viral',
  inspiration: 'inspiration',
  ugc_reaction: 'ugc_reaction',
  ultrareal_fits: 'social_magic',
  ultrareal_remix: 'social_magic',
  ultrareal_selfies: 'newreal',
  ultrareal_selfies_legacy: 'social_magic',
  ultrareal_slideshow: 'newreal_slideshow',
  legacy_ultrareal_posed: 'social_magic',
  legacy_ultrareal_candids: 'social_magic',
  legacy_social_magic: 'social_magic',
  legacy_hook: 'hook',
  legacy_image_generation: 'free_image',
  video: 'video',
  create_image: 'free_image',
  create_video: 'free_video',
  slideshow_deck: 'slideshow_deck',
};
export function legacyGenerationModeForRunMode(mode: string): string {
  return LEGACY_GENERATION_MODE_BY_RUN_MODE[mode] ?? mode;
}
export function runStatusToGenerationStatus(status: RunViewResponse['status']): GenerationStatus {
  switch (status) {
    case 'queued':
      return 'pending';
    case 'running':
      return 'processing';
    case 'completed':
      return 'success';
    default:
      return 'failed';
  }
}
export function runViewToPhotoshoot(run: RunViewResponse): Photoshoot {
  const delivered = run.slots.filter((slot) => typeof slot.assetId === 'string');
  const status = runStatusToGenerationStatus(run.status);
  return {
    id: run.id,
    title: null,
    personaAssetId: run.subjectPersonaId,
    productAssetId: null,
    frameCount: Math.max(delivered.length, run.requestedOutputs),
    frameAssetIds: delivered.map((slot) => slot.assetId as string),
    frames: delivered.map((slot) => ({
      id: slot.assetId as string,
      url: paths.assetContent(slot.assetId as string, 'original'),
      contentType: 'image/*',
      expiresAt: null,
    })),
    customCaptions: [],
    sourceGenerationId: run.id,
    metadata: {
      generationMode: legacyGenerationModeForRunMode(run.mode),
      avatarAssetId: run.subjectPersonaId,
      generationStatus: status,
      successfulFrameCount: run.deliveredCount,
      ...(run.failure ? { errorMessage: run.failure.message } : {}),
    },
    createdAt: run.createdAt,
    updatedAt: run.finishedAt ?? run.startedAt ?? run.createdAt,
    generationStatus: status,
  };
}
export function personaToStudioAsset(persona: PersonaResponse): StudioAsset {
  return {
    id: persona.id,
    kind: 'avatar',
    name: persona.name,
    contentType: 'image/*',
    sizeBytes: 0,
    retention: 'permanent',
    expiresAt: null,
    sourceGenerationId: persona.origin === 'generated' ? persona.id : null,
    metadata: {
      origin: persona.origin,
      anchorAssetId: persona.anchorAssetId,
      ...(persona.thumbnailAssetId ? { thumbAssetId: persona.thumbnailAssetId } : {}),
    },
    createdAt: persona.createdAt,
    updatedAt: persona.createdAt,
    url: paths.assetContent(persona.anchorAssetId, 'original'),
  };
}
export function assetItemToStudioAsset(item: AssetLibraryItemResponse): StudioAsset {
  const kind: StudioAsset['kind'] =
    item.mediaType === 'video' ? 'video' : item.purpose === 'face' ? 'avatar' : 'photoshoot_frame';
  return {
    id: item.id,
    kind,
    name: item.name,
    contentType: item.contentType,
    sizeBytes: item.sizeBytes ?? 0,
    retention: 'permanent',
    expiresAt: item.expiresAt,
    sourceGenerationId: item.sourceRunId,
    metadata: {
      ...(item.subjectPersonaId ? { avatarAssetId: item.subjectPersonaId } : {}),
      ...(item.thumbnailStatus === 'ready' ? { posterUrl: paths.assetContent(item.id, 'thumbnail') } : {}),
    },
    createdAt: item.createdAt,
    updatedAt: item.createdAt,
    url: paths.assetContent(item.id, 'original'),
  };
}
export function runToVideoAssets(run: RunViewResponse): StudioAsset[] {
  const status = runStatusToGenerationStatus(run.status);
  return run.slots
    .filter((slot) => typeof slot.assetId === 'string')
    .map((slot) => ({
      id: slot.assetId as string,
      kind: 'video' as const,
      name: null,
      contentType: 'video/*',
      sizeBytes: 0,
      retention: 'permanent' as const,
      expiresAt: null,
      sourceGenerationId: run.id,
      metadata: {
        avatarAssetId: run.subjectPersonaId,
        generationStatus: status,
      },
      createdAt: run.createdAt,
      updatedAt: run.finishedAt ?? run.createdAt,
      url: paths.assetContent(slot.assetId as string, 'original'),
    }));
}
