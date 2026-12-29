import { type Cursor, decodeCursor, encodeCursor, type Page } from '@/server/kernel/application/cursor';
import { AppError } from '@/server/kernel/domain/errors';
import type { AssetId, LedgerEntryId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { ModeAvailability } from '../../domain/modes/availability';
import type { AccountGuard, ModeEntitlement } from '../../domain/modes/mode-definition';
import type { ProviderRouting } from '../../domain/providers/routing';
import { GenerationRun } from '../../domain/run/generation-run';
import type { Allowance, Provider } from '../../domain/vocabulary';
import type {
  AccountsPort,
  AdminRunListFilter,
  AdminRunQueries,
  IdentityReferences,
  MediaPort,
  ModeAdapters,
  ModePlanner,
  ModeRenderer,
  ModeSettingsRepository,
  PersonasPort,
  ProviderCallRecord,
  ProviderCallsPort,
  ProviderDescription,
  ProviderDirectoryPort,
  ProviderSettingsRepository,
  ProviderTask,
  ProviderTaskCancelOutcome,
  ProviderTaskCancelPort,
  ProviderUsageCount,
  CreditsPort,
  EntitlementsPort,
  ModerationPort,
  ReferencesPort,
  ResolvedAsset,
  RunListFilter,
  RunQueries,
  RunLifecyclePort,
  RunRepository,
  StuckRunsPort,
} from '../ports';
export function inMemoryRuns(): RunRepository & {
  all(): GenerationRun[];
} {
  const rows = new Map<RunId, ReturnType<GenerationRun['toState']>>();
  const load = (id: RunId) => {
    const state = rows.get(id);
    return state ? GenerationRun.rehydrate(state) : null;
  };
  return {
    all: () => [...rows.keys()].map((id) => load(id)!),
    insert: async (_tx, run) => {
      if (rows.has(run.id)) throw new AppError('conflict', 'generation.duplicate_run', 'Run exists.');
      rows.set(run.id, run.toState());
    },
    getForUpdate: async (_tx, runId) => load(runId),
    save: async (_tx, run) => {
      rows.set(run.id, run.toState());
    },
    findByClientRequestId: async (ownerId, clientRequestId) => {
      const state = [...rows.values()].find(
        (row) => row.ownerId === ownerId && row.clientRequestId === clientRequestId,
      );
      return state ? GenerationRun.rehydrate(state) : null;
    },
  };
}
export type LedgerMovement = {
  userId: UserId;
  runId: RunId;
  credits: number;
  idempotencyKey: string;
  kind: 'spend' | 'refund';
};
export function fakeCredits(balances: Record<string, number> = {}): CreditsPort & {
  movements: LedgerMovement[];
} {
  const movements: LedgerMovement[] = [];
  const entries = new Map<string, LedgerEntryId>();
  const record = (kind: LedgerMovement['kind'], movement: Omit<LedgerMovement, 'kind'>): LedgerEntryId => {
    const existing = entries.get(movement.idempotencyKey);
    if (existing) return existing;
    const entryId = `ledger-${entries.size + 1}` as LedgerEntryId;
    entries.set(movement.idempotencyKey, entryId);
    movements.push({ ...movement, kind });
    balances[movement.userId] =
      (balances[movement.userId] ?? 0) + (kind === 'spend' ? -movement.credits : movement.credits);
    return entryId;
  };
  return {
    movements,
    spendForRun: async (_tx, movement) => {
      if (!entries.has(movement.idempotencyKey) && (balances[movement.userId] ?? 0) < movement.credits) {
        throw new AppError('payment_required', 'credits.insufficient', 'Not enough credits.');
      }
      return record('spend', movement);
    },
    refundRun: async (_tx, movement) => record('refund', movement),
  };
}
export function fakeAccounts(
  options: {
    refuse?: AccountGuard;
    teaserUsed?: boolean;
  } = {},
): AccountsPort & {
  teaserClaims: RunId[];
} {
  const teaserClaims: RunId[] = [];
  return {
    teaserClaims,
    assertMayGenerate: async (_userId, guards) => {
      if (options.refuse && guards.includes(options.refuse)) {
        throw new AppError('forbidden', `accounts.${options.refuse}_required`, 'Account check failed.');
      }
    },
    claimTeaser: async (_tx, _userId, runId) => {
      if (options.teaserUsed || teaserClaims.length > 0)
        throw new AppError('conflict', 'accounts.teaser_used', 'Teaser used.');
      teaserClaims.push(runId);
    },
    releaseTeaser: async (_tx, _userId, runId) => {
      teaserClaims.splice(teaserClaims.indexOf(runId), 1);
    },
  };
}
export function fakeEntitlements(
  granted: readonly ModeEntitlement[] = [],
  options: {
    allowanceAvailable?: boolean;
  } = {},
): EntitlementsPort & {
  allowanceUses: Allowance[];
  allowanceReleases: Allowance[];
} {
  const allowanceUses: Allowance[] = [];
  const allowanceReleases: Allowance[] = [];
  return {
    allowanceUses,
    allowanceReleases,
    entitlements: async () => new Set(granted),
    tryUseAllowance: async (_tx, _userId, allowance) => {
      if (!options.allowanceAvailable) return false;
      allowanceUses.push(allowance);
      return true;
    },
    releaseAllowance: async (_tx, _userId, allowance) => {
      allowanceReleases.push(allowance);
    },
  };
}
export type ModerationCheck = {
  kind: 'prompt' | 'images' | 'provider_refusal';
  runId: RunId;
  values: readonly string[];
};
export function fakeModeration(
  options: {
    blocked?: boolean;
    refuseText?: string;
    blockOutputs?: readonly number[];
  } = {},
): ModerationPort & {
  checks: ModerationCheck[];
} {
  const checks: ModerationCheck[] = [];
  return {
    checks,
    assertNotBlocked: async () => {
      if (options.blocked) throw new AppError('forbidden', 'moderation.account_blocked', 'Account blocked.');
    },
    checkPrompt: async ({ runId, texts }) => {
      checks.push({ kind: 'prompt', runId, values: texts });
      if (options.refuseText && texts.some((text) => text.includes(options.refuseText!))) {
        throw new AppError('forbidden', 'moderation.prompt_refused', 'Prompt refused.');
      }
    },
    checkImages: async ({ runId, assetIds }) => {
      checks.push({ kind: 'images', runId, values: assetIds });
    },
    checkOutput: async ({ slotIndex }) => (options.blockOutputs?.includes(slotIndex) ? 'blocked' : 'allowed'),
    recordProviderRefusal: async ({ runId, slotIndex }) => {
      checks.push({ kind: 'provider_refusal', runId, values: [String(slotIndex)] });
    },
  };
}
export function fakeReferences(data: {
  assets?: readonly (ResolvedAsset & {
    ownerId: UserId;
  })[];
  personas?: readonly {
    id: PersonaId;
    ownerId: UserId;
  }[];
}): ReferencesPort {
  return {
    findAssets: async (ownerId, ids) =>
      (data.assets ?? [])
        .filter((asset) => asset.ownerId === ownerId && ids.includes(asset.id))
        .map(({ ownerId: _owner, ...asset }) => asset),
    findPersonas: async (ownerId, ids) =>
      new Set(
        (data.personas ?? [])
          .filter((persona) => persona.ownerId === ownerId && ids.includes(persona.id))
          .map((persona) => persona.id),
      ),
  };
}
export type StoredOutput = {
  runId: RunId;
  slotIndex: number;
  assetId: AssetId;
};
export type StoredDerivative = {
  runId: RunId;
  assetId: AssetId;
  derivedFromAssetId: AssetId | null;
  contentType: string;
  bytes: Uint8Array;
};
export type UploadedInspirationImage = {
  ownerId: UserId;
  contentType: string;
  assetId: AssetId;
};
export function fakeMedia(): MediaPort & {
  stored: StoredOutput[];
  derived: StoredDerivative[];
  bytes: Map<AssetId, Uint8Array>;
  signed: AssetId[][];
  archived: {
    ownerId: UserId;
    assetIds: AssetId[];
  }[];
  uploadedInspirationImages: UploadedInspirationImage[];
} {
  const stored: StoredOutput[] = [];
  const derived: StoredDerivative[] = [];
  const bytes = new Map<AssetId, Uint8Array>();
  const signed: AssetId[][] = [];
  const archived: {
    ownerId: UserId;
    assetIds: AssetId[];
  }[] = [];
  const uploadedInspirationImages: UploadedInspirationImage[] = [];
  return {
    stored,
    derived,
    bytes,
    signed,
    archived,
    uploadedInspirationImages,
    signForProvider: async (_ownerId, assetIds) => {
      signed.push([...assetIds]);
      return new Map(assetIds.map((id) => [id, `https://signed.example/${id}`]));
    },
    deliveryUrls: async (_ownerId, assetIds) =>
      new Map(assetIds.map((id) => [id, `https://delivery.example/${id}`])),
    storeGeneratedOutput: async ({ runId, slotIndex }) => {
      const existing = stored.find((output) => output.runId === runId && output.slotIndex === slotIndex);
      if (existing) return existing.assetId;
      const assetId = `00000000-0000-7000-8000-a${String(stored.length + 1).padStart(11, '0')}` as AssetId;
      stored.push({ runId, slotIndex, assetId });
      return assetId;
    },
    storeDerivedOutput: async ({ runId, derivedFromAssetId, content }) => {
      const assetId = `00000000-0000-7000-8000-d${String(derived.length + 1).padStart(11, '0')}` as AssetId;
      derived.push({ runId, assetId, derivedFromAssetId, contentType: content.contentType, bytes: content.bytes });
      return assetId;
    },
    derivedOutputs: async (_ownerId, runId) =>
      derived
        .filter((d) => d.runId === runId)
        .map((d) => ({ assetId: d.assetId, derivedFromAssetId: d.derivedFromAssetId })),
    outputBytes: async (_ownerId, assetId) => {
      const body = bytes.get(assetId);
      return body === undefined ? null : { bytes: body, contentType: 'image/jpeg' };
    },
    archiveAssets: async (_tx, ownerId, assetIds) => {
      archived.push({ ownerId, assetIds: [...assetIds] });
    },
    uploadInspirationImage: async (ownerId, image) => {
      const assetId =
        `00000000-0000-7000-8000-b${String(uploadedInspirationImages.length + 1).padStart(11, '0')}` as AssetId;
      uploadedInspirationImages.push({ ownerId, contentType: image.contentType, assetId });
      return assetId;
    },
  };
}
export function fakePersonas(identities: Record<string, IdentityReferences>): PersonasPort {
  return { identityReferences: async (_ownerId, personaId) => identities[personaId] ?? null };
}
export function fakeAdapters(): ModeAdapters & {
  planner: (mode: string) => ModePlanner;
  renderer: (mode: string) => ModeRenderer;
  plan: ModePlanner['plan'];
  render: ModeRenderer['render'];
  planCalls: number;
  renderCalls: {
    slotIndex: number;
    anchorUrl: string | null;
    resume: ProviderTask | null;
  }[];
} {
  const adapters = {
    planCalls: 0,
    renderCalls: [] as {
      slotIndex: number;
      anchorUrl: string | null;
      resume: ProviderTask | null;
    }[],
    plan: (async ({ run }) =>
      run.slots.map((slot) => ({
        title: `Scene ${slot.index}`,
        plan: { prompt: `p${slot.index}` },
      }))) as ModePlanner['plan'],
    render: (async () => ({
      kind: 'delivered',
      content: { bytes: new Uint8Array([1]), contentType: 'image/jpeg' },
    })) as ModeRenderer['render'],
    planner: () => ({
      plan: async (context: Parameters<ModePlanner['plan']>[0]) => {
        adapters.planCalls += 1;
        return adapters.plan(context);
      },
    }),
    renderer: () => ({
      render: async (context: Parameters<ModeRenderer['render']>[0]) => {
        adapters.renderCalls.push({
          slotIndex: context.slot.index,
          anchorUrl: context.references.anchorUrl,
          resume: context.resume,
        });
        return adapters.render(context);
      },
    }),
  };
  return adapters;
}
export type FakeProviderCall = {
  callId: string;
  runId: RunId;
  slotIndex: number;
  status: 'open' | 'succeeded' | 'failed' | 'cancelled';
  submitted: ProviderTask | null;
  errorCode?: string;
};
export function fakeProviderCalls(
  options: {
    limit?: number;
  } = {},
): ProviderCallsPort & {
  calls: FakeProviderCall[];
} {
  const calls: FakeProviderCall[] = [];
  return {
    calls,
    openRenderCall: async ({ runId, slotIndex }) => {
      const open = calls.find(
        (call) => call.runId === runId && call.slotIndex === slotIndex && call.status === 'open',
      );
      if (open) return { callId: open.callId, submitted: open.submitted };
      if (calls.filter((call) => call.status === 'open').length >= (options.limit ?? Infinity)) return null;
      const call: FakeProviderCall = {
        callId: `call-${calls.length + 1}`,
        runId,
        slotIndex,
        status: 'open',
        submitted: null,
      };
      calls.push(call);
      return { callId: call.callId, submitted: null };
    },
    recordSubmitted: async (callId, task) => {
      calls.find((call) => call.callId === callId)!.submitted = task;
    },
    closeRenderCall: async (callId, outcome, errorCode) => {
      const call = calls.find((candidate) => candidate.callId === callId)!;
      call.status = outcome;
      if (errorCode) call.errorCode = errorCode;
    },
    closeOpenRenderCalls: async (_tx, runId, slotIndex, outcome) => {
      for (const call of calls) {
        if (call.runId !== runId || call.status !== 'open') continue;
        if (slotIndex !== null && call.slotIndex !== slotIndex) continue;
        call.status = outcome;
      }
    },
    listCancelledRenderCalls: async (runId) =>
      calls
        .filter((call) => call.runId === runId && call.status === 'cancelled' && call.submitted !== null)
        .map((call) => ({
          slotIndex: call.slotIndex,
          provider: call.submitted!.provider,
          taskId: call.submitted!.taskId,
        })),
  };
}
export function fakeProviderTaskCancel(
  outcome: ProviderTaskCancelOutcome | AppError = 'cancelled',
): ProviderTaskCancelPort & {
  calls: {
    provider: string;
    taskId: string;
  }[];
} {
  const calls: {
    provider: string;
    taskId: string;
  }[] = [];
  return {
    calls,
    cancel: async ({ provider, taskId }) => {
      calls.push({ provider, taskId });
      if (outcome instanceof AppError) throw outcome;
      return outcome;
    },
  };
}
export function fakeStuckRuns(ids: readonly RunId[] = []): StuckRunsPort {
  return { findStuckRuns: async () => ids };
}
type CursorLike = {
  readonly createdAt: Date;
  readonly id: string;
};
function promptOf(plan: Record<string, unknown> | null): string | null {
  const prompt = plan?.prompt;
  return typeof prompt === 'string' ? prompt : null;
}
function compareNewestFirst(a: CursorLike, b: CursorLike): number {
  const byTime = b.createdAt.getTime() - a.createdAt.getTime();
  if (byTime !== 0) return byTime;
  return a.id > b.id ? -1 : a.id < b.id ? 1 : 0;
}
function isAfterCursor(candidate: CursorLike, cursor: Cursor): boolean {
  const cursorTime = new Date(cursor.createdAt).getTime();
  const time = candidate.createdAt.getTime();
  if (time !== cursorTime) return time < cursorTime;
  return candidate.id < cursor.id;
}
function paginate<Item extends CursorLike>(
  sorted: readonly Item[],
  page: {
    cursor?: string;
    limit: number;
  },
): Page<Item> {
  const eligible = page.cursor ? sorted.filter((item) => isAfterCursor(item, decodeCursor(page.cursor!))) : sorted;
  const items = eligible.slice(0, page.limit);
  const last = items.at(-1);
  const nextCursor =
    eligible.length > page.limit && last
      ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id })
      : null;
  return { items, nextCursor };
}
export function inMemoryRunQueries(runs: ReturnType<typeof inMemoryRuns>): RunQueries {
  return {
    getRun: async (ownerId, runId) => {
      const state = runs
        .all()
        .find((run) => run.id === runId && run.ownerId === ownerId && run.deletedAt === null);
      return state?.toState() ?? null;
    },
    getAnyRun: async (runId) =>
      runs
        .all()
        .find((run) => run.id === runId)
        ?.toState() ?? null,
    listChildrenOf: async (runId) =>
      runs
        .all()
        .map((run) => run.toState())
        .filter((state) => state.lineage.parentRunId === runId)
        .filter((state) => state.deletedAt === null)
        .sort(compareNewestFirst),
    listRuns: async (ownerId, filter: RunListFilter) => {
      const matching = runs
        .all()
        .map((run) => run.toState())
        .filter((state) => state.ownerId === ownerId)
        .filter((state) => state.deletedAt === null)
        .filter((state) => filter.surface === undefined || state.surface === filter.surface)
        .filter(
          (state) => filter.subjectPersonaId === undefined || state.subjectPersonaId === filter.subjectPersonaId,
        )
        .filter((state) => filter.status === undefined || state.status === filter.status)
        .sort(compareNewestFirst);
      return paginate(matching, filter);
    },
  };
}
export function inMemoryAdminRunQueries(
  runs: ReturnType<typeof inMemoryRuns>,
  providerCalls: readonly ProviderCallRecord[] = [],
): AdminRunQueries {
  return {
    async findSlotByAssetId(assetId) {
      for (const state of runs.all().map((run) => run.toState())) {
        const slot = state.slots.find((candidate) => candidate.assetId === assetId);
        if (slot) {
          const runPrompt =
            typeof state.input === 'object' && state.input !== null && 'prompt' in state.input
              ? (
                  state.input as {
                    readonly prompt: unknown;
                  }
                ).prompt
              : null;
          return {
            runId: state.id,
            mode: state.mode,
            model: state.renderModel,
            prompt: promptOf(slot.plan),
            runPrompt: typeof runPrompt === 'string' ? runPrompt : null,
          };
        }
      }
      return null;
    },
    listQueue: async (filter: AdminRunListFilter) => {
      const matching = runs
        .all()
        .map((run) => run.toState())
        .filter((state) => filter.status === undefined || state.status === filter.status)
        .filter((state) => filter.ownerId === undefined || state.ownerId === filter.ownerId)
        .filter((state) => filter.mode === undefined || state.mode === filter.mode)
        .sort(compareNewestFirst);
      return paginate(matching, filter);
    },
    countQueue: async (filter: Omit<AdminRunListFilter, 'cursor' | 'limit'>) =>
      runs
        .all()
        .map((run) => run.toState())
        .filter((state) => filter.status === undefined || state.status === filter.status)
        .filter((state) => filter.ownerId === undefined || state.ownerId === filter.ownerId)
        .filter((state) => filter.mode === undefined || state.mode === filter.mode).length,
    countForOwner: async (ownerId) => runs.all().filter((run) => run.toState().ownerId === ownerId).length,
    getRunTrace: async (runId) => {
      const state = runs
        .all()
        .find((run) => run.id === runId)
        ?.toState();
      if (!state) return null;
      return { run: state, providerCalls: providerCalls.filter((call) => call.runId === runId) };
    },
    providerUsage: async (since) => {
      const counts = new Map<string, ProviderUsageCount>();
      for (const call of providerCalls) {
        if (call.startedAt < since) continue;
        const key = `${call.provider}:${call.status}`;
        const existing = counts.get(key);
        counts.set(key, { provider: call.provider, status: call.status, count: (existing?.count ?? 0) + 1 });
      }
      return [...counts.values()];
    },
    providerFallbacks: async (since) => {
      const runsByProvider = new Map<string, Set<string>>();
      for (const call of providerCalls) {
        if (call.startedAt < since || !call.isFallback || call.status !== 'succeeded') continue;
        const existing = runsByProvider.get(call.provider) ?? new Set<string>();
        existing.add(call.runId);
        runsByProvider.set(call.provider, existing);
      }
      return [...runsByProvider.entries()].map(([provider, runIds]) => ({
        provider: provider as Provider,
        count: runIds.size,
      }));
    },
  };
}
export function fakeRunLifecycle(): RunLifecyclePort & {
  ended: {
    runId: RunId;
    status: string;
  }[];
} {
  const ended: {
    runId: RunId;
    status: string;
  }[] = [];
  return {
    ended,
    runEnded: async (_tx, run) => {
      ended.push({ runId: run.id, status: run.status });
    },
  };
}
export function inMemoryModeSettings(initial: Record<string, ModeAvailability> = {}): ModeSettingsRepository {
  const overrides = new Map<string, ModeAvailability>(Object.entries(initial));
  return {
    overrides: async () => new Map(overrides),
    async setAvailability(mode, availability) {
      if (availability === null) overrides.delete(mode);
      else overrides.set(mode, availability);
    },
  };
}
export function inMemoryProviderSettings(initial: ProviderRouting = []): ProviderSettingsRepository {
  let routing = initial;
  return {
    routing: async () => routing,
    async replaceRouting(next) {
      routing = next;
    },
  };
}
export function fakeProviderDirectory(providers: readonly ProviderDescription[]): ProviderDirectoryPort {
  return { list: () => providers };
}
