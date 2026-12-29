import { describe, expect, it, vi } from 'vitest';
import type { AccountSummary, ProfileRecord } from '@/server/contexts/accounts';
import type { SubscriptionSummary } from '@/server/contexts/billing';
import type { Report, Suspension } from '@/server/contexts/moderation';
import { testRequest, testRouteContext, testRouteFactory } from '@/server/kernel/interface/http/testing';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import { createAdminRoutes, type AdminAppDeps } from './admin';
const ADMIN_ID = '00000000-0000-4000-8000-000000000001' as UserId;
const MEMBER_ID = '00000000-0000-4000-8000-000000000002' as UserId;
const ASSET_ID = '00000000-0000-4000-8000-000000000003' as AssetId;
const RUN_ID = '00000000-0000-4000-8000-000000000004' as RunId;
const admin: Actor = { kind: 'user', userId: ADMIN_ID, isAdmin: true };
const member: Actor = { kind: 'user', userId: MEMBER_ID, isAdmin: false };
const now = new Date('2026-01-01T00:00:00.000Z');
const sampleProfile: ProfileRecord = {
  userId: MEMBER_ID,
  audience: 'woman',
  audienceSetAt: null,
  onboardedAt: now,
  createdAt: now,
  updatedAt: now,
};
const noSubscription: SubscriptionSummary = { hasActiveSubscription: false };
const sampleSuspension: Suspension = {
  id: 'suspension-1',
  userId: MEMBER_ID,
  kind: 'temporary',
  reason: 'spam',
  promptExcerpt: null,
  startsAt: now,
  endsAt: new Date('2026-02-01T00:00:00.000Z'),
  liftedAt: null,
  liftedBy: null,
  createdBy: ADMIN_ID,
  createdAt: now,
};
const sampleAccountSummary: AccountSummary = {
  userId: MEMBER_ID,
  audience: 'woman',
  audienceSetAt: null,
  onboarded: true,
  onboardedAt: now,
  consents: {
    terms: { decision: 'granted', version: '1', providers: [], dataCategories: [], decidedAt: now },
    ai_data_processing: {
      decision: 'never_decided',
      version: null,
      providers: [],
      dataCategories: [],
      decidedAt: null,
    },
  },
  age: { method: 'birth_date', birthDateOnFile: true, verifiedAt: now, meetsMinimumAge: true },
  preferences: {
    emailGenerationComplete: true,
    productUpdates: false,
    saveUploadedSelfies: true,
    defaultAspectRatio: '3:4',
    haptics: true,
    reduceMotion: false,
    hideFailedGenerations: false,
    studioTourSeenAt: null,
  },
  teaser: { claimed: false, claimedAt: null, runId: null },
};
const sampleReport: Report = {
  id: 'report-1',
  reporterUserId: MEMBER_ID,
  target: { runId: RUN_ID, slotIndex: 0, assetId: ASSET_ID },
  reason: 'artifacts',
  details: 'warped hand',
  status: 'pending',
  refundCredits: null,
  refundEntryId: null,
  resolutionNote: null,
  resolvedBy: null,
  resolvedAt: null,
  createdAt: now,
};
const sampleRunView = {
  id: RUN_ID,
  mode: 'posts',
  surface: 'studio',
  subjectPersonaId: null,
  status: 'completed',
  stage: null,
  requestedOutputs: 3,
  deliveredCount: 3,
  chargedCredits: 265,
  refundedCredits: 0,
  failure: null,
  createdAt: now,
  startedAt: now,
  finishedAt: now,
  cancelledAt: null,
  slots: [
    {
      index: 0,
      status: 'delivered',
      title: 'Mirror selfie',
      failureCode: null,
      assetId: ASSET_ID,
      deliveryUrl: 'https://signed.example/slot-0',
    },
  ],
};
const sampleQueueEntry = {
  id: RUN_ID,
  ownerId: MEMBER_ID,
  mode: 'posts' as const,
  surface: 'studio' as const,
  status: 'completed' as const,
  stage: null,
  requestedOutputs: 3,
  deliveredCount: 3,
  chargedCredits: 265,
  model: 'gpt-image-2' as const,
  prompt: 'a mirror selfie',
  failure: null,
  createdAt: now,
  startedAt: now,
  finishedAt: now,
};
const sampleAsset = {
  id: ASSET_ID,
  ownerId: MEMBER_ID,
  mediaType: 'image' as const,
  origin: 'generation' as const,
  purpose: 'output' as const,
  sourceRunId: RUN_ID,
  sourceSlotIndex: 0,
  derivedFromAssetId: null,
  objectKey: 'users/member/assets/asset-1.webp',
  contentType: 'image/webp',
  sizeBytes: 1024,
  width: 1024,
  height: 1536,
  durationMs: null,
  name: 'Mirror selfie',
  originalFileName: null,
  thumbnailStatus: 'ready' as const,
  expiresAt: null,
  archivedAt: null,
  createdAt: now,
};
const sampleLedgerEntry = {
  id: 'ledger-1' as LedgerEntryId,
  userId: MEMBER_ID,
  delta: -265,
  balanceAfter: 735,
  reason: 'generation_charge' as const,
  reference: null,
  idempotencyKey: 'idem-1',
  note: 'posts run',
  actorUserId: null,
  createdAt: now,
};
function build(actor: Actor | null, overrides: Partial<AdminAppDeps> = {}) {
  const appDeps: AdminAppDeps = {
    accounts: {
      listAccounts: vi.fn(async () => ({ items: [sampleProfile], nextCursor: null })),
      getAccountSummary: vi.fn(async () => sampleAccountSummary),
      countAccounts: vi.fn(async () => 42),
    } as unknown as AdminAppDeps['accounts'],
    identity: {
      getAccountEmail: vi.fn(async () => 'member@example.com'),
      getAccountCreatedAt: vi.fn(async () => now),
      getRole: vi.fn(async () => 'member' as const),
      findAccountByEmail: vi.fn(async () => MEMBER_ID as UserId | null),
      searchAccountsByEmail: vi.fn(async () => [MEMBER_ID] as UserId[]),
    } as unknown as AdminAppDeps['identity'],
    billing: {
      getSubscriptionSummary: vi.fn(async () => noSubscription),
    } as unknown as AdminAppDeps['billing'],
    credits: {
      getBalance: vi.fn(async () => 100),
      listLedger: vi.fn(async () => ({ items: [sampleLedgerEntry], nextCursor: null })),
    } as unknown as AdminAppDeps['credits'],
    media: {
      getStorageStats: vi.fn(async () => ({ count: 5, totalBytes: 1000 })),
      getStorageReconciliation: vi.fn(async () => ({ items: [], nextCursor: null })),
      getAsset: vi.fn(async () => ({
        id: ASSET_ID,
        ownerId: MEMBER_ID,
        origin: 'generation',
        mediaType: 'image',
      })),
      getDeliveryUrl: vi.fn(async () => 'https://signed.example/asset'),
      getOwnerAssetCounts: vi.fn(
        async () =>
          new Map<string, number>([
            ['generation', 10],
            ['face', 2],
            ['reference', 3],
          ]),
      ),
      listAdminAssets: vi.fn(async () => ({ items: [sampleAsset], nextCursor: null })),
      countAdminAssets: vi.fn(async () => 7),
      getBucketReconciliation: vi.fn(async () => ({
        objects: [
          {
            key: `assets/${MEMBER_ID}/${ASSET_ID}.png`,
            sizeBytes: 1024,
            lastModified: new Date('2026-09-01T00:00:00Z'),
            prefix: 'assets',
            ownerId: MEMBER_ID,
            status: 'tracked',
          },
          {
            key: 'odd-thing/blob.bin',
            sizeBytes: 8,
            lastModified: new Date('2026-09-02T00:00:00Z'),
            prefix: 'odd-thing',
            ownerId: null,
            status: 'odd',
          },
        ],
        missingInBucket: [{ objectKey: `assets/${MEMBER_ID}/gone.png`, ownerId: MEMBER_ID }],
        summary: {
          totalObjects: 2,
          totalBytes: 1032,
          byStatus: { tracked: 1, archived_present: 0, orphan: 0, thumbnail: 0, temp: 0, known: 0, odd: 1 },
          byPrefix: { assets: 1, 'odd-thing': 1 },
          missingInBucket: 1,
          truncated: false,
        },
      })),
      presignObjectKey: vi.fn(async (_actor: unknown, key: string) => `https://signed.example/${key}`),
    } as unknown as AdminAppDeps['media'],
    generation: {
      getSlotPrompt: vi.fn(async () => null),
      getRun: vi.fn(async () => sampleRunView),
      countOwnerRuns: vi.fn(async () => 7),
      countQueueRuns: vi.fn(async () => 3),
      listQueue: vi.fn(async () => ({ items: [sampleQueueEntry], nextCursor: null })),
    } as unknown as AdminAppDeps['generation'],
    moderation: {
      getModerationStatus: vi.fn(async () => ({ suspension: null })),
      listReports: vi.fn(async () => ({ items: [sampleReport], nextCursor: null })),
    } as unknown as AdminAppDeps['moderation'],
    ...overrides,
  };
  const routes = createAdminRoutes(
    testRouteFactory({
      actor: actor as Extract<
        Actor,
        {
          kind: 'user';
        }
      > | null,
    }),
    () => appDeps,
  );
  return { routes, appDeps };
}
describe('createAdminRoutes', () => {
  describe('listUsers', () => {
    it('refuses a non-admin actor with 403', async () => {
      const { routes } = build(member);
      const response = await routes.listUsers(testRequest(), testRouteContext());
      expect(response.status).toBe(403);
    });
    it('joins identity, billing and credits onto the account roster', async () => {
      const { routes } = build(admin);
      const response = await routes.listUsers(testRequest(), testRouteContext());
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.items).toEqual([
        expect.objectContaining({
          userId: MEMBER_ID,
          email: 'member@example.com',
          role: 'member',
          creditBalance: 100,
          subscription: { hasActiveSubscription: false },
          suspension: null,
        }),
      ]);
      expect(body.total).toBe(42);
    });
    it('carries the live suspension on each roster row', async () => {
      const { routes } = build(admin, {
        moderation: {
          getModerationStatus: vi.fn(async () => ({ suspension: sampleSuspension })),
        } as unknown as AdminAppDeps['moderation'],
      });
      const response = await routes.listUsers(testRequest(), testRouteContext());
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.items[0].suspension).toMatchObject({
        id: 'suspension-1',
        kind: 'temporary',
        endsAt: '2026-02-01T00:00:00.000Z',
      });
    });
    it('?email= resolves through identity and returns a single-item page', async () => {
      const { routes, appDeps } = build(admin);
      const request = testRequest({ url: 'http://localhost/api/v1/admin/users?email=Member%40Example.com' });
      const response = await routes.listUsers(request, testRouteContext());
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(appDeps.identity.findAccountByEmail).toHaveBeenCalledWith(admin, 'Member@Example.com');
      expect(body.items).toHaveLength(1);
      expect(body.items[0].userId).toBe(MEMBER_ID);
      expect(body.nextCursor).toBeNull();
      expect(body.total).toBe(1);
      expect(appDeps.accounts.listAccounts).not.toHaveBeenCalled();
    });
    it('?email= with no identity match returns an empty page', async () => {
      const { routes, appDeps } = build(admin, {
        identity: {
          ...build(admin).appDeps.identity,
          findAccountByEmail: vi.fn(async () => null),
        } as unknown as AdminAppDeps['identity'],
      });
      const response = await routes.listUsers(
        testRequest({ url: 'http://localhost/api/v1/admin/users?email=ghost%40example.com' }),
        testRouteContext(),
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ items: [], nextCursor: null, total: 0 });
      expect(appDeps.accounts.listAccounts).not.toHaveBeenCalled();
    });
    it('?userId= resolves the account directly and wins over ?email=', async () => {
      const { routes, appDeps } = build(admin);
      const response = await routes.listUsers(
        testRequest({
          url: `http://localhost/api/v1/admin/users?userId=${MEMBER_ID}&email=ignored%40example.com`,
        }),
        testRouteContext(),
      );
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(appDeps.identity.findAccountByEmail).not.toHaveBeenCalled();
      expect(body.items).toHaveLength(1);
      expect(body.items[0].userId).toBe(MEMBER_ID);
    });
  });
  describe('getUser', () => {
    it('returns the full cross-context detail for an admin', async () => {
      const { routes } = build(admin);
      const response = await routes.getUser(testRequest(), testRouteContext({ id: MEMBER_ID }));
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body).toMatchObject({
        userId: MEMBER_ID,
        email: 'member@example.com',
        role: 'member',
        creditBalance: 100,
      });
      expect(body.account.userId).toBe(MEMBER_ID);
      expect(body.suspension).toBeNull();
      expect(body.counts).toEqual({ jobs: 7, assets: 15, uploads: 2, references: 3 });
      expect(body.recentJobs).toEqual([
        expect.objectContaining({
          id: RUN_ID,
          mode: 'posts',
          model: 'gpt-image-2',
          prompt: 'a mirror selfie',
          chargedCredits: 265,
        }),
      ]);
      expect(body.recentTransactions).toEqual([
        {
          id: 'ledger-1',
          transactionType: 'generation_charge',
          amount: -265,
          description: 'posts run',
          createdAt: now.toISOString(),
        },
      ]);
    });
    it('exposes the active suspension for the drawer actions', async () => {
      const { routes } = build(admin, {
        moderation: {
          getModerationStatus: vi.fn(async () => ({ suspension: sampleSuspension })),
        } as unknown as AdminAppDeps['moderation'],
      });
      const response = await routes.getUser(testRequest(), testRouteContext({ id: MEMBER_ID }));
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.suspension).toMatchObject({ id: 'suspension-1', kind: 'temporary' });
    });
    it('refuses an anonymous caller with 401', async () => {
      const { routes } = build(null);
      const response = await routes.getUser(testRequest(), testRouteContext({ id: MEMBER_ID }));
      expect(response.status).toBe(401);
    });
  });
  describe('getStats', () => {
    it('combines accounts and media totals', async () => {
      const { routes } = build(admin);
      const response = await routes.getStats(testRequest(), testRouteContext());
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        accounts: { total: 42 },
        media: { totalAssets: 5, totalStorageBytes: 1000 },
      });
    });
  });
  describe('getStorageReconciliation', () => {
    it('delegates to media', async () => {
      const { routes, appDeps } = build(admin);
      const response = await routes.getStorageReconciliation(testRequest(), testRouteContext());
      expect(response.status).toBe(200);
      expect(appDeps.media.getStorageReconciliation).toHaveBeenCalled();
    });
  });
  describe('getAssetPrompt', () => {
    it('refuses a non-admin actor with 403', async () => {
      const { routes } = build(member);
      const response = await routes.getAssetPrompt(testRequest(), testRouteContext({ id: ASSET_ID }));
      expect(response.status).toBe(403);
    });
    it('composes media and generation into one response, with nulls when no slot names the asset', async () => {
      const { routes, appDeps } = build(admin);
      const response = await routes.getAssetPrompt(testRequest(), testRouteContext({ id: ASSET_ID }));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        assetId: ASSET_ID,
        ownerId: MEMBER_ID,
        origin: 'generation',
        runId: null,
        mode: null,
        model: null,
        prompt: null,
        jobPrompt: null,
      });
      expect(appDeps.media.getAsset).toHaveBeenCalledWith(admin, ASSET_ID);
      expect(appDeps.generation.getSlotPrompt).toHaveBeenCalledWith(admin, ASSET_ID);
    });
    it('includes the run slot fields when generation finds one', async () => {
      const runId = '00000000-0000-4000-8000-000000000004' as RunId;
      const { routes } = build(admin, {
        generation: {
          getSlotPrompt: vi.fn(async () => ({ runId, mode: 'posts', model: 'nano-banana-2', prompt: 'a scene' })),
        } as unknown as AdminAppDeps['generation'],
      });
      const response = await routes.getAssetPrompt(testRequest(), testRouteContext({ id: ASSET_ID }));
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        runId,
        mode: 'posts',
        model: 'nano-banana-2',
        prompt: 'a scene',
      });
    });
  });
  describe('listAdminReports', () => {
    it('refuses a non-admin actor with 403', async () => {
      const { routes } = build(member);
      const response = await routes.listAdminReports(testRequest(), testRouteContext());
      expect(response.status).toBe(403);
    });
    it('joins reporter email, run, slot and asset facts onto each report', async () => {
      const { routes, appDeps } = build(admin, {
        generation: {
          getSlotPrompt: vi.fn(async () => ({
            runId: RUN_ID,
            mode: 'posts',
            model: 'nano-banana-2',
            prompt: 'a scene',
          })),
          getRun: vi.fn(async () => sampleRunView),
        } as unknown as AdminAppDeps['generation'],
      });
      const response = await routes.listAdminReports(
        testRequest({ url: 'http://localhost/api/v1/admin/reports?status=pending&limit=30' }),
        testRouteContext(),
      );
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(appDeps.moderation.listReports).toHaveBeenCalledWith(admin, { status: 'pending', limit: 30 });
      expect(body.items).toEqual([
        expect.objectContaining({
          id: 'report-1',
          reporterUserId: MEMBER_ID,
          reporterEmail: 'member@example.com',
          runMode: 'posts',
          renderModel: 'nano-banana-2',
          chargedCredits: 265,
          slotTitle: 'Mirror selfie',
          assetMediaType: 'image',
          previewUrl: 'https://signed.example/slot-0',
        }),
      ]);
    });
    it('resolves the run through the slot when a report names only an asset', async () => {
      const assetOnlyReport: Report = {
        ...sampleReport,
        target: { runId: null, slotIndex: null, assetId: ASSET_ID },
      };
      const { routes, appDeps } = build(admin, {
        moderation: {
          getModerationStatus: vi.fn(async () => ({ suspension: null })),
          listReports: vi.fn(async () => ({ items: [assetOnlyReport], nextCursor: null })),
        } as unknown as AdminAppDeps['moderation'],
        generation: {
          getSlotPrompt: vi.fn(async () => ({
            runId: RUN_ID,
            mode: 'posts',
            model: 'nano-banana-2',
            prompt: 'a scene',
          })),
          getRun: vi.fn(async () => sampleRunView),
        } as unknown as AdminAppDeps['generation'],
      });
      const response = await routes.listAdminReports(testRequest(), testRouteContext());
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(appDeps.generation.getRun).toHaveBeenCalledWith(admin, RUN_ID);
      expect(body.items[0]).toMatchObject({ runMode: 'posts', renderModel: 'nano-banana-2', chargedCredits: 265 });
    });
    it('keeps the row with null joins when the target no longer resolves', async () => {
      const { routes } = build(admin, {
        generation: {
          getSlotPrompt: vi.fn(async () => null),
          getRun: vi.fn(async () => {
            throw new Error('run_not_found');
          }),
        } as unknown as AdminAppDeps['generation'],
        media: {
          getAsset: vi.fn(async () => {
            throw new Error('asset_not_found');
          }),
          getDeliveryUrl: vi.fn(async () => {
            throw new Error('asset_not_found');
          }),
        } as unknown as AdminAppDeps['media'],
        identity: {
          ...build(admin).appDeps.identity,
          getAccountEmail: vi.fn(async () => {
            throw new Error('account_not_found');
          }),
        } as unknown as AdminAppDeps['identity'],
      });
      const response = await routes.listAdminReports(testRequest(), testRouteContext());
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.items[0]).toMatchObject({
        id: 'report-1',
        reporterEmail: null,
        runMode: null,
        renderModel: null,
        chargedCredits: null,
        slotTitle: null,
        assetMediaType: null,
        previewUrl: null,
      });
    });
  });
  describe('listAdminRuns', () => {
    it('refuses a non-admin actor with 403', async () => {
      const { routes } = build(member);
      const response = await routes.listAdminRuns(testRequest(), testRouteContext());
      expect(response.status).toBe(403);
    });
    it('joins owner emails onto the queue page and returns the filtered total', async () => {
      const { routes, appDeps } = build(admin);
      const response = await routes.listAdminRuns(
        testRequest({ url: 'http://localhost/api/v1/admin/runs?status=queued' }),
        testRouteContext(),
      );
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(appDeps.generation.listQueue).toHaveBeenCalledWith(
        admin,
        expect.objectContaining({ status: 'queued' }),
      );
      expect(appDeps.generation.countQueueRuns).toHaveBeenCalledWith(
        admin,
        expect.objectContaining({ status: 'queued' }),
      );
      expect(body.total).toBe(3);
      expect(body.items).toEqual([
        expect.objectContaining({
          id: RUN_ID,
          ownerId: MEMBER_ID,
          ownerEmail: 'member@example.com',
          mode: 'posts',
          model: 'gpt-image-2',
          prompt: 'a mirror selfie',
          chargedCredits: 265,
        }),
      ]);
    });
    it('keeps the row with a null email when the owner no longer resolves', async () => {
      const { routes } = build(admin, {
        identity: {
          ...build(admin).appDeps.identity,
          getAccountEmail: vi.fn(async () => {
            throw new Error('account_not_found');
          }),
        } as unknown as AdminAppDeps['identity'],
      });
      const response = await routes.listAdminRuns(testRequest(), testRouteContext());
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.items[0].ownerEmail).toBeNull();
    });
  });
  describe('listAdminAssets', () => {
    it('refuses a non-admin actor with 403', async () => {
      const { routes } = build(member);
      const response = await routes.listAdminAssets(testRequest(), testRouteContext());
      expect(response.status).toBe(403);
    });
    it('joins owner email and a delivery URL onto each row and returns the filtered total', async () => {
      const { routes, appDeps } = build(admin);
      const response = await routes.listAdminAssets(
        testRequest({
          url: 'http://localhost/api/v1/admin/assets?purpose=output&mediaType=image&origin=generation',
        }),
        testRouteContext(),
      );
      expect(response.status).toBe(200);
      const body = await response.json();
      const filter = {
        ownerId: undefined,
        ownerIds: undefined,
        mediaType: 'image',
        origin: 'generation',
        purpose: 'output',
      };
      expect(appDeps.media.listAdminAssets).toHaveBeenCalledWith(admin, {
        ...filter,
        cursor: undefined,
        limit: 30,
      });
      expect(appDeps.media.countAdminAssets).toHaveBeenCalledWith(admin, filter);
      expect(body.total).toBe(7);
      expect(body.items).toEqual([
        expect.objectContaining({
          id: ASSET_ID,
          ownerId: MEMBER_ID,
          userEmail: 'member@example.com',
          objectKey: 'users/member/assets/asset-1.webp',
          previewUrl: 'https://signed.example/asset',
          sourceRunId: RUN_ID,
        }),
      ]);
    });
    it('?user= resolves a partial email to owner ids through identity', async () => {
      const { routes, appDeps } = build(admin);
      const response = await routes.listAdminAssets(
        testRequest({ url: 'http://localhost/api/v1/admin/assets?user=member' }),
        testRouteContext(),
      );
      expect(response.status).toBe(200);
      expect(appDeps.identity.searchAccountsByEmail).toHaveBeenCalledWith(admin, 'member');
      expect(appDeps.media.listAdminAssets).toHaveBeenCalledWith(
        admin,
        expect.objectContaining({ ownerIds: [MEMBER_ID] }),
      );
    });
    it('?user= short-circuits to an empty page when no account matches', async () => {
      const { routes, appDeps } = build(admin, {
        identity: {
          ...build(admin).appDeps.identity,
          searchAccountsByEmail: vi.fn(async () => [] as UserId[]),
        } as unknown as AdminAppDeps['identity'],
      });
      const response = await routes.listAdminAssets(
        testRequest({ url: 'http://localhost/api/v1/admin/assets?user=ghost' }),
        testRouteContext(),
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ items: [], nextCursor: null, total: 0 });
      expect(appDeps.media.listAdminAssets).not.toHaveBeenCalled();
    });
    it('a uuid ?user= filters that one owner without an identity search', async () => {
      const { routes, appDeps } = build(admin);
      const response = await routes.listAdminAssets(
        testRequest({ url: `http://localhost/api/v1/admin/assets?user=${MEMBER_ID}` }),
        testRouteContext(),
      );
      expect(response.status).toBe(200);
      expect(appDeps.identity.searchAccountsByEmail).not.toHaveBeenCalled();
      expect(appDeps.media.listAdminAssets).toHaveBeenCalledWith(
        admin,
        expect.objectContaining({ ownerId: MEMBER_ID }),
      );
    });
    it('keeps the row with null joins when email or delivery no longer resolves', async () => {
      const { routes } = build(admin, {
        identity: {
          ...build(admin).appDeps.identity,
          getAccountEmail: vi.fn(async () => {
            throw new Error('account_not_found');
          }),
        } as unknown as AdminAppDeps['identity'],
        media: {
          ...build(admin).appDeps.media,
          getDeliveryUrl: vi.fn(async () => {
            throw new Error('blob_missing');
          }),
        } as unknown as AdminAppDeps['media'],
      });
      const response = await routes.listAdminAssets(testRequest(), testRouteContext());
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.items[0]).toMatchObject({ id: ASSET_ID, userEmail: null, previewUrl: null });
    });
  });
  describe('getBucketScan', () => {
    it('returns the classified scan with signed previews for image objects', async () => {
      const { routes, appDeps } = build(admin);
      const response = await routes.getBucketScan(testRequest(), testRouteContext());
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(appDeps.media.getBucketReconciliation).toHaveBeenCalledWith(admin, { prefix: undefined });
      expect(body.summary.totalObjects).toBe(2);
      expect(body.summary.byStatus.odd).toBe(1);
      expect(body.missingInBucket).toEqual([{ objectKey: `assets/${MEMBER_ID}/gone.png`, ownerId: MEMBER_ID }]);
      expect(body.objects[0]).toMatchObject({ key: 'odd-thing/blob.bin', status: 'odd', previewUrl: null });
      expect(body.objects[1]).toMatchObject({
        status: 'tracked',
        previewUrl: `https://signed.example/assets/${MEMBER_ID}/${ASSET_ID}.png`,
      });
      expect(body.hasMore).toBe(false);
    });
    it('filters by status and reuses the cached scan', async () => {
      const { routes, appDeps } = build(admin);
      const first = await routes.getBucketScan(
        testRequest({ url: 'http://localhost/api/v1/admin/bucket-reconciliation?status=odd&refresh=1' }),
        testRouteContext(),
      );
      const second = await routes.getBucketScan(
        testRequest({ url: 'http://localhost/api/v1/admin/bucket-reconciliation?status=tracked' }),
        testRouteContext(),
      );
      expect((await first.json()).objects).toHaveLength(1);
      expect((await second.json()).objects).toHaveLength(1);
      expect(appDeps.media.getBucketReconciliation).toHaveBeenCalledTimes(1);
    });
    it('requires admin', async () => {
      const { routes } = build(member);
      const response = await routes.getBucketScan(testRequest(), testRouteContext());
      expect(response.status).toBe(403);
    });
  });
});
