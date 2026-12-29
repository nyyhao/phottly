import { randomUUID } from 'node:crypto';
import { decodeCursor, encodeCursor, type Cursor, type Page } from '@/server/kernel/application/cursor';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { Persona } from '../../domain/persona';
import type { PersonaImage } from '../../domain/persona-image';
import type {
  AccountGuardsPort,
  MediaAssetsPort,
  MediaUploadInput,
  PersonaImageRepository,
  PersonaListFilter,
  PersonaRepository,
  RunsCleanupPort,
  StudioActivityPort,
} from '../ports';
export function inMemoryPersonas(): PersonaRepository & {
  all(): readonly Persona[];
} {
  const byId = new Map<PersonaId, Persona>();
  return {
    all: () => [...byId.values()],
    insert: async (_tx: Transaction, persona: Persona) => {
      byId.set(persona.id, persona);
    },
    findById: async (id: PersonaId) => byId.get(id) ?? null,
    findManyOwnedById: async (ownerId: UserId, ids: readonly PersonaId[]) =>
      [...byId.values()].filter((persona) => persona.ownerId === ownerId && ids.includes(persona.id)),
    save: async (_tx: Transaction, persona: Persona) => {
      byId.set(persona.id, persona);
    },
    list: async (ownerId: UserId, filter: PersonaListFilter): Promise<Page<Persona>> => {
      const matching = [...byId.values()]
        .filter((persona) => persona.ownerId === ownerId && persona.archivedAt === null)
        .sort(compareNewestFirst);
      return paginate(matching, filter);
    },
  };
}
export function inMemoryPersonaImages(): PersonaImageRepository & {
  all(): readonly PersonaImage[];
} {
  const byId = new Map<string, PersonaImage>();
  return {
    all: () => [...byId.values()],
    insert: async (_tx: Transaction, image: PersonaImage) => {
      if (image.angleSlot !== null) {
        const taken = [...byId.values()].some(
          (existing) => existing.personaId === image.personaId && existing.angleSlot === image.angleSlot,
        );
        if (taken) {
          throw new AppError('conflict', 'personas.angle_slot_filled', 'That angle slot is already filled.', {
            details: { slot: image.angleSlot },
          });
        }
      }
      byId.set(image.id, image);
    },
    findByPersonaId: async (personaId: PersonaId) =>
      [...byId.values()].filter((image) => image.personaId === personaId),
    findById: async (id: string) => byId.get(id) ?? null,
    delete: async (_tx: Transaction, id: string) => {
      byId.delete(id);
    },
  };
}
export function fakeMediaAssets(
  options: {
    usable?: ReadonlySet<AssetId>;
  } = {},
): MediaAssetsPort & {
  uploads: MediaUploadInput[];
  archived: AssetId[];
} {
  const uploads: MediaUploadInput[] = [];
  const archived: AssetId[] = [];
  const usable = new Set(options.usable ?? []);
  return {
    uploads,
    archived,
    uploadFace: async (_ownerId: UserId, upload: MediaUploadInput) => {
      uploads.push(upload);
      const id = randomUUID() as AssetId;
      usable.add(id);
      return id;
    },
    findUsable: async (_ownerId: UserId, assetIds: readonly AssetId[]) =>
      new Set(assetIds.filter((id) => usable.has(id))),
    archive: async (_ownerId: UserId, assetId: AssetId) => {
      usable.delete(assetId);
      archived.push(assetId);
    },
  };
}
export function fakeStudioActivity(seed: ReadonlyMap<PersonaId, Date> = new Map()): StudioActivityPort {
  return {
    latestActivity: async (_ownerId: UserId, personaIds: readonly PersonaId[]) => {
      const result = new Map<PersonaId, Date>();
      for (const id of personaIds) {
        const at = seed.get(id);
        if (at) result.set(id, at);
      }
      return result;
    },
  };
}
export function fakeRunsCleanup(): RunsCleanupPort & {
  deletedFor: PersonaId[];
} {
  const deletedFor: PersonaId[] = [];
  return {
    deletedFor,
    deleteRunsForPersona: async (_tx: Transaction, _ownerId: UserId, personaId: PersonaId) => {
      deletedFor.push(personaId);
    },
  };
}
export function fakeAccountGuards(
  options: {
    blocked?: boolean;
  } = {},
): AccountGuardsPort & {
  checks: UserId[];
} {
  const checks: UserId[] = [];
  return {
    checks,
    assertMayUploadFaces: async (ownerId: UserId) => {
      checks.push(ownerId);
      if (options.blocked) {
        throw new AppError(
          'forbidden',
          'accounts.ai_consent_required',
          'AI data-processing consent is required first.',
        );
      }
    },
  };
}
function compareNewestFirst(a: Persona, b: Persona): number {
  const byTime = b.createdAt.getTime() - a.createdAt.getTime();
  if (byTime !== 0) return byTime;
  return a.id > b.id ? -1 : a.id < b.id ? 1 : 0;
}
function isAfterCursor(candidate: Persona, cursor: Cursor): boolean {
  const cursorTime = new Date(cursor.createdAt).getTime();
  const time = candidate.createdAt.getTime();
  if (time !== cursorTime) return time < cursorTime;
  return candidate.id < cursor.id;
}
function paginate(
  sorted: readonly Persona[],
  page: {
    cursor?: string;
    limit: number;
  },
): Page<Persona> {
  const eligible = page.cursor ? sorted.filter((item) => isAfterCursor(item, decodeCursor(page.cursor!))) : sorted;
  const items = eligible.slice(0, page.limit);
  const last = items.at(-1);
  const nextCursor =
    eligible.length > page.limit && last
      ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id })
      : null;
  return { items, nextCursor };
}
