import { requireConfiguredMode, type ReadAvailability } from './model-availability';
import type { Actor } from '@/server/kernel/application/ports';
import type { PersonaId } from '@/server/kernel/domain/brand';
import type { ModelKey } from '../domain/models/model-keys';
import { priceRun, type PricingPolicy } from '../domain/models/pricing';
import type { Surface } from '../domain/vocabulary';
import { generationErrors } from './errors';
import type { EntitlementsPort, ModeSettingsRepository } from './ports';
import {
  assertSubjectRule,
  parseInput,
  resolveDefinition,
  resolveModel,
  resolveOutputs,
  resolveSurface,
} from './run-request';
export type QuoteRunDraft = {
  readonly mode: string;
  readonly surface?: Surface;
  readonly subjectPersonaId: PersonaId | null;
  readonly outputs?: number;
  readonly model?: string;
  readonly input: unknown;
};
export type QuoteRunResult = {
  readonly chargedCredits: number;
  readonly planningFeeCredits: number;
  readonly perOutputCredits: number;
  readonly outputs: number;
  readonly model: ModelKey;
};
export type QuoteRunDeps = {
  readonly availability?: ReadAvailability;
  readonly modeSettings: Pick<ModeSettingsRepository, 'overrides'>;
  readonly entitlements: EntitlementsPort;
  readonly pricingPolicy: PricingPolicy;
};
export const makeQuoteRun =
  (deps: QuoteRunDeps) =>
  async (actor: Actor, draft: QuoteRunDraft): Promise<QuoteRunResult> => {
    if (actor.kind !== 'user') throw generationErrors.actorNotUser();
    const [overrides, availability] = await Promise.all([deps.modeSettings.overrides(), deps.availability?.()]);
    const definition = requireConfiguredMode(
      resolveDefinition(draft.mode, actor.isAdmin, overrides),
      availability,
    );
    const input = parseInput(definition, draft.input, actor.isAdmin);
    resolveSurface(definition, draft.surface);
    assertSubjectRule(definition, draft.subjectPersonaId);
    const outputs = resolveOutputs(definition, draft.outputs);
    const model = resolveModel(definition, draft.model, input);
    const teaser = input.teaser === true;
    if (teaser && !definition.access.teaserEligible) throw generationErrors.teaserNotEligible();
    const { entitlement } = definition.access;
    if (entitlement !== null && !(await deps.entitlements.entitlements(actor.userId)).has(entitlement)) {
      throw generationErrors.entitlementMissing(entitlement);
    }
    const price = priceRun({
      model,
      renderSpec: definition.pricing.renderSpec(input),
      outputs,
      hasPlanningFee: definition.pricing.planningFee,
      policy: deps.pricingPolicy,
    });
    const free = teaser || definition.pricing.charge === 'free';
    return {
      chargedCredits: free ? 0 : price.chargedCredits,
      planningFeeCredits: price.planningFeeCredits,
      perOutputCredits: price.perOutputCredits,
      outputs,
      model,
    };
  };
