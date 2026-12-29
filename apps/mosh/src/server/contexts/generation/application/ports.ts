import type { Page } from '@/server/kernel/application/cursor';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, LedgerEntryId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { ModelKey } from '../domain/models/model-keys';
import type { ModeAvailability, ModeAvailabilityOverrides } from '../domain/modes/availability';
import type {
  AccountGuard,
  ModeEntitlement,
  OutputKind,
  ReferenceAssetPurpose,
} from '../domain/modes/mode-definition';
import type { ModeKey, StartableModeKey } from '../domain/modes/mode-keys';
import type { GenerationRun, GenerationRunState, PlannedSlot } from '../domain/run/generation-run';
import type { ProviderRouting } from '../domain/providers/routing';
import type { RunSlot } from '../domain/run/run-slot';
import type {
  Allowance,
  FailureCode,
  Provider,
  ProviderCallStage,
  ProviderCallStatus,
  RunStatus,
  Surface,
} from '../domain/vocabulary';
export interface RunRepository {
  insert(tx: Transaction, run: GenerationRun): Promise<void>;
  getForUpdate(tx: Transaction, runId: RunId): Promise<GenerationRun | null>;
  save(tx: Transaction, run: GenerationRun): Promise<void>;
  findByClientRequestId(ownerId: UserId, clientRequestId: string, tx?: Transaction): Promise<GenerationRun | null>;
}
export interface CreditsPort {
  spendForRun(
    tx: Transaction,
    movement: {
      userId: UserId;
      runId: RunId;
      credits: number;
      idempotencyKey: string;
    },
  ): Promise<LedgerEntryId>;
  refundRun(
    tx: Transaction,
    movement: {
      userId: UserId;
      runId: RunId;
      credits: number;
      idempotencyKey: string;
    },
  ): Promise<LedgerEntryId>;
}
export interface RunLifecyclePort {
  runEnded(tx: Transaction, run: GenerationRunState): Promise<void>;
}
export interface AccountsPort {
  assertMayGenerate(userId: UserId, guards: readonly AccountGuard[]): Promise<void>;
  claimTeaser(tx: Transaction, userId: UserId, runId: RunId): Promise<void>;
  releaseTeaser(tx: Transaction, userId: UserId, runId: RunId): Promise<void>;
}
export interface EntitlementsPort {
  entitlements(userId: UserId): Promise<ReadonlySet<ModeEntitlement>>;
  tryUseAllowance(tx: Transaction, userId: UserId, allowance: Allowance): Promise<boolean>;
  releaseAllowance(tx: Transaction, userId: UserId, allowance: Allowance): Promise<void>;
}
export interface ModerationPort {
  assertNotBlocked(userId: UserId): Promise<void>;
  checkPrompt(check: { userId: UserId; runId: RunId; texts: readonly string[] }): Promise<void>;
  checkImages(check: { userId: UserId; runId: RunId; assetIds: readonly AssetId[] }): Promise<void>;
  checkOutput(check: {
    userId: UserId;
    runId: RunId;
    slotIndex: number;
    content: GeneratedContent;
  }): Promise<'allowed' | 'blocked'>;
  recordProviderRefusal(refusal: {
    userId: UserId;
    runId: RunId;
    slotIndex: number;
    mode: string;
    model: string;
  }): Promise<void>;
}
export type ResolvedAsset = {
  readonly id: AssetId;
  readonly mediaType: OutputKind;
  readonly purpose: ReferenceAssetPurpose;
};
export interface ReferencesPort {
  findAssets(ownerId: UserId, assetIds: readonly AssetId[]): Promise<readonly ResolvedAsset[]>;
  findPersonas(ownerId: UserId, personaIds: readonly PersonaId[]): Promise<ReadonlySet<PersonaId>>;
}
export type GeneratedContent = {
  readonly bytes: Uint8Array;
  readonly contentType: string;
};
export type DerivedOutputRef = {
  readonly assetId: AssetId;
  readonly derivedFromAssetId: AssetId | null;
};
export interface MediaPort {
  signForProvider(ownerId: UserId, assetIds: readonly AssetId[]): Promise<ReadonlyMap<AssetId, string>>;
  deliveryUrls(ownerId: UserId, assetIds: readonly AssetId[]): Promise<ReadonlyMap<AssetId, string>>;
  storeGeneratedOutput(output: {
    ownerId: UserId;
    runId: RunId;
    slotIndex: number;
    mediaType: OutputKind;
    content: GeneratedContent;
  }): Promise<AssetId>;
  storeDerivedOutput(output: {
    ownerId: UserId;
    runId: RunId;
    mediaType: OutputKind;
    derivedFromAssetId: AssetId | null;
    content: GeneratedContent;
  }): Promise<AssetId>;
  derivedOutputs(ownerId: UserId, runId: RunId): Promise<readonly DerivedOutputRef[]>;
  outputBytes(
    ownerId: UserId,
    assetId: AssetId,
  ): Promise<{
    bytes: Uint8Array;
    contentType: string;
  } | null>;
  archiveAssets(tx: Transaction, ownerId: UserId, assetIds: readonly AssetId[]): Promise<void>;
  uploadInspirationImage(
    ownerId: UserId,
    image: {
      readonly bytes: Uint8Array;
      readonly contentType: string;
    },
  ): Promise<AssetId>;
}
export type LinkImageResolution = {
  readonly bytes: Uint8Array;
  readonly contentType: string;
  readonly sourceUrl: string;
};
export interface LinkImageResolver {
  resolve(url: string): Promise<LinkImageResolution | null>;
}
export type IdentityReferences = {
  readonly anchorAssetId: AssetId;
  readonly angleAssetIds: readonly AssetId[];
};
export interface PersonasPort {
  identityReferences(ownerId: UserId, personaId: PersonaId): Promise<IdentityReferences | null>;
}
export type SignedIdentity = {
  readonly anchorUrl: string;
  readonly angleUrls: readonly string[];
};
export type RunReferences = {
  readonly subject: SignedIdentity | null;
  readonly assets: Readonly<Record<string, readonly string[]>>;
  readonly personas: Readonly<Record<string, SignedIdentity>>;
  readonly anchorUrl: string | null;
};
export interface ModePlanner {
  plan(context: {
    readonly run: GenerationRunState;
    readonly references: RunReferences;
  }): Promise<readonly PlannedSlot[]>;
}
export type ProviderTask = {
  readonly provider: Provider;
  readonly taskId: string;
  readonly isFallback: boolean;
};
export type RenderResult =
  | {
      readonly kind: 'delivered';
      readonly content: GeneratedContent;
    }
  | {
      readonly kind: 'refused';
    }
  | {
      readonly kind: 'failed';
      readonly failureCode: FailureCode;
    };
export interface ModeRenderer {
  render(context: {
    readonly run: GenerationRunState;
    readonly slot: RunSlot;
    readonly model: ModelKey;
    readonly references: RunReferences;
    readonly resume: ProviderTask | null;
    readonly onSubmitted: (task: ProviderTask) => Promise<void>;
  }): Promise<RenderResult>;
}
export interface ModeAdapters {
  planner(mode: StartableModeKey): ModePlanner;
  renderer(mode: StartableModeKey): ModeRenderer;
}
export interface ProviderCallsPort {
  openRenderCall(call: { runId: RunId; slotIndex: number; model: ModelKey }): Promise<{
    readonly callId: string;
    readonly submitted: ProviderTask | null;
  } | null>;
  recordSubmitted(callId: string, task: ProviderTask): Promise<void>;
  closeRenderCall(
    callId: string,
    outcome: 'succeeded' | 'failed' | 'cancelled',
    errorCode?: FailureCode,
  ): Promise<void>;
  closeOpenRenderCalls(
    tx: Transaction,
    runId: RunId,
    slotIndex: number | null,
    outcome: 'failed' | 'cancelled',
  ): Promise<void>;
  listCancelledRenderCalls(runId: RunId): Promise<readonly CancellableProviderCall[]>;
}
export type CancellableProviderCall = {
  readonly slotIndex: number;
  readonly provider: Provider;
  readonly taskId: string;
};
export type ProviderTaskCancelOutcome = 'cancelled' | 'unsupported';
export interface ProviderTaskCancelPort {
  cancel(call: { readonly provider: Provider; readonly taskId: string }): Promise<ProviderTaskCancelOutcome>;
}
export interface StuckRunsPort {
  findStuckRuns(updatedBefore: Date): Promise<readonly RunId[]>;
}
export type RunListFilter = {
  readonly surface?: Surface;
  readonly subjectPersonaId?: PersonaId;
  readonly status?: RunStatus;
  readonly cursor?: string;
  readonly limit: number;
};
export interface RunQueries {
  getRun(ownerId: UserId, runId: RunId): Promise<GenerationRunState | null>;
  getAnyRun(runId: RunId): Promise<GenerationRunState | null>;
  listChildrenOf(runId: RunId): Promise<readonly GenerationRunState[]>;
  listRuns(ownerId: UserId, filter: RunListFilter): Promise<Page<GenerationRunState>>;
}
export type AdminRunListFilter = {
  readonly status?: RunStatus;
  readonly ownerId?: UserId;
  readonly mode?: ModeKey;
  readonly cursor?: string;
  readonly limit: number;
};
export type ProviderCallRecord = {
  readonly id: string;
  readonly runId: RunId;
  readonly slotIndex: number | null;
  readonly stage: ProviderCallStage;
  readonly provider: Provider;
  readonly status: ProviderCallStatus;
  readonly model: string;
  readonly taskId: string | null;
  readonly attempt: number;
  readonly isFallback: boolean;
  readonly errorCode: FailureCode | null;
  readonly request: unknown | null;
  readonly errorDetail: string | null;
  readonly startedAt: Date;
  readonly finishedAt: Date | null;
};
export type RunTraceRecord = {
  readonly run: GenerationRunState;
  readonly providerCalls: readonly ProviderCallRecord[];
};
export type ProviderUsageCount = {
  readonly provider: Provider;
  readonly status: ProviderCallStatus;
  readonly count: number;
};
export type SlotPromptRecord = {
  readonly runId: RunId;
  readonly mode: ModeKey;
  readonly model: ModelKey | null;
  readonly prompt: string | null;
  readonly runPrompt: string | null;
};
export interface AdminRunQueries {
  listQueue(filter: AdminRunListFilter): Promise<Page<GenerationRunState>>;
  countQueue(filter: Omit<AdminRunListFilter, 'cursor' | 'limit'>): Promise<number>;
  countForOwner(ownerId: UserId): Promise<number>;
  getRunTrace(runId: RunId): Promise<RunTraceRecord | null>;
  providerUsage(since: Date): Promise<readonly ProviderUsageCount[]>;
  providerFallbacks(since: Date): Promise<
    readonly {
      readonly provider: Provider;
      readonly count: number;
    }[]
  >;
  findSlotByAssetId(assetId: AssetId): Promise<SlotPromptRecord | null>;
}
export interface ModeSettingsRepository {
  overrides(): Promise<ModeAvailabilityOverrides>;
  setAvailability(mode: StartableModeKey, availability: ModeAvailability | null, by: UserId): Promise<void>;
}
export interface ProviderSettingsRepository {
  routing(): Promise<ProviderRouting>;
  replaceRouting(routing: ProviderRouting, by: UserId): Promise<void>;
}
export type ProviderDescription = {
  readonly id: Provider;
  readonly label: string;
  readonly configured: boolean;
  readonly credentialEnv: readonly string[];
  readonly imageModels: readonly ModelKey[];
  readonly videoModels: readonly ModelKey[];
  readonly textModels: readonly string[];
};
export interface ProviderDirectoryPort {
  list(): readonly ProviderDescription[];
}
