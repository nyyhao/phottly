import { requireConfiguredMode, type ReadAvailability } from './model-availability';
import type { Actor, Clock, IdGenerator, JobQueue, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import type { RunId } from '@/server/kernel/domain/brand';
import { corruptRun } from '../domain/errors';
import { priceRun, type PricingPolicy } from '../domain/models/pricing';
import { GenerationRun } from '../domain/run/generation-run';
import type { RunStatus } from '../domain/vocabulary';
import { generationErrors } from './errors';
import type {
  AccountsPort,
  CreditsPort,
  EntitlementsPort,
  ModerationPort,
  ModeSettingsRepository,
  ReferencesPort,
  RunQueries,
  RunRepository,
} from './ports';
import { resolveDefinition, resolveReferences } from './run-request';
import { GENERATION_TASKS } from './tasks';
export type RegenerateSlotCommand = {
  readonly actor: Actor;
  readonly runId: RunId;
  readonly slotIndex: number;
  readonly clientRequestId: string | null;
};
export type RegenerateSlotResult = {
  readonly runId: RunId;
  readonly status: RunStatus;
  readonly chargedCredits: number;
  readonly created: boolean;
};
export type RegenerateSlotDeps = {
  readonly availability?: ReadAvailability;
  readonly modeSettings: Pick<ModeSettingsRepository, 'overrides'>;
  readonly uow: UnitOfWork;
  readonly runs: RunRepository;
  readonly runQueries: RunQueries;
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
export const makeRegenerateSlot =
  (deps: RegenerateSlotDeps) =>
  async (command: RegenerateSlotCommand): Promise<RegenerateSlotResult> => {
    const { actor } = command;
    if (actor.kind !== 'user') throw generationErrors.actorNotUser();
    const ownerId = actor.userId;
    if (command.clientRequestId !== null) {
      const existing = await deps.runs.findByClientRequestId(ownerId, command.clientRequestId);
      if (existing) return existingResult(existing);
    }
    const parent = await deps.runQueries.getRun(ownerId, command.runId);
    if (!parent) throw generationErrors.runNotFound();
    const [overrides, availability] = await Promise.all([deps.modeSettings.overrides(), deps.availability?.()]);
    const definition = requireConfiguredMode(
      resolveDefinition(parent.mode, actor.isAdmin, overrides),
      availability,
    );
    if (!definition.regeneration.allowed) {
      throw generationErrors.regenerationNotAllowed(definition.key, definition.regeneration.reason);
    }
    if (parent.modeVersion !== definition.version) throw generationErrors.slotNotRegenerable(command.slotIndex);
    const slot = parent.slots[command.slotIndex];
    if (!slot || slot.status !== 'delivered' || slot.plan === null)
      throw generationErrors.slotNotRegenerable(command.slotIndex);
    const model = parent.renderModel;
    if (model === null) throw corruptRun('a regenerable run has no render model', { runId: parent.id });
    if (!definition.models.allowed.includes(model)) throw generationErrors.modelNotAllowed(model);
    await deps.moderation.assertNotBlocked(ownerId);
    await deps.accounts.assertMayGenerate(ownerId, definition.access.accountGuards);
    const { entitlement } = definition.access;
    if (entitlement !== null && !(await deps.entitlements.entitlements(ownerId)).has(entitlement)) {
      throw generationErrors.entitlementMissing(entitlement);
    }
    await resolveReferences(deps.references, ownerId, definition, parent.input, parent.subjectPersonaId);
    const price = priceRun({
      model,
      renderSpec: definition.pricing.renderSpec(parent.input),
      outputs: 1,
      hasPlanningFee: false,
      policy: deps.pricingPolicy,
    });
    const runId = deps.ids.newId() as RunId;
    return deps.uow.run(async (tx) => {
      if (command.clientRequestId !== null) {
        const existing = await deps.runs.findByClientRequestId(ownerId, command.clientRequestId, tx);
        if (existing) return existingResult(existing);
      }
      const allowanceUsed = await deps.entitlements.tryUseAllowance(tx, ownerId, 'maison_regen');
      const chargedCredits = allowanceUsed ? 0 : price.chargedCredits;
      const chargeEntryId =
        !allowanceUsed && chargedCredits > 0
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
          mode: parent.mode,
          modeVersion: parent.modeVersion,
          surface: parent.surface,
          subjectPersonaId: parent.subjectPersonaId,
          origin: parent.origin,
          clientRequestId: command.clientRequestId,
          input: parent.input,
          renderModel: model,
          requestedOutputs: 1,
          plans: [{ title: slot.title, plan: slot.plan }],
          pricing: {
            chargedCredits,
            planningFeeCredits: price.planningFeeCredits,
            perOutputCredits: price.perOutputCredits,
            chargeEntryId,
            allowance: allowanceUsed ? 'maison_regen' : null,
            teaser: false,
          },
          lineage: {
            parentRunId: parent.id,
            parentSlotIndex: command.slotIndex,
            workflowRunId: null,
            workflowNodeId: null,
          },
        },
        deps.clock.now(),
      );
      await deps.runs.insert(tx, run);
      await enqueueTask(deps.queue, tx, GENERATION_TASKS.executeRun, { runId });
      return { runId, status: run.status, chargedCredits, created: true };
    });
  };
function existingResult(run: GenerationRun): RegenerateSlotResult {
  return { runId: run.id, status: run.status, chargedCredits: run.pricing.chargedCredits, created: false };
}
