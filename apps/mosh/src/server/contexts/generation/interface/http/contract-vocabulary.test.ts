import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  failureCodeSchema,
  imageResolutionSchema,
  modeAvailabilitySchema,
  modeEntitlementSchema,
  modeKeySchema,
  modelKeySchema,
  providerCallStageSchema,
  providerCallStatusSchema,
  providerSchema,
  referenceAssetPurposeSchema,
  runStageSchema,
  runStatusSchema,
  slotStatusSchema,
  surfaceSchema,
  videoQualitySchema,
  type ModeInputJsonSchema,
} from '@/contracts/generation';
import { MODE_AVAILABILITIES } from '../../domain/modes/availability';
import type { InputJsonSchema } from '../../domain/modes/input-json-schema';
import type { ModeEntitlement, ReferenceAssetPurpose } from '../../domain/modes/mode-definition';
import { MODE_KEYS } from '../../domain/modes/mode-keys';
import { MODEL_KEYS } from '../../domain/models/model-keys';
import { IMAGE_RESOLUTIONS, VIDEO_QUALITIES } from '../../domain/models/render-spec';
import {
  FAILURE_CODES,
  PROVIDER_CALL_STAGES,
  PROVIDER_CALL_STATUSES,
  PROVIDERS,
  RUN_STAGES,
  RUN_STATUSES,
  SLOT_STATUSES,
  SURFACES,
} from '../../domain/vocabulary';
describe('generation contract vocabularies match the domain', () => {
  it.each([
    ['surface', surfaceSchema.options, SURFACES],
    ['run status', runStatusSchema.options, RUN_STATUSES],
    ['run stage', runStageSchema.options, RUN_STAGES],
    ['slot status', slotStatusSchema.options, SLOT_STATUSES],
    ['failure code', failureCodeSchema.options, FAILURE_CODES],
    ['provider', providerSchema.options, PROVIDERS],
    ['provider call stage', providerCallStageSchema.options, PROVIDER_CALL_STAGES],
    ['provider call status', providerCallStatusSchema.options, PROVIDER_CALL_STATUSES],
    ['mode key', modeKeySchema.options, MODE_KEYS],
    ['mode availability', modeAvailabilitySchema.options, MODE_AVAILABILITIES],
    ['model key', modelKeySchema.options, MODEL_KEYS],
    ['image resolution', imageResolutionSchema.options, IMAGE_RESOLUTIONS],
    ['video quality', videoQualitySchema.options, VIDEO_QUALITIES],
  ] as const)('%s', (_name, contractValues, domainValues) => {
    expect([...contractValues].sort()).toEqual([...domainValues].sort());
  });
  it('mode entitlement, which the domain declares only as a type', () => {
    expectTypeOf<(typeof modeEntitlementSchema.options)[number]>().toEqualTypeOf<ModeEntitlement>();
  });
  it('reference asset purpose, which the domain declares only as a type', () => {
    expectTypeOf<(typeof referenceAssetPurposeSchema.options)[number]>().toEqualTypeOf<ReferenceAssetPurpose>();
  });
  it('mode input JSON schema, which the contract re-declares for the wire', () => {
    expectTypeOf<ModeInputJsonSchema>().toEqualTypeOf<InputJsonSchema>();
  });
});
