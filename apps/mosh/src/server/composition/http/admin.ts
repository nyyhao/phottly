import { z } from 'zod';
import {
  adminAssetPromptResponse,
  adminBucketScanQuery,
  adminBucketScanResponse,
  adminStatsResponse,
  getAdminUserResponse,
  listAdminReportsResponse,
  listAdminRunsResponse,
  listAdminUsersQuery,
  listAdminUsersResponse,
  storageReconciliationQuery,
  storageReconciliationResponse,
} from '@/contracts/admin';
import { adminListRunsQuery } from '@/contracts/generation';
import { adminAssetParams, adminListAssetsQuery, adminListAssetsResponse } from '@/contracts/media';
import { listReportsQuery } from '@/contracts/moderation';
import type { ProfileRecord } from '@/server/contexts/accounts';
import { mapAccountSummary } from '@/server/contexts/accounts/interface/http/routes';
import { mapSubscriptionSummary } from '@/server/contexts/billing/interface/http/routes';
import { toAdminQueueEntryResponse } from '@/server/contexts/generation/interface/http/routes';
import { toAssetResponse } from '@/server/contexts/media/interface/http/routes';
import { isImageObjectKey, type BucketReconciliation } from '@/server/contexts/media';
import type { Report } from '@/server/contexts/moderation';
import { mapSuspension, toReportResponse } from '@/server/contexts/moderation/interface/http/routes';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import { getApp, type App } from '../app';
import { defineRoute } from '../http';
type DefineRoute = ReturnType<typeof createRouteFactory>;
export type AdminAppDeps = Pick<
  App,
  'accounts' | 'identity' | 'billing' | 'credits' | 'media' | 'generation' | 'moderation'
>;
type BucketScanCache = {
  scanPrefix: string | undefined;
  result: BucketReconciliation;
  at: number;
};
let bucketScanCache: BucketScanCache | null = null;
const BUCKET_SCAN_TTL_MS = 60000;
function parseSinceMs(value: string | undefined): number {
  if (!value || value === 'all') return 0;
  const m = value.match(/^(\d+)([dh])$/);
  if (m) return Date.now() - Number(m[1]) * (m[2] === 'd' ? 86400000 : 3600000);
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : 0;
}
const userIdParams = z.object({ id: z.uuid() });
type RosterAccountSlice = {
  readonly audience: ProfileRecord['audience'];
  readonly onboardedAt: Date | null;
  readonly createdAt: Date | null;
};
async function buildUserListItem(app: AdminAppDeps, actor: Actor, userId: UserId, account: RosterAccountSlice) {
  const [email, role, subscription, creditBalance, moderation, createdAt] = await Promise.all([
    app.identity.getAccountEmail(userId),
    app.identity.getRole(userId),
    app.billing.getSubscriptionSummary(actor, userId),
    app.credits.getBalance(actor, userId),
    app.moderation.getModerationStatus(actor, userId),
    account.createdAt !== null ? Promise.resolve(account.createdAt) : app.identity.getAccountCreatedAt(userId),
  ]);
  return {
    userId,
    email,
    createdAt: createdAt.toISOString(),
    role,
    audience: account.audience,
    onboarded: account.onboardedAt != null,
    onboardedAt: account.onboardedAt?.toISOString() ?? null,
    subscription: mapSubscriptionSummary(subscription),
    creditBalance,
    suspension: moderation.suspension ? mapSuspension(moderation.suspension) : null,
  };
}
async function buildReportListItem(app: AdminAppDeps, actor: Actor, report: Report) {
  const slot =
    report.target.assetId !== null
      ? await app.generation.getSlotPrompt(actor, report.target.assetId).catch(() => null)
      : null;
  const runId = report.target.runId ?? slot?.runId ?? null;
  const [reporterEmail, run, asset] = await Promise.all([
    app.identity.getAccountEmail(report.reporterUserId).catch(() => null),
    runId !== null ? app.generation.getRun(actor, runId).catch(() => null) : null,
    report.target.assetId !== null ? app.media.getAsset(actor, report.target.assetId).catch(() => null) : null,
  ]);
  const reportedSlot =
    run?.slots.find((s) =>
      report.target.slotIndex !== null ? s.index === report.target.slotIndex : s.assetId === report.target.assetId,
    ) ?? null;
  const previewUrl =
    reportedSlot?.deliveryUrl ??
    (report.target.assetId !== null
      ? await app.media
          .getDeliveryUrl(actor, { assetId: report.target.assetId, variant: 'original' })
          .catch(() => null)
      : null);
  return {
    ...toReportResponse(report),
    reporterEmail,
    runMode: run?.mode ?? slot?.mode ?? null,
    renderModel: slot?.model ?? null,
    chargedCredits: run?.chargedCredits ?? null,
    slotTitle: reportedSlot?.title ?? null,
    assetMediaType: asset?.mediaType ?? null,
    previewUrl,
  };
}
export function createAdminRoutes(defineRoute: DefineRoute, getAppDeps: () => AdminAppDeps) {
  return {
    listUsers: defineRoute({
      access: 'admin',
      query: listAdminUsersQuery,
      handle: async ({ actor, query }) => {
        const app = getAppDeps();
        if (query.userId !== undefined || query.email !== undefined) {
          const userId = query.userId ?? (await app.identity.findAccountByEmail(actor, query.email as string));
          if (userId === null) return listAdminUsersResponse.parse({ items: [], nextCursor: null, total: 0 });
          const summary = await app.accounts.getAccountSummary(actor, userId as UserId);
          const item = await buildUserListItem(app, actor, userId as UserId, {
            audience: summary.audience,
            onboardedAt: summary.onboardedAt,
            createdAt: null,
          });
          return listAdminUsersResponse.parse({ items: [item], nextCursor: null, total: 1 });
        }
        const [page, total] = await Promise.all([
          app.accounts.listAccounts(actor, query),
          app.accounts.countAccounts(actor),
        ]);
        const items = await Promise.all(
          page.items.map((profile) =>
            buildUserListItem(app, actor, profile.userId, {
              audience: profile.audience,
              onboardedAt: profile.onboardedAt,
              createdAt: profile.createdAt,
            }),
          ),
        );
        return listAdminUsersResponse.parse({ items, nextCursor: page.nextCursor, total });
      },
    }),
    getUser: defineRoute({
      access: 'admin',
      params: userIdParams,
      handle: async ({ actor, params }) => {
        const app = getAppDeps();
        const userId = params.id as UserId;
        const [
          email,
          createdAt,
          role,
          account,
          subscription,
          creditBalance,
          moderation,
          jobsTotal,
          assetCounts,
          recentRuns,
          recentLedger,
        ] = await Promise.all([
          app.identity.getAccountEmail(userId),
          app.identity.getAccountCreatedAt(userId),
          app.identity.getRole(userId),
          app.accounts.getAccountSummary(actor, userId),
          app.billing.getSubscriptionSummary(actor, userId),
          app.credits.getBalance(actor, userId),
          app.moderation.getModerationStatus(actor, userId),
          app.generation.countOwnerRuns(actor, userId),
          app.media.getOwnerAssetCounts(actor, userId),
          app.generation.listQueue(actor, { ownerId: userId, limit: 8 }),
          app.credits.listLedger(actor, { userId, limit: 12 }),
        ]);
        let assetsTotal = 0;
        for (const count of assetCounts.values()) assetsTotal += count;
        return getAdminUserResponse.parse({
          userId,
          email,
          createdAt: createdAt.toISOString(),
          role,
          account: mapAccountSummary(account),
          subscription: mapSubscriptionSummary(subscription),
          creditBalance,
          suspension: moderation.suspension ? mapSuspension(moderation.suspension) : null,
          counts: {
            jobs: jobsTotal,
            assets: assetsTotal,
            uploads: assetCounts.get('face') ?? 0,
            references: assetCounts.get('reference') ?? 0,
          },
          recentJobs: recentRuns.items.map(toAdminQueueEntryResponse),
          recentTransactions: recentLedger.items.map((entry) => ({
            id: entry.id,
            transactionType: entry.reason,
            amount: entry.delta,
            description: entry.note,
            createdAt: entry.createdAt.toISOString(),
          })),
        });
      },
    }),
    getStats: defineRoute({
      access: 'admin',
      handle: async ({ actor }) => {
        const app = getAppDeps();
        const [accountsTotal, storageStats] = await Promise.all([
          app.accounts.countAccounts(actor),
          app.media.getStorageStats(actor),
        ]);
        return adminStatsResponse.parse({
          accounts: { total: accountsTotal },
          media: { totalAssets: storageStats.count, totalStorageBytes: storageStats.totalBytes },
        });
      },
    }),
    getStorageReconciliation: defineRoute({
      access: 'admin',
      query: storageReconciliationQuery,
      handle: async ({ actor, query }) => {
        const page = await getAppDeps().media.getStorageReconciliation(actor, query);
        return storageReconciliationResponse.parse(page);
      },
    }),
    getBucketScan: defineRoute({
      access: 'admin',
      query: adminBucketScanQuery,
      handle: async ({ actor, query }) => {
        const app = getAppDeps();
        const force = query.refresh === '1';
        if (
          force ||
          !bucketScanCache ||
          bucketScanCache.scanPrefix !== query.scanPrefix ||
          Date.now() - bucketScanCache.at > BUCKET_SCAN_TTL_MS
        ) {
          const result = await app.media.getBucketReconciliation(actor, { prefix: query.scanPrefix });
          bucketScanCache = { scanPrefix: query.scanPrefix, result, at: Date.now() };
        }
        const scan = bucketScanCache;
        let objects = scan.result.objects
          .slice()
          .sort((a, b) => b.lastModified.getTime() - a.lastModified.getTime());
        if (query.status && query.status !== 'all') objects = objects.filter((o) => o.status === query.status);
        if (query.prefix) objects = objects.filter((o) => o.prefix === query.prefix);
        const userFilter = query.user?.toLowerCase();
        if (userFilter)
          objects = objects.filter(
            (o) => (o.ownerId?.includes(userFilter) ?? false) || o.key.toLowerCase().includes(userFilter),
          );
        const sinceMs = parseSinceMs(query.since);
        if (sinceMs > 0) objects = objects.filter((o) => o.lastModified.getTime() >= sinceMs);
        if (query.thumbs !== 'show' && query.status !== 'thumbnail')
          objects = objects.filter((o) => o.status !== 'thumbnail');
        const offset = query.offset ?? 0;
        const limit = query.limit ?? 48;
        const filteredTotal = objects.length;
        const page = objects.slice(offset, offset + limit);
        const withPreviews = await Promise.all(
          page.map(async (o) => {
            let previewUrl: string | null = null;
            if (isImageObjectKey(o.key)) {
              try {
                previewUrl = await app.media.presignObjectKey(actor, o.key);
              } catch {
                previewUrl = null;
              }
            }
            return { ...o, lastModified: o.lastModified.toISOString(), previewUrl };
          }),
        );
        return adminBucketScanResponse.parse({
          summary: scan.result.summary,
          missingInBucket: offset === 0 ? scan.result.missingInBucket.slice(0, 500) : [],
          objects: withPreviews,
          filteredTotal,
          offset,
          limit,
          hasMore: offset + limit < filteredTotal,
          scannedAt: new Date(scan.at).toISOString(),
        });
      },
    }),
    getAssetPrompt: defineRoute({
      access: 'admin',
      params: adminAssetParams,
      handle: async ({ actor, params }) => {
        const app = getAppDeps();
        const assetId = params.id as AssetId;
        const asset = await app.media.getAsset(actor, assetId);
        const slot = await app.generation.getSlotPrompt(actor, assetId);
        return adminAssetPromptResponse.parse({
          assetId: asset.id,
          ownerId: asset.ownerId,
          origin: asset.origin,
          runId: slot?.runId ?? null,
          mode: slot?.mode ?? null,
          model: slot?.model ?? null,
          prompt: slot?.prompt ?? null,
          jobPrompt: slot?.runPrompt ?? null,
        });
      },
    }),
    listAdminReports: defineRoute({
      access: 'admin',
      query: listReportsQuery,
      handle: async ({ actor, query }) => {
        const app = getAppDeps();
        const page = await app.moderation.listReports(actor, query);
        const items = await Promise.all(page.items.map((report) => buildReportListItem(app, actor, report)));
        return listAdminReportsResponse.parse({ items, nextCursor: page.nextCursor });
      },
    }),
    listAdminRuns: defineRoute({
      access: 'admin',
      query: adminListRunsQuery,
      handle: async ({ actor, query }) => {
        const app = getAppDeps();
        const filter = { status: query.status, ownerId: query.ownerId as UserId | undefined, mode: query.mode };
        const [page, total] = await Promise.all([
          app.generation.listQueue(actor, { ...filter, cursor: query.cursor, limit: query.limit }),
          app.generation.countQueueRuns(actor, filter),
        ]);
        const items = await Promise.all(
          page.items.map(async (entry) => ({
            ...toAdminQueueEntryResponse(entry),
            ownerEmail: await app.identity.getAccountEmail(entry.ownerId).catch(() => null),
          })),
        );
        return listAdminRunsResponse.parse({ items, nextCursor: page.nextCursor, total });
      },
    }),
    listAdminAssets: defineRoute({
      access: 'admin',
      query: adminListAssetsQuery,
      handle: async ({ actor, query }) => {
        const app = getAppDeps();
        let ownerId = query.ownerId as UserId | undefined;
        let ownerIds: readonly UserId[] | undefined;
        if (ownerId === undefined && query.user !== undefined) {
          if (z.uuid().safeParse(query.user).success) {
            ownerId = query.user as UserId;
          } else {
            ownerIds = await app.identity.searchAccountsByEmail(actor, query.user);
            if (ownerIds.length === 0)
              return adminListAssetsResponse.parse({ items: [], nextCursor: null, total: 0 });
          }
        }
        const filter = {
          ownerId,
          ownerIds,
          mediaType: query.mediaType,
          origin: query.origin,
          purpose: query.purpose,
          since: query.since === undefined ? undefined : new Date(query.since),
        };
        const [page, total] = await Promise.all([
          app.media.listAdminAssets(actor, { ...filter, cursor: query.cursor, limit: query.limit }),
          app.media.countAdminAssets(actor, filter),
        ]);
        const items = await Promise.all(
          page.items.map(async (asset) => ({
            ...toAssetResponse(asset),
            userEmail: await app.identity.getAccountEmail(asset.ownerId).catch(() => null),
            objectKey: asset.objectKey,
            previewUrl: await app.media
              .getDeliveryUrl(actor, { assetId: asset.id, variant: 'original' })
              .catch(() => null),
          })),
        );
        return adminListAssetsResponse.parse({ items, nextCursor: page.nextCursor, total });
      },
    }),
  };
}
export const adminRoutes = createAdminRoutes(defineRoute, getApp);
