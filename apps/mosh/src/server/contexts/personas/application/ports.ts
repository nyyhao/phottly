import type { Page } from '@/server/kernel/application/cursor';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import type { Persona } from '../domain/persona';
import type { PersonaImage } from '../domain/persona-image';
export type PersonaListFilter = {
  readonly cursor?: string;
  readonly limit: number;
};
export interface PersonaRepository {
  insert(tx: Transaction, persona: Persona): Promise<void>;
  findById(id: PersonaId): Promise<Persona | null>;
  findManyOwnedById(ownerId: UserId, ids: readonly PersonaId[]): Promise<readonly Persona[]>;
  save(tx: Transaction, persona: Persona): Promise<void>;
  list(ownerId: UserId, filter: PersonaListFilter): Promise<Page<Persona>>;
}
export interface PersonaImageRepository {
  insert(tx: Transaction, image: PersonaImage): Promise<void>;
  findByPersonaId(personaId: PersonaId): Promise<readonly PersonaImage[]>;
  findById(id: string): Promise<PersonaImage | null>;
  delete(tx: Transaction, id: string): Promise<void>;
}
export type MediaUploadInput = {
  readonly bytes: Uint8Array;
  readonly contentType: string;
  readonly originalFileName: string | null;
};
export interface MediaAssetsPort {
  uploadFace(ownerId: UserId, upload: MediaUploadInput): Promise<AssetId>;
  findUsable(ownerId: UserId, assetIds: readonly AssetId[]): Promise<ReadonlySet<AssetId>>;
  archive(ownerId: UserId, assetId: AssetId): Promise<void>;
}
export interface StudioActivityPort {
  latestActivity(ownerId: UserId, personaIds: readonly PersonaId[]): Promise<ReadonlyMap<PersonaId, Date>>;
}
export interface RunsCleanupPort {
  deleteRunsForPersona(tx: Transaction, ownerId: UserId, personaId: PersonaId): Promise<void>;
}
export interface AccountGuardsPort {
  assertMayUploadFaces(ownerId: UserId): Promise<void>;
}
