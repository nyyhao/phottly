import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { createRouteFactory } from '@/server/kernel/interface/http/route';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { personasErrors } from '../../application/errors';
import { createPersonasRoutes, type PersonasHttpUseCases } from './routes';
const USER: Actor = { kind: 'user', userId: 'user-1' as UserId, isAdmin: false };
const PERSONA_ID = '00000000-0000-7000-8000-000000000001' as PersonaId;
const ANCHOR_ASSET_ID = '00000000-0000-7000-8000-000000000002' as AssetId;
const IMAGE_ID = '00000000-0000-7000-8000-000000000003';
const SAMPLE_PERSONA = {
  id: PERSONA_ID,
  ownerId: 'user-1' as UserId,
  name: 'Jamie',
  anchorAssetId: ANCHOR_ASSET_ID,
  thumbnailAssetId: null,
  origin: 'upload' as const,
  archivedAt: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
};
const SAMPLE_IMAGE = {
  id: IMAGE_ID,
  personaId: PERSONA_ID,
  assetId: ANCHOR_ASSET_ID,
  role: 'reference' as const,
  angleSlot: null,
  position: 0,
  createdAt: new Date('2026-01-01T00:00:00Z'),
};
function fakeUseCases(overrides: Partial<PersonasHttpUseCases> = {}): PersonasHttpUseCases {
  return {
    listPersonas: vi.fn(),
    createPersonaFromUpload: vi.fn(),
    getPersona: vi.fn(),
    renamePersona: vi.fn(),
    setPersonaThumbnail: vi.fn(),
    archivePersona: vi.fn(),
    listPersonaImages: vi.fn(),
    addReferenceImage: vi.fn(),
    setIdentityAngle: vi.fn(),
    removePersonaImage: vi.fn(),
    ...overrides,
  } as unknown as PersonasHttpUseCases;
}
function buildRoutes(actor: Actor | null, useCases: PersonasHttpUseCases) {
  const defineRoute = createRouteFactory({ logger: recordingLogger(), resolveActor: async () => actor as never });
  return createPersonasRoutes(defineRoute, () => useCases);
}
function getRequest(url: string): NextRequest {
  return new NextRequest(new URL(url, 'http://localhost'));
}
function jsonRequest(url: string, method: string, body?: unknown): NextRequest {
  return new NextRequest(new URL(url, 'http://localhost'), {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
function formRequest(url: string, fields: Record<string, string>, withFile = true): NextRequest {
  const form = new FormData();
  if (withFile) form.set('file', new File([new Uint8Array(10)], 'face.png', { type: 'image/png' }));
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return new NextRequest(new URL(url, 'http://localhost'), { method: 'POST', body: form });
}
describe('personas http routes', () => {
  describe('listPersonas', () => {
    it('passes the cursor and limit through', async () => {
      const useCases = fakeUseCases({
        listPersonas: vi.fn(async () => ({ items: [], nextCursor: null })) as PersonasHttpUseCases['listPersonas'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.listPersonas(getRequest('/api/v1/personas?cursor=abc&limit=5'), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(200);
      expect(useCases.listPersonas).toHaveBeenCalledWith(
        USER,
        expect.objectContaining({ cursor: 'abc', limit: 5 }),
      );
    });
  });
  describe('createPersonaFromUpload', () => {
    it('reads the multipart form and returns the created persona', async () => {
      const useCases = fakeUseCases({
        createPersonaFromUpload: vi.fn(
          async () => SAMPLE_PERSONA,
        ) as PersonasHttpUseCases['createPersonaFromUpload'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.createPersonaFromUpload(formRequest('/api/v1/personas', { name: 'Jamie' }), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(201);
      expect((await response.json()).id).toBe(PERSONA_ID);
      expect(useCases.createPersonaFromUpload).toHaveBeenCalledWith(
        USER,
        expect.objectContaining({ name: 'Jamie', upload: expect.objectContaining({ contentType: 'image/png' }) }),
      );
    });
    it('refuses a request with no file', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.createPersonaFromUpload(formRequest('/api/v1/personas', {}, false), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe('personas.file_missing');
    });
  });
  describe('getPersona', () => {
    it('maps not_found to a 404 envelope', async () => {
      const useCases = fakeUseCases({
        getPersona: vi.fn(async () => {
          throw personasErrors.personaNotFound();
        }) as PersonasHttpUseCases['getPersona'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.getPersona(getRequest(`/api/v1/personas/${PERSONA_ID}`), {
        params: Promise.resolve({ personaId: PERSONA_ID }),
      });
      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe('personas.persona_not_found');
    });
  });
  describe('updatePersona', () => {
    it('refuses a body with neither name nor thumbnailAssetId', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.updatePersona(jsonRequest(`/api/v1/personas/${PERSONA_ID}`, 'PATCH', {}), {
        params: Promise.resolve({ personaId: PERSONA_ID }),
      });
      expect(response.status).toBe(400);
    });
    it('renames when only name is present', async () => {
      const useCases = fakeUseCases({
        renamePersona: vi.fn(async () => ({
          ...SAMPLE_PERSONA,
          name: 'Renamed',
        })) as PersonasHttpUseCases['renamePersona'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.updatePersona(
        jsonRequest(`/api/v1/personas/${PERSONA_ID}`, 'PATCH', { name: 'Renamed' }),
        {
          params: Promise.resolve({ personaId: PERSONA_ID }),
        },
      );
      expect(response.status).toBe(200);
      expect((await response.json()).name).toBe('Renamed');
      expect(useCases.renamePersona).toHaveBeenCalledWith(USER, { personaId: PERSONA_ID, name: 'Renamed' });
      expect(useCases.setPersonaThumbnail).not.toHaveBeenCalled();
    });
    it('sets the thumbnail when only thumbnailAssetId is present', async () => {
      const useCases = fakeUseCases({
        setPersonaThumbnail: vi.fn(async () => ({
          ...SAMPLE_PERSONA,
          thumbnailAssetId: ANCHOR_ASSET_ID,
        })) as PersonasHttpUseCases['setPersonaThumbnail'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.updatePersona(
        jsonRequest(`/api/v1/personas/${PERSONA_ID}`, 'PATCH', { thumbnailAssetId: ANCHOR_ASSET_ID }),
        { params: Promise.resolve({ personaId: PERSONA_ID }) },
      );
      expect(response.status).toBe(200);
      expect(useCases.setPersonaThumbnail).toHaveBeenCalledWith(USER, {
        personaId: PERSONA_ID,
        assetId: ANCHOR_ASSET_ID,
      });
      expect(useCases.renamePersona).not.toHaveBeenCalled();
    });
  });
  describe('archivePersona', () => {
    it('defaults deleteStudioRuns to false and passes true through when set', async () => {
      const useCases = fakeUseCases({
        archivePersona: vi.fn(async () => ({
          ...SAMPLE_PERSONA,
          archivedAt: new Date('2026-02-01T00:00:00Z'),
        })) as PersonasHttpUseCases['archivePersona'],
      });
      const routes = buildRoutes(USER, useCases);
      await routes.archivePersona(jsonRequest(`/api/v1/personas/${PERSONA_ID}`, 'DELETE'), {
        params: Promise.resolve({ personaId: PERSONA_ID }),
      });
      expect(useCases.archivePersona).toHaveBeenCalledWith(USER, {
        personaId: PERSONA_ID,
        deleteStudioRuns: false,
      });
      await routes.archivePersona(jsonRequest(`/api/v1/personas/${PERSONA_ID}?deleteStudioRuns=true`, 'DELETE'), {
        params: Promise.resolve({ personaId: PERSONA_ID }),
      });
      expect(useCases.archivePersona).toHaveBeenLastCalledWith(USER, {
        personaId: PERSONA_ID,
        deleteStudioRuns: true,
      });
    });
  });
  describe('listPersonaImages', () => {
    it('returns the persona’s images', async () => {
      const useCases = fakeUseCases({
        listPersonaImages: vi.fn(async () => [SAMPLE_IMAGE]) as PersonasHttpUseCases['listPersonaImages'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.listPersonaImages(getRequest(`/api/v1/personas/${PERSONA_ID}/images`), {
        params: Promise.resolve({ personaId: PERSONA_ID }),
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual([
        expect.objectContaining({ id: IMAGE_ID, personaId: PERSONA_ID, role: 'reference' }),
      ]);
      expect(useCases.listPersonaImages).toHaveBeenCalledWith(USER, PERSONA_ID);
    });
  });
  describe('addPersonaImage', () => {
    it('adds a reference image when role is reference', async () => {
      const useCases = fakeUseCases({
        addReferenceImage: vi.fn(async () => SAMPLE_IMAGE) as PersonasHttpUseCases['addReferenceImage'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.addPersonaImage(
        formRequest(`/api/v1/personas/${PERSONA_ID}/images`, { role: 'reference' }),
        {
          params: Promise.resolve({ personaId: PERSONA_ID }),
        },
      );
      expect(response.status).toBe(201);
      expect(useCases.addReferenceImage).toHaveBeenCalledWith(
        USER,
        expect.objectContaining({ personaId: PERSONA_ID }),
      );
    });
    it('sets an identity angle when role is angle', async () => {
      const useCases = fakeUseCases({
        setIdentityAngle: vi.fn(async () => ({
          ...SAMPLE_IMAGE,
          role: 'angle',
          angleSlot: 'front',
        })) as PersonasHttpUseCases['setIdentityAngle'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.addPersonaImage(
        formRequest(`/api/v1/personas/${PERSONA_ID}/images`, { role: 'angle', angleSlot: 'front' }),
        { params: Promise.resolve({ personaId: PERSONA_ID }) },
      );
      expect(response.status).toBe(201);
      expect(useCases.setIdentityAngle).toHaveBeenCalledWith(
        USER,
        expect.objectContaining({ personaId: PERSONA_ID, angleSlot: 'front' }),
      );
    });
    it('refuses an angle upload with no angleSlot', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.addPersonaImage(
        formRequest(`/api/v1/personas/${PERSONA_ID}/images`, { role: 'angle' }),
        {
          params: Promise.resolve({ personaId: PERSONA_ID }),
        },
      );
      expect(response.status).toBe(400);
    });
  });
  describe('removePersonaImage', () => {
    it('removes the image and returns 204', async () => {
      const useCases = fakeUseCases({
        removePersonaImage: vi.fn(async () => undefined) as PersonasHttpUseCases['removePersonaImage'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.removePersonaImage(
        jsonRequest(`/api/v1/personas/${PERSONA_ID}/images/${IMAGE_ID}`, 'DELETE'),
        { params: Promise.resolve({ personaId: PERSONA_ID, imageId: IMAGE_ID }) },
      );
      expect(response.status).toBe(204);
      expect(useCases.removePersonaImage).toHaveBeenCalledWith(USER, { personaId: PERSONA_ID, imageId: IMAGE_ID });
    });
  });
});
