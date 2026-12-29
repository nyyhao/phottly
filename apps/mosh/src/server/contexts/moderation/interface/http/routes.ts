import { z } from 'zod';
import {
  createRemovalRequestBody,
  createRemovalRequestResponse,
  createReportBody,
  createSuspensionBody,
  liftSuspensionBody,
  listReportsQuery,
  listReportsResponse,
  reportResponse,
  resolveReportBody,
  suspensionResponse,
} from '@/contracts/moderation';
import { resolveClientIp } from '@/server/kernel/interface/http/client-ip';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { makeLiftSuspension } from '../../application/lift-suspension';
import type { makeListReports } from '../../application/list-reports';
import type { makeReportAsset } from '../../application/report-asset';
import type { makeResolveReport } from '../../application/resolve-report';
import type { makeSubmitRemovalRequest } from '../../application/submit-removal-request';
import type { makeSuspendUser } from '../../application/suspend-user';
import type { Report } from '../../domain/report';
import type { Suspension } from '../../domain/suspension';
type DefineRoute = ReturnType<typeof createRouteFactory>;
export type ModerationUseCases = {
  readonly reportAsset: ReturnType<typeof makeReportAsset>;
  readonly listReports: ReturnType<typeof makeListReports>;
  readonly resolveReport: ReturnType<typeof makeResolveReport>;
  readonly suspendUser: ReturnType<typeof makeSuspendUser>;
  readonly liftSuspension: ReturnType<typeof makeLiftSuspension>;
  readonly submitRemovalRequest: ReturnType<typeof makeSubmitRemovalRequest>;
};
export function toReportResponse(report: Report) {
  return {
    id: report.id,
    reporterUserId: report.reporterUserId,
    target: report.target,
    reason: report.reason,
    details: report.details,
    status: report.status,
    refundCredits: report.refundCredits,
    refundEntryId: report.refundEntryId,
    resolutionNote: report.resolutionNote,
    resolvedBy: report.resolvedBy,
    resolvedAt: report.resolvedAt?.toISOString() ?? null,
    createdAt: report.createdAt.toISOString(),
  };
}
export function mapSuspension(suspension: Suspension) {
  return {
    id: suspension.id,
    userId: suspension.userId,
    kind: suspension.kind,
    reason: suspension.reason,
    promptExcerpt: suspension.promptExcerpt,
    startsAt: suspension.startsAt.toISOString(),
    endsAt: suspension.endsAt?.toISOString() ?? null,
    liftedAt: suspension.liftedAt?.toISOString() ?? null,
    liftedBy: suspension.liftedBy,
    createdBy: suspension.createdBy,
    createdAt: suspension.createdAt.toISOString(),
  };
}
const userIdParams = z.object({ id: z.uuid() });
const liftSuspensionParams = z.object({ id: z.uuid(), suspensionId: z.string().min(1) });
const resolveReportParams = z.object({ id: z.string().min(1) });
export function createModerationRoutes(defineRoute: DefineRoute, getUseCases: () => ModerationUseCases) {
  return {
    createReport: defineRoute({
      access: 'user',
      body: createReportBody,
      successStatus: 201,
      rateLimit: { bucket: 'reports', by: 'user' },
      handle: async ({ actor, body }) => {
        const report = await getUseCases().reportAsset({
          actor,
          runId: body.runId as RunId | null,
          slotIndex: body.slotIndex,
          assetId: body.assetId as AssetId | null,
          reason: body.reason,
          details: body.details,
        });
        return reportResponse.parse(toReportResponse(report));
      },
    }),
    listAdminReports: defineRoute({
      access: 'admin',
      query: listReportsQuery,
      handle: async ({ actor, query }) => {
        const page = await getUseCases().listReports(actor, query);
        return listReportsResponse.parse({ items: page.items.map(toReportResponse), nextCursor: page.nextCursor });
      },
    }),
    resolveAdminReport: defineRoute({
      access: 'admin',
      params: resolveReportParams,
      body: resolveReportBody,
      handle: async ({ actor, params, body }) => {
        const report = await getUseCases().resolveReport({
          actor,
          reportId: params.id,
          outcome: body.outcome,
          refundCredits: body.refundCredits,
          resolutionNote: body.resolutionNote,
        });
        return reportResponse.parse(toReportResponse(report));
      },
    }),
    createSuspension: defineRoute({
      access: 'admin',
      params: userIdParams,
      body: createSuspensionBody,
      successStatus: 201,
      handle: async ({ actor, params, body }) => {
        const suspension = await getUseCases().suspendUser({
          actor,
          userId: params.id as UserId,
          kind: body.kind,
          reason: body.reason,
          promptExcerpt: body.promptExcerpt ?? null,
          days: body.days,
        });
        return suspensionResponse.parse(mapSuspension(suspension));
      },
    }),
    liftSuspension: defineRoute({
      access: 'admin',
      params: liftSuspensionParams,
      body: liftSuspensionBody,
      handle: async ({ actor, params, body }) => {
        await getUseCases().liftSuspension({ actor, userId: params.id as UserId, reason: body.reason });
      },
    }),
    createRemovalRequest: defineRoute({
      access: 'public',
      body: createRemovalRequestBody,
      successStatus: 201,
      handle: async ({ body, request }) => {
        const removalRequest = await getUseCases().submitRemovalRequest({
          reason: body.reason,
          relationship: body.relationship,
          requesterName: body.requesterName,
          requesterEmail: body.requesterEmail,
          contentLocations: body.contentLocations,
          description: body.description,
          accountHint: body.accountHint || null,
          signature: body.signature,
          humanVerificationToken: body.turnstileToken,
          remoteIp: resolveClientIp(request),
        });
        return createRemovalRequestResponse.parse({ id: removalRequest.id });
      },
    }),
  };
}
