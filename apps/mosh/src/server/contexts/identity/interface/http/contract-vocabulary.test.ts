import { describe, expect, it } from 'vitest';
import { roleSchema } from '@/contracts/identity';
import { ROLES } from '../../domain/vocabulary';
describe('identity contract vocabularies match the domain', () => {
  it('role', () => {
    expect([...roleSchema.options].sort()).toEqual([...ROLES].sort());
  });
});
