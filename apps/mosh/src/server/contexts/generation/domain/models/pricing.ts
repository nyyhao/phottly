import { providerUsdCostForRenderSpec } from './catalog';
import type { ModelKey } from './model-keys';
import type { RenderSpec } from './render-spec';
export const PLANNING_PROVIDER_USD_COST = 0.02;
const CREDIT_ROUNDING_STEP = 5;
export type PricingPolicy = {
  readonly netUsdPerCredit: number;
  readonly targetGrossMargin: number;
};
export type RunPrice = {
  readonly chargedCredits: number;
  readonly planningFeeCredits: number;
  readonly perOutputCredits: number;
};
export type RunPriceInput = {
  readonly model: ModelKey;
  readonly renderSpec: RenderSpec;
  readonly outputs: number;
  readonly hasPlanningFee: boolean;
  readonly policy: PricingPolicy;
};
function creditsForProviderUsd(providerUsd: number, policy: PricingPolicy): number {
  if (providerUsd <= 0 || policy.netUsdPerCredit <= 0) {
    return 0;
  }
  const requiredRevenueUsd = providerUsd / (1 - policy.targetGrossMargin);
  const rawCredits = requiredRevenueUsd / policy.netUsdPerCredit;
  return Math.ceil(rawCredits / CREDIT_ROUNDING_STEP) * CREDIT_ROUNDING_STEP;
}
export function priceRun(input: RunPriceInput): RunPrice {
  const providerUsdPerOutput = providerUsdCostForRenderSpec(input.model, input.renderSpec);
  const perOutputCredits = creditsForProviderUsd(providerUsdPerOutput, input.policy);
  const planningFeeCredits = input.hasPlanningFee
    ? creditsForProviderUsd(PLANNING_PROVIDER_USD_COST, input.policy)
    : 0;
  return {
    chargedCredits: planningFeeCredits + perOutputCredits * input.outputs,
    planningFeeCredits,
    perOutputCredits,
  };
}
