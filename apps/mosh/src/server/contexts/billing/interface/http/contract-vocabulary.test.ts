import { describe, expect, it } from 'vitest';
import {
  billingCycleSchema,
  modeEntitlementSchema,
  planTierSchema,
  providerSchema,
  subscriptionStatusSchema,
  webCreditPackIdSchema,
} from '@/contracts/billing';
import { WEB_CREDIT_PACK_IDS } from '../../domain/models/credit-packs';
import { PLAN_TIERS } from '../../domain/models/plan-catalog';
import { BILLING_CYCLES, MODE_ENTITLEMENTS, PROVIDERS, SUBSCRIPTION_STATUSES } from '../../domain/vocabulary';
describe('billing contract vocabularies match the domain', () => {
  it.each([
    ['plan tier', planTierSchema.options, PLAN_TIERS],
    ['billing cycle', billingCycleSchema.options, BILLING_CYCLES],
    ['subscription status', subscriptionStatusSchema.options, SUBSCRIPTION_STATUSES],
    ['provider', providerSchema.options, PROVIDERS],
    ['mode entitlement', modeEntitlementSchema.options, MODE_ENTITLEMENTS],
    ['web credit pack id', webCreditPackIdSchema.options, WEB_CREDIT_PACK_IDS],
  ] as const)('%s', (_name, contractValues, domainValues) => {
    expect([...contractValues].sort()).toEqual([...domainValues].sort());
  });
});
