import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeCreatePersonaFromUpload } from './create-persona-from-upload';
import { fakeAccountGuards, fakeMediaAssets, inMemoryPersonas } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
const system: Actor = { kind: 'system', name: 'test' };
function setup() {
  const personas = inMemoryPersonas();
  const mediaAssets = fakeMediaAssets();
  const accountGuards = fakeAccountGuards();
  const createPersonaFromUpload = makeCreatePersonaFromUpload({
    uow: immediateUnitOfWork(),
    personas,
    mediaAssets,
    accountGuards,
    clock: fixedClock('2026-09-16T12:00:00Z'),
    ids: sequentialIds(),
  });
  return { createPersonaFromUpload, personas, mediaAssets, accountGuards };
}
function upload() {
  return { bytes: new Uint8Array([1, 2, 3]), contentType: 'image/png', originalFileName: 'me.png' };
}
describe('createPersonaFromUpload', () => {
  it('uploads the photo as a face asset and creates the persona with it as the anchor', async () => {
    const { createPersonaFromUpload, personas, mediaAssets } = setup();
    const persona = await createPersonaFromUpload(user, { name: 'Alex', upload: upload() });
    expect(persona.ownerId).toBe(owner);
    expect(persona.name).toBe('Alex');
    expect(persona.origin).toBe('upload');
    expect(mediaAssets.uploads).toEqual([upload()]);
    expect(persona.anchorAssetId).toBeDefined();
    expect(personas.all()).toEqual([persona]);
  });
  it('checks the account guard before uploading', async () => {
    const { createPersonaFromUpload, mediaAssets, accountGuards } = setup();
    accountGuards.assertMayUploadFaces = async () => {
      throw new Error('blocked');
    };
    await expect(createPersonaFromUpload(user, { name: null, upload: upload() })).rejects.toThrow('blocked');
    expect(mediaAssets.uploads).toHaveLength(0);
  });
  it('refuses a non-user actor', async () => {
    const { createPersonaFromUpload } = setup();
    await expect(createPersonaFromUpload(system, { name: null, upload: upload() })).rejects.toMatchObject({
      code: 'personas.actor_not_user',
    });
  });
});
