import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  ageVerificationMethodSchema,
  aspectRatioSchema,
  audienceSchema,
  consentDecisionSchema,
  consentKindSchema,
  consentSourceSchema,
  deletionOutcomeSchema,
  retainedCategorySchema,
} from '@/contracts/accounts';
import type { AccountConsentSummary } from '../../application/get-account-summary';
import {
  AGE_VERIFICATION_METHODS,
  ASPECT_RATIOS,
  AUDIENCE_VALUES,
  CONSENT_KINDS,
  CONSENT_SOURCES,
  DELETION_OUTCOMES,
  RETAINED_CATEGORIES,
} from '../../domain/vocabulary';
describe('accounts contract vocabularies match the domain', () => {
  it.each([
    ['audience', audienceSchema.options, AUDIENCE_VALUES],
    ['consent kind', consentKindSchema.options, CONSENT_KINDS],
    ['age verification method', ageVerificationMethodSchema.options, AGE_VERIFICATION_METHODS],
    ['aspect ratio', aspectRatioSchema.options, ASPECT_RATIOS],
    ['deletion outcome', deletionOutcomeSchema.options, DELETION_OUTCOMES],
    ['retained category', retainedCategorySchema.options, RETAINED_CATEGORIES],
  ] as const)('%s', (_name, contractValues, domainValues) => {
    expect([...contractValues].sort()).toEqual([...domainValues].sort());
  });
  it('consent source: every domain source except the ETL-only backfill', () => {
    expect([...consentSourceSchema.options].sort()).toEqual(
      CONSENT_SOURCES.filter((source) => source !== 'backfill').sort(),
    );
  });
  it('consent decision, which the summary widens with never_decided', () => {
    expectTypeOf<(typeof consentDecisionSchema.options)[number]>().toEqualTypeOf<
      AccountConsentSummary['decision']
    >();
  });
});
