import { describe, expect, it } from 'vitest';
import { personaAngleSlotSchema, personaImageRoleSchema, personaOriginSchema } from '@/contracts/personas';
import { PERSONA_ANGLE_SLOTS, PERSONA_IMAGE_ROLES, PERSONA_ORIGINS } from '../../domain/vocabulary';
describe('personas contract vocabularies match the domain', () => {
  it.each([
    ['origin', personaOriginSchema.options, PERSONA_ORIGINS],
    ['image role', personaImageRoleSchema.options, PERSONA_IMAGE_ROLES],
    ['angle slot', personaAngleSlotSchema.options, PERSONA_ANGLE_SLOTS],
  ] as const)('%s', (_name, contractValues, domainValues) => {
    expect([...contractValues].sort()).toEqual([...domainValues].sort());
  });
});
