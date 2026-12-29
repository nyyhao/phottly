import { describe, expect, it } from 'vitest';
import { getCreationCreditCost, getCreationVideoModel, CREATION_IMAGE_MODELS } from './models';
import { pricingPolicy } from '@/server/contexts/billing/domain/models/pricing';
import { priceRun } from '@/server/contexts/generation/domain/models/pricing';

describe('Creation quotes', () => {
  it.each(CREATION_IMAGE_MODELS)('quotes $id at the single image charge', ({ id: model }) => {
    const price = priceRun({
      model,
      renderSpec: { kind: 'image', resolution: '1K' },
      outputs: 1,
      hasPlanningFee: false,
      policy: pricingPolicy(),
    });
    expect(getCreationCreditCost({ type: 'image', model })).toBe(price.perOutputCredits);
  });
  for (const model of ['seedance-2-5', 'seedance-2-6', 'seedance-2-6-flash'] as const) {
    it.each([4, 15, 24, 30])(`quotes ${model} for %i seconds at the full duration`, (durationSeconds) => {
      const quality = '720p';
      expect(getCreationVideoModel(model)?.durations).toContain(durationSeconds);
      const actual = priceRun({
        model,
        renderSpec: { kind: 'video', quality, durationSeconds },
        outputs: 1,
        hasPlanningFee: false,
        policy: pricingPolicy(),
      });
      expect(getCreationCreditCost({ type: 'video', model, resolution: quality, durationSeconds })).toBe(
        actual.perOutputCredits,
      );
    });
  }
  it('rejects a long clip for a model limited to fifteen seconds', () => {
    expect(getCreationVideoModel('seedance-2')?.durations).not.toContain(24);
    expect(() =>
      getCreationCreditCost({ type: 'video', model: 'seedance-2', resolution: '720p', durationSeconds: 24 }),
    ).toThrow();
  });
});
