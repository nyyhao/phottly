import {
  adminListRunsQuery,
  adminProviderUsageQuery,
  adminRunParams,
  adminSlideshowDeckResponse,
  burnSlideshowDeckBody,
  burnSlideshowDeckResponse,
  listRunsQuery,
  quoteRunBody,
  regenerateSlotParams,
  resolveInspirationLinkBody,
  runParams,
  startRunBody,
  type AdminGetRunTraceResponse,
  type AdminProviderUsageResponse,
  type AdminQueueEntryResponse,
  type AdminSlideshowDeckResponse,
  type ModeCatalogResponse,
  type ProviderCallRecordResponse,
  type QuoteRunResponse,
  type ResolveInspirationLinkResponse,
  type RunViewResponse,
  type StartRunResponse,
} from '@/contracts/generation';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import type { PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { makeBurnSlideshowDeck } from '../../application/burn-slideshow-deck';
import type { makeCancelRun } from '../../application/cancel-run';
import type { makeDeleteRun } from '../../application/delete-run';
import type { makeGetModeCatalog, ModeCatalog } from '../../application/get-mode-catalog';
import type { makeGetRun, RunView } from '../../application/get-run';
import type { makeGetRunTrace, RunTrace } from '../../application/get-run-trace';
import type { makeGetSlideshowDeck, SlideshowDeckView } from '../../application/get-slideshow-deck';
import type { AdminQueueEntry, makeListQueue } from '../../application/list-queue';
import type { makeListRuns } from '../../application/list-runs';
import type { makeProviderUsage } from '../../application/provider-usage';
import type { makeQuoteRun, QuoteRunResult } from '../../application/quote-run';
import type { makeRegenerateSlot, RegenerateSlotResult } from '../../application/regenerate-slot';
import type {
  makeResolveInspirationLink,
  ResolveInspirationLinkResult,
} from '../../application/resolve-inspiration-link';
import type { makeStartRun, StartRunResult } from '../../application/start-run';
import type { ProviderCallRecord } from '../../application/ports';
export type GenerationHttpUseCases = {
  readonly startRun: ReturnType<typeof makeStartRun>;
  readonly quoteRun: ReturnType<typeof makeQuoteRun>;
  readonly getModeCatalog: ReturnType<typeof makeGetModeCatalog>;
  readonly getRun: ReturnType<typeof makeGetRun>;
  readonly listRuns: ReturnType<typeof makeListRuns>;
  readonly cancelRun: ReturnType<typeof makeCancelRun>;
  readonly deleteRun: ReturnType<typeof makeDeleteRun>;
  readonly regenerateSlot: ReturnType<typeof makeRegenerateSlot>;
  readonly resolveInspirationLink: ReturnType<typeof makeResolveInspirationLink>;
  readonly listQueue: ReturnType<typeof makeListQueue>;
  readonly getRunTrace: ReturnType<typeof makeGetRunTrace>;
  readonly providerUsage: ReturnType<typeof makeProviderUsage>;
  readonly getSlideshowDeck: ReturnType<typeof makeGetSlideshowDeck>;
  readonly burnSlideshowDeck: ReturnType<typeof makeBurnSlideshowDeck>;
};
type DefineRoute = ReturnType<typeof createRouteFactory>;
export function createGenerationRoutes(defineRoute: DefineRoute, getUseCases: () => GenerationHttpUseCases) {
  return {
    getModeCatalog: defineRoute({
      access: 'user',
      async handle({ actor }) {
        return toModeCatalogResponse(await getUseCases().getModeCatalog(actor));
      },
    }),
    quoteRun: defineRoute({
      access: 'user',
      body: quoteRunBody,
      rateLimit: { bucket: 'quotes', by: 'user' },
      async handle({ actor, body }) {
        const result = await getUseCases().quoteRun(actor, {
          mode: body.mode,
          surface: body.surface,
          subjectPersonaId: (body.subjectPersonaId ?? null) as PersonaId | null,
          outputs: body.outputs,
          model: body.model,
          input: body.input,
        });
        return toQuoteRunResponse(result);
      },
    }),
    startRun: defineRoute({
      access: 'user',
      body: startRunBody,
      successStatus: 201,
      rateLimit: { bucket: 'generation-start', by: 'user' },
      async handle({ actor, body, request }) {
        const result = await getUseCases().startRun({
          actor,
          mode: body.mode,
          surface: body.surface,
          subjectPersonaId: (body.subjectPersonaId ?? null) as PersonaId | null,
          outputs: body.outputs,
          model: body.model,
          input: body.input,
          clientRequestId: request.headers.get('idempotency-key'),
          origin: 'web',
        });
        return toStartRunResponse(result);
      },
    }),
    listRuns: defineRoute({
      access: 'user',
      query: listRunsQuery,
      async handle({ actor, query }) {
        const page = await getUseCases().listRuns(actor, {
          surface: query.surface,
          subjectPersonaId: query.subjectPersonaId as PersonaId | undefined,
          status: query.status,
          cursor: query.cursor,
          limit: query.limit,
        });
        return { items: page.items.map(toRunViewResponse), nextCursor: page.nextCursor };
      },
    }),
    getRun: defineRoute({
      access: 'user',
      params: runParams,
      async handle({ actor, params }) {
        return toRunViewResponse(await getUseCases().getRun(actor, params.runId as RunId));
      },
    }),
    cancelRun: defineRoute({
      access: 'user',
      params: runParams,
      async handle({ actor, params }) {
        return toRunViewResponse(await getUseCases().cancelRun(actor, params.runId as RunId));
      },
    }),
    deleteRun: defineRoute({
      access: 'user',
      params: runParams,
      async handle({ actor, params }) {
        await getUseCases().deleteRun(actor, params.runId as RunId);
      },
    }),
    resolveInspirationLink: defineRoute({
      access: 'user',
      body: resolveInspirationLinkBody,
      successStatus: 201,
      async handle({ actor, body }): Promise<ResolveInspirationLinkResponse> {
        return toResolveInspirationLinkResponse(await getUseCases().resolveInspirationLink(actor, body.url));
      },
    }),
    regenerateSlot: defineRoute({
      access: 'user',
      params: regenerateSlotParams,
      successStatus: 201,
      rateLimit: { bucket: 'generation-start', by: 'user' },
      async handle({ actor, params, request }) {
        const result = await getUseCases().regenerateSlot({
          actor,
          runId: params.runId as RunId,
          slotIndex: params.index,
          clientRequestId: request.headers.get('idempotency-key'),
        });
        return toStartRunResponse(result);
      },
    }),
    adminListRuns: defineRoute({
      access: 'admin',
      query: adminListRunsQuery,
      async handle({ actor, query }) {
        const page = await getUseCases().listQueue(actor, {
          status: query.status,
          ownerId: query.ownerId as UserId | undefined,
          mode: query.mode,
          cursor: query.cursor,
          limit: query.limit,
        });
        return { items: page.items.map(toAdminQueueEntryResponse), nextCursor: page.nextCursor };
      },
    }),
    adminCancelRun: defineRoute({
      access: 'admin',
      params: adminRunParams,
      async handle({ actor, params }) {
        return toRunViewResponse(await getUseCases().cancelRun(actor, params.id as RunId));
      },
    }),
    adminGetRunTrace: defineRoute({
      access: 'admin',
      params: adminRunParams,
      async handle({ actor, params }) {
        return toRunTraceResponse(await getUseCases().getRunTrace(actor, params.id as RunId));
      },
    }),
    adminProviderUsage: defineRoute({
      access: 'admin',
      query: adminProviderUsageQuery,
      async handle({ actor, query }): Promise<AdminProviderUsageResponse> {
        const since = query.since ? new Date(query.since) : new Date(Date.now() - 24 * 60 * 60 * 1000);
        const usage = await getUseCases().providerUsage(actor, since);
        return {
          calls: usage.calls.map((entry) => ({
            provider: entry.provider,
            status: entry.status,
            count: entry.count,
          })),
          fallbacks: usage.fallbacks.map((entry) => ({ provider: entry.provider, count: entry.count })),
        };
      },
    }),
    adminGetSlideshowDeck: defineRoute({
      access: 'admin',
      params: adminRunParams,
      async handle({ actor, params }) {
        const view = await getUseCases().getSlideshowDeck(actor, params.id as RunId);
        return adminSlideshowDeckResponse.parse(toSlideshowDeckResponse(view));
      },
    }),
    adminBurnSlideshowDeck: defineRoute({
      access: 'admin',
      params: adminRunParams,
      body: burnSlideshowDeckBody,
      successStatus: 201,
      async handle({ actor, params, body }) {
        const result = await getUseCases().burnSlideshowDeck({
          actor,
          runId: params.id as RunId,
          textStyle: body.textStyle,
          textPosition: body.textPosition,
        });
        return burnSlideshowDeckResponse.parse(result);
      },
    }),
  };
}
function toRunViewResponse(run: RunView): RunViewResponse {
  return {
    id: run.id,
    mode: run.mode,
    surface: run.surface,
    subjectPersonaId: run.subjectPersonaId,
    status: run.status,
    stage: run.stage,
    requestedOutputs: run.requestedOutputs,
    deliveredCount: run.deliveredCount,
    chargedCredits: run.chargedCredits,
    refundedCredits: run.refundedCredits,
    failure: run.failure,
    createdAt: run.createdAt.toISOString(),
    startedAt: run.startedAt?.toISOString() ?? null,
    finishedAt: run.finishedAt?.toISOString() ?? null,
    cancelledAt: run.cancelledAt?.toISOString() ?? null,
    referenceAssetIds: [...run.referenceAssetIds],
    slots: run.slots.map((slot) => ({
      index: slot.index,
      status: slot.status,
      title: slot.title,
      failureCode: slot.failureCode,
      assetId: slot.assetId,
      deliveryUrl: slot.deliveryUrl,
      document: slot.document,
    })),
  };
}
function toStartRunResponse(result: StartRunResult | RegenerateSlotResult): StartRunResponse {
  return {
    runId: result.runId,
    status: result.status,
    chargedCredits: result.chargedCredits,
    created: result.created,
  };
}
function toResolveInspirationLinkResponse(result: ResolveInspirationLinkResult): ResolveInspirationLinkResponse {
  return { assetId: result.assetId, sourceUrl: result.sourceUrl };
}
function toQuoteRunResponse(result: QuoteRunResult): QuoteRunResponse {
  return {
    chargedCredits: result.chargedCredits,
    planningFeeCredits: result.planningFeeCredits,
    perOutputCredits: result.perOutputCredits,
    outputs: result.outputs,
    model: result.model,
  };
}
function toModeCatalogResponse(catalog: ModeCatalog): ModeCatalogResponse {
  return catalog.map((entry) => ({
    key: entry.key,
    labels: entry.labels,
    outputKind: entry.outputKind,
    surfaces: { allowed: [...entry.surfaces.allowed], default: entry.surfaces.default },
    subject: entry.subject,
    outputs: { ...entry.outputs, offered: entry.outputs.offered ? [...entry.outputs.offered] : undefined },
    teaserEligible: entry.teaserEligible,
    locked: entry.locked,
    regeneration: entry.regeneration,
    models: entry.models.map((model) => ({
      key: model.key,
      label: model.label,
      isDefault: model.isDefault,
      planningFeeCredits: model.planningFeeCredits,
      prices: model.prices.map((price) => ({
        renderSpec: price.renderSpec,
        perOutputCredits: price.perOutputCredits,
      })),
    })),
    input: {
      schema: entry.input.schema,
      references: entry.input.references.map((spec) =>
        spec.kind === 'asset'
          ? { ...spec, purposes: spec.purposes === undefined ? undefined : [...spec.purposes] }
          : spec,
      ),
      adminOnlyFields: [...entry.input.adminOnlyFields],
    },
  }));
}
export function toAdminQueueEntryResponse(entry: AdminQueueEntry): AdminQueueEntryResponse {
  return {
    id: entry.id,
    ownerId: entry.ownerId,
    mode: entry.mode,
    surface: entry.surface,
    status: entry.status,
    stage: entry.stage,
    requestedOutputs: entry.requestedOutputs,
    deliveredCount: entry.deliveredCount,
    chargedCredits: entry.chargedCredits,
    model: entry.model,
    prompt: entry.prompt,
    failure: entry.failure,
    createdAt: entry.createdAt.toISOString(),
    startedAt: entry.startedAt?.toISOString() ?? null,
    finishedAt: entry.finishedAt?.toISOString() ?? null,
  };
}
function toProviderCallRecordResponse(record: ProviderCallRecord): ProviderCallRecordResponse {
  return {
    id: record.id,
    runId: record.runId,
    slotIndex: record.slotIndex,
    stage: record.stage,
    provider: record.provider,
    status: record.status,
    model: record.model,
    taskId: record.taskId,
    attempt: record.attempt,
    isFallback: record.isFallback,
    errorCode: record.errorCode,
    request: record.request,
    errorDetail: record.errorDetail,
    startedAt: record.startedAt.toISOString(),
    finishedAt: record.finishedAt?.toISOString() ?? null,
  };
}
function toRunTraceResponse(trace: RunTrace): AdminGetRunTraceResponse {
  return {
    run: { ...toRunViewResponse(trace.run), input: trace.input, renderModel: trace.renderModel },
    providerCalls: trace.providerCalls.map(toProviderCallRecordResponse),
  };
}
function toSlideshowDeckResponse(view: SlideshowDeckView): AdminSlideshowDeckResponse {
  return {
    runId: view.runId,
    ownerId: view.ownerId,
    status: view.status,
    createdAt: view.createdAt.toISOString(),
    deck: view.deck
      ? {
          niche: view.deck.niche,
          lane: view.deck.lane,
          topic: view.deck.topic,
          caption: view.deck.caption,
          hashtags: [...view.deck.hashtags],
          textStyle: view.deck.textStyle,
          textPosition: view.deck.textPosition,
        }
      : null,
    slides: view.slides.map((slide) => ({ ...slide })),
  };
}
