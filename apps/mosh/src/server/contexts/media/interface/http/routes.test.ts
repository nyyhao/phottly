import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { createRouteFactory } from '@/server/kernel/interface/http/route';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { mediaErrors } from '../../application/errors';
import { createMediaRoutes, type MediaHttpUseCases } from './routes';
const USER: Actor = { kind: 'user', userId: 'user-1' as UserId, isAdmin: false };
const ADMIN: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const ASSET_ID = '00000000-0000-7000-8000-000000000001' as AssetId;
const SAMPLE_ASSET = {
  id: ASSET_ID,
  ownerId: '11111111-1111-4111-8111-111111111111' as UserId,
  mediaType: 'image' as const,
  origin: 'upload' as const,
  purpose: 'face' as const,
  sourceRunId: null,
  sourceSlotIndex: null,
  derivedFromAssetId: null,
  objectKey: 'assets/user-1/asset.png',
  contentType: 'image/png',
  sizeBytes: 10,
  width: 100,
  height: 100,
  durationMs: null,
  name: null,
  originalFileName: 'a.png',
  thumbnailStatus: 'none' as const,
  expiresAt: null,
  archivedAt: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
};
function fakeUseCases(overrides: Partial<MediaHttpUseCases> = {}): MediaHttpUseCases {
  return {
    uploadAsset: vi.fn(),
    getAsset: vi.fn(),
    listAssets: vi.fn(),
    getDeliveryUrl: vi.fn(),
    renameAsset: vi.fn(),
    archiveAsset: vi.fn(),
    listAdminAssets: vi.fn(),
    ...overrides,
  } as unknown as MediaHttpUseCases;
}
function buildRoutes(actor: Actor | null, useCases: MediaHttpUseCases) {
  const defineRoute = createRouteFactory({ logger: recordingLogger(), resolveActor: async () => actor as never });
  return createMediaRoutes(defineRoute, () => useCases);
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
function formRequest(
  url: string,
  fields: Record<string, string>,
  options: {
    file?: boolean;
    contentLength?: number;
  } = { file: true },
): NextRequest {
  const form = new FormData();
  if (options.file ?? true) form.set('file', new File([new Uint8Array(10)], 'a.png', { type: 'image/png' }));
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  const headers: Record<string, string> = {};
  if (options.contentLength !== undefined) headers['content-length'] = String(options.contentLength);
  return new NextRequest(new URL(url, 'http://localhost'), { method: 'POST', body: form, headers });
}
describe('media http routes', () => {
  describe('uploadAsset', () => {
    it('reads the multipart form and maps the stored asset to the response contract', async () => {
      const useCases = fakeUseCases({
        uploadAsset: vi.fn(async () => SAMPLE_ASSET) as MediaHttpUseCases['uploadAsset'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.uploadAsset(
        formRequest('/api/v1/assets', { purpose: 'face', name: 'Selfie' }),
        {
          params: Promise.resolve({}),
        },
      );
      expect(response.status).toBe(201);
      const body = await response.json();
      expect(body).toMatchObject({ id: ASSET_ID, purpose: 'face', createdAt: '2026-01-01T00:00:00.000Z' });
      expect(body.objectKey).toBeUndefined();
      expect(useCases.uploadAsset).toHaveBeenCalledWith(
        USER,
        expect.objectContaining({
          purpose: 'face',
          name: 'Selfie',
          contentType: 'image/png',
          originalFileName: 'a.png',
        }),
      );
    });
    it('refuses a request with no file', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.uploadAsset(
        formRequest('/api/v1/assets', { purpose: 'face' }, { file: false }),
        {
          params: Promise.resolve({}),
        },
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe('media.file_missing');
    });
    it('refuses a purpose the upload contract does not accept', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.uploadAsset(formRequest('/api/v1/assets', { purpose: 'output' }), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe('kernel.invalid_body');
    });
    it('refuses a body over the size guard before reading the form', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.uploadAsset(
        formRequest('/api/v1/assets', { purpose: 'face' }, { contentLength: 100 * 1024 * 1024 }),
        { params: Promise.resolve({}) },
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe('media.upload_too_large');
    });
  });
  describe('listAssets', () => {
    it('passes cursor, limit and since through as a Date', async () => {
      const useCases = fakeUseCases({
        listAssets: vi.fn(async () => ({ items: [], nextCursor: null })) as MediaHttpUseCases['listAssets'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.listAssets(
        getRequest('/api/v1/assets?cursor=abc&limit=5&since=2026-01-01T00:00:00Z'),
        {
          params: Promise.resolve({}),
        },
      );
      expect(response.status).toBe(200);
      expect(useCases.listAssets).toHaveBeenCalledWith(
        USER,
        expect.objectContaining({ cursor: 'abc', limit: 5, since: new Date('2026-01-01T00:00:00Z') }),
      );
    });
  });
  describe('getAsset', () => {
    it('maps not_found to a 404 envelope', async () => {
      const useCases = fakeUseCases({
        getAsset: vi.fn(async () => {
          throw mediaErrors.assetNotFound();
        }) as MediaHttpUseCases['getAsset'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.getAsset(getRequest(`/api/v1/assets/${ASSET_ID}`), {
        params: Promise.resolve({ assetId: ASSET_ID }),
      });
      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe('media.asset_not_found');
    });
  });
  describe('renameAsset', () => {
    it('refuses an empty name', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.renameAsset(jsonRequest(`/api/v1/assets/${ASSET_ID}`, 'PATCH', { name: '' }), {
        params: Promise.resolve({ assetId: ASSET_ID }),
      });
      expect(response.status).toBe(400);
    });
    it('renames and returns the updated asset', async () => {
      const useCases = fakeUseCases({
        renameAsset: vi.fn(async () => ({
          ...SAMPLE_ASSET,
          name: 'New name',
        })) as MediaHttpUseCases['renameAsset'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.renameAsset(
        jsonRequest(`/api/v1/assets/${ASSET_ID}`, 'PATCH', { name: 'New name' }),
        {
          params: Promise.resolve({ assetId: ASSET_ID }),
        },
      );
      expect(response.status).toBe(200);
      expect((await response.json()).name).toBe('New name');
      expect(useCases.renameAsset).toHaveBeenCalledWith(USER, { assetId: ASSET_ID, name: 'New name' });
    });
  });
  describe('archiveAsset', () => {
    it('archives and returns the asset', async () => {
      const archivedAt = new Date('2026-02-01T00:00:00Z');
      const useCases = fakeUseCases({
        archiveAsset: vi.fn(async () => ({ ...SAMPLE_ASSET, archivedAt })) as MediaHttpUseCases['archiveAsset'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.archiveAsset(jsonRequest(`/api/v1/assets/${ASSET_ID}`, 'DELETE'), {
        params: Promise.resolve({ assetId: ASSET_ID }),
      });
      expect(response.status).toBe(200);
      expect((await response.json()).archivedAt).toBe('2026-02-01T00:00:00.000Z');
    });
  });
  describe('getAssetContent', () => {
    it('redirects to the signed delivery url and passes the variant through', async () => {
      const useCases = fakeUseCases({
        getDeliveryUrl: vi.fn(async () => 'https://cdn.example.com/signed') as MediaHttpUseCases['getDeliveryUrl'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.getAssetContent(
        getRequest(`/api/v1/assets/${ASSET_ID}/content?variant=thumbnail`),
        {
          params: Promise.resolve({ assetId: ASSET_ID }),
        },
      );
      expect(response.status).toBe(302);
      expect(response.headers.get('location')).toBe('https://cdn.example.com/signed');
      expect(response.headers.get('cache-control')).toBe('private, max-age=3600');
      expect(useCases.getDeliveryUrl).toHaveBeenCalledWith(USER, { assetId: ASSET_ID, variant: 'thumbnail' });
    });
  });
  describe('adminArchiveAsset', () => {
    it('refuses a non-admin actor with 403', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.adminArchiveAsset(jsonRequest(`/api/v1/admin/assets/${ASSET_ID}`, 'DELETE'), {
        params: Promise.resolve({ id: ASSET_ID }),
      });
      expect(response.status).toBe(403);
    });
    it('archives the asset for an admin actor', async () => {
      const useCases = fakeUseCases({
        archiveAsset: vi.fn(async () => SAMPLE_ASSET) as MediaHttpUseCases['archiveAsset'],
      });
      const routes = buildRoutes(ADMIN, useCases);
      const response = await routes.adminArchiveAsset(jsonRequest(`/api/v1/admin/assets/${ASSET_ID}`, 'DELETE'), {
        params: Promise.resolve({ id: ASSET_ID }),
      });
      expect(response.status).toBe(200);
      expect(useCases.archiveAsset).toHaveBeenCalledWith(ADMIN, ASSET_ID);
    });
  });
  describe('adminListAssets', () => {
    it('refuses a non-admin actor with 403', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.adminListAssets(getRequest('/api/v1/admin/assets'), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(403);
    });
    it('passes owner, media type and origin filters through', async () => {
      const useCases = fakeUseCases({
        listAdminAssets: vi.fn(async () => ({
          items: [SAMPLE_ASSET],
          nextCursor: null,
        })) as MediaHttpUseCases['listAdminAssets'],
      });
      const routes = buildRoutes(ADMIN, useCases);
      const response = await routes.adminListAssets(
        getRequest(`/api/v1/admin/assets?ownerId=${SAMPLE_ASSET.ownerId}&mediaType=image&origin=upload&limit=5`),
        { params: Promise.resolve({}) },
      );
      expect(response.status).toBe(200);
      expect((await response.json()).items).toHaveLength(1);
      expect(useCases.listAdminAssets).toHaveBeenCalledWith(
        ADMIN,
        expect.objectContaining({ ownerId: SAMPLE_ASSET.ownerId, mediaType: 'image', origin: 'upload', limit: 5 }),
      );
    });
  });
});
