import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { createPersona } from '../domain/persona';
import { createReferenceImage } from '../domain/persona-image';
import { makeArchivePersona } from './archive-persona';
import { fakeMediaAssets, fakeRunsCleanup, inMemoryPersonaImages, inMemoryPersonas } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const personaId = '22222222-2222-4222-8222-222222222222' as PersonaId;
const anchorAssetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const referenceAssetId = '44444444-4444-4444-8444-444444444444' as AssetId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
async function setup() {
  const personas = inMemoryPersonas();
  const personaImages = inMemoryPersonaImages();
  const mediaAssets = fakeMediaAssets();
  const runsCleanup = fakeRunsCleanup();
  await personas.insert(
    tx,
    createPersona({ id: personaId, ownerId: owner, name: null, anchorAssetId, origin: 'upload', createdAt: now }),
  );
  await personaImages.insert(
    tx,
    createReferenceImage({ id: 'img-1', personaId, assetId: referenceAssetId, position: 0, createdAt: now }),
  );
  const archivePersona = makeArchivePersona({
    uow: immediateUnitOfWork(),
    personas,
    personaImages,
    mediaAssets,
    runsCleanup,
    clock: fixedClock(now),
  });
  return { archivePersona, personas, mediaAssets, runsCleanup };
}
describe('archivePersona', () => {
  it('archives the persona and releases the anchor and every image', async () => {
    const { archivePersona, personas, mediaAssets } = await setup();
    const archived = await archivePersona(user, { personaId, deleteStudioRuns: false });
    expect(archived.archivedAt).toEqual(now);
    expect((await personas.findById(personaId))!.archivedAt).toEqual(now);
    expect(mediaAssets.archived.sort()).toEqual([anchorAssetId, referenceAssetId].sort());
  });
  it('deletes studio runs only when asked', async () => {
    const { archivePersona, runsCleanup } = await setup();
    await archivePersona(user, { personaId, deleteStudioRuns: true });
    expect(runsCleanup.deletedFor).toEqual([personaId]);
  });
  it('does not delete studio runs when not asked', async () => {
    const { archivePersona, runsCleanup } = await setup();
    await archivePersona(user, { personaId, deleteStudioRuns: false });
    expect(runsCleanup.deletedFor).toEqual([]);
  });
  it('is idempotent: archiving an archived persona does not move its clock or re-release assets', async () => {
    const { archivePersona, mediaAssets } = await setup();
    await archivePersona(user, { personaId, deleteStudioRuns: false });
    mediaAssets.archived.length = 0;
    const second = await archivePersona(user, { personaId, deleteStudioRuns: false });
    expect(second.archivedAt).toEqual(now);
    expect(mediaAssets.archived).toEqual([]);
  });
  it('refuses a missing or someone else’s persona', async () => {
    const personas = inMemoryPersonas();
    const archivePersona = makeArchivePersona({
      uow: immediateUnitOfWork(),
      personas,
      personaImages: inMemoryPersonaImages(),
      mediaAssets: fakeMediaAssets(),
      runsCleanup: fakeRunsCleanup(),
      clock: fixedClock(now),
    });
    await expect(archivePersona(user, { personaId, deleteStudioRuns: false })).rejects.toMatchObject({
      code: 'personas.persona_not_found',
    });
  });
});
