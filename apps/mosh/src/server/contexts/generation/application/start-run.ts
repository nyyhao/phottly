import { requireConfiguredMode, type ReadAvailability } from './model-availability';
import type { Actor, Clock, IdGenerator, JobQueue, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import type { PersonaId, RunId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { priceRun, type PricingPolicy } from '../domain/models/pricing';
import { GenerationRun } from '../domain/run/generation-run';
import type { RunOrigin, RunStatus, Surface } from '../domain/vocabulary';
import { generationErrors } from './errors';
import {
  assertSubjectRule,
  moderatedTexts,
  parseInput,
  resolveDefinition,
  resolveModel,
  resolveOutputs,
  resolveReferences,
  resolveSurface,
} from './run-request';
import { GENERATION_TASKS } from './tasks';
import type {
  AccountsPort,
  CreditsPort,
  EntitlementsPort,
  ModerationPort,
  ModeSettingsRepository,
  ReferencesPort,
  RunRepository,
} from './ports';
export type StartRunCommand = {
  readonly actor: Actor;
  readonly mode: string;
  readonly surface?: Surface;
  readonly subjectPersonaId: PersonaId | null;
  readonly outputs?: number;
  readonly model?: string;
  readonly input: unknown;
  readonly clientRequestId: string | null;
  readonly origin: RunOrigin;
  readonly workflow?: {
    readonly workflowRunId: WorkflowRunId;
    readonly workflowNodeId: string;
  };
};
export type StartRunResult = {
  readonly runId: RunId;
  readonly status: RunStatus;
  readonly chargedCredits: number;
  readonly created: boolean;
};
export type StartRunDeps = {
  readonly availability?: ReadAvailability;
  readonly modeSettings: Pick<ModeSettingsRepository, 'overrides'>;
  readonly uow: UnitOfWork;
  readonly runs: RunRepository;
  readonly credits: CreditsPort;
  readonly accounts: AccountsPort;
  readonly entitlements: EntitlementsPort;
  readonly moderation: ModerationPort;
  readonly references: ReferencesPort;
  readonly queue: JobQueue;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly pricingPolicy: PricingPolicy;
};
export const makeStartRun =
  (deps: StartRunDeps) =>
  async (command: StartRunCommand): Promise<StartRunResult> => {
    const { actor } = command;
    if (actor.kind !== 'user') throw generationErrors.actorNotUser();
    const ownerId = actor.userId;
    if (command.clientRequestId !== null) {
      const existing = await deps.runs.findByClientRequestId(ownerId, command.clientRequestId);
      if (existing) return existingResult(existing);
    }
    const [overrides, availability] = await Promise.all([deps.modeSettings.overrides(), deps.availability?.()]);
    const definition = requireConfiguredMode(
      resolveDefinition(command.mode, actor.isAdmin, overrides),
      availability,
    );
    const input = parseInput(definition, command.input, actor.isAdmin);
    const surface = resolveSurface(definition, command.surface);
    if ((surface === 'workflow') !== (command.workflow !== undefined))
      throw generationErrors.workflowLineageMismatch();
    assertSubjectRule(definition, command.subjectPersonaId);
    const outputs = resolveOutputs(definition, command.outputs);
    const model = resolveModel(definition, command.model, input);
    const teaser = input.teaser === true;
    if (teaser && !definition.access.teaserEligible) throw generationErrors.teaserNotEligible();
    await deps.moderation.assertNotBlocked(ownerId);
    await deps.accounts.assertMayGenerate(ownerId, definition.access.accountGuards);
    const { entitlement } = definition.access;
    if (entitlement !== null && !(await deps.entitlements.entitlements(ownerId)).has(entitlement)) {
      throw generationErrors.entitlementMissing(entitlement);
    }
    const referencedAssets = await resolveReferences(
      deps.references,
      ownerId,
      definition,
      input,
      command.subjectPersonaId,
    );
    const runId = deps.ids.newId() as RunId;
    const texts = moderatedTexts(definition, input);
    if (texts.length > 0) await deps.moderation.checkPrompt({ userId: ownerId, runId, texts });
    if (definition.moderation.images === 'all_references' && referencedAssets.length > 0) {
      await deps.moderation.checkImages({ userId: ownerId, runId, assetIds: referencedAssets });
    }
    const price = priceRun({
      model,
      renderSpec: definition.pricing.renderSpec(input),
      outputs,
      hasPlanningFee: definition.pricing.planningFee,
      policy: deps.pricingPolicy,
    });
    const free = teaser || definition.pricing.charge === 'free';
    const chargedCredits = free ? 0 : price.chargedCredits;
    return deps.uow.run(async (tx) => {
      if (command.clientRequestId !== null) {
        const existing = await deps.runs.findByClientRequestId(ownerId, command.clientRequestId, tx);
        if (existing) return existingResult(existing);
      }
      if (teaser) await deps.accounts.claimTeaser(tx, ownerId, runId);
      const chargeEntryId =
        chargedCredits > 0
          ? await deps.credits.spendForRun(tx, {
              userId: ownerId,
              runId,
              credits: chargedCredits,
              idempotencyKey: `run:${runId}:charge`,
            })
          : null;
      const run = GenerationRun.create(
        {
          id: runId,
          ownerId,
          mode: definition.key,
          modeVersion: definition.version,
          surface,
          subjectPersonaId: command.subjectPersonaId,
          origin: command.origin,
          clientRequestId: command.clientRequestId,
          input,
          renderModel: model,
          requestedOutputs: outputs,
          pricing: {
            chargedCredits,
            planningFeeCredits: price.planningFeeCredits,
            perOutputCredits: price.perOutputCredits,
            chargeEntryId,
            allowance: null,
            teaser,
          },
          lineage: {
            parentRunId: null,
            parentSlotIndex: null,
            workflowRunId: command.workflow?.workflowRunId ?? null,
            workflowNodeId: command.workflow?.workflowNodeId ?? null,
          },
        },
        deps.clock.now(),
      );
      await deps.runs.insert(tx, run);
      await enqueueTask(deps.queue, tx, GENERATION_TASKS.executeRun, { runId });
      return { runId, status: run.status, chargedCredits, created: true };
    });
  };
function existingResult(run: GenerationRun): StartRunResult {
  return { runId: run.id, status: run.status, chargedCredits: run.pricing.chargedCredits, created: false };
}
