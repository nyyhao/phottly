import { pricingPolicy } from '@/server/contexts/billing/domain/models/pricing';
import type { ModelKey } from '@/server/contexts/generation/domain/models/model-keys';
import { priceRun } from '@/server/contexts/generation/domain/models/pricing';
import type { StartableModeDefinition } from '@/server/contexts/generation/domain/modes/mode-definition';
import type { ModeInput } from '@/server/contexts/generation/domain/run/generation-run';
export function modeCreditCost<Input extends ModeInput>(
  definition: StartableModeDefinition<Input>,
  run: {
    readonly outputs: number;
    readonly model: ModelKey;
    readonly input?: Input;
  },
): number {
  if (definition.pricing.charge === 'free') return 0;
  return priceRun({
    model: run.model,
    renderSpec: definition.pricing.renderSpec(run.input ?? ({} as Input)),
    outputs: run.outputs,
    hasPlanningFee: definition.pricing.planningFee,
    policy: pricingPolicy(),
  }).chargedCredits;
}
