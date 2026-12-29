import { describe, expect, it } from 'vitest';
import { platformSchema } from '@/contracts/notifications';
import { PLATFORMS } from '../../domain/vocabulary';
describe('notifications contract vocabularies match the domain', () => {
  it('push platform', () => {
    expect([...platformSchema.options].sort()).toEqual([...PLATFORMS].sort());
  });
});
