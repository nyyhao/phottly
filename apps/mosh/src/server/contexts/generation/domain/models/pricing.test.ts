import { describe, expect, it } from 'vitest';
import { MODEL_CATALOG } from './catalog';
import { MODEL_KEYS } from './model-keys';
import { PLANNING_PROVIDER_USD_COST, priceRun, type PricingPolicy } from './pricing';
import { IMAGE_RESOLUTIONS, VIDEO_QUALITIES, type RenderSpec } from './render-spec';
type FixtureSku = {
  readonly priceUsd: number;
  readonly credits: number;
};
const EXAMPLE_SKUS: readonly FixtureSku[] = [
  { priceUsd: 29, credits: 10000 },
  { priceUsd: 49, credits: 30000 },
  { priceUsd: 161, credits: 140000 },
  { priceUsd: 288, credits: 120000 },
  { priceUsd: 492, credits: 360000 },
  { priceUsd: 1548, credits: 1680000 },
  { priceUsd: 4.99, credits: 1000 },
  { priceUsd: 19.99, credits: 5000 },
  { priceUsd: 39.99, credits: 10000 },
  { priceUsd: 59.99, credits: 15000 },
];
function fixtureNetUsdPerCreditForSku(sku: FixtureSku): number {
  if (sku.credits <= 0) return 0;
  const netRevenueUsd = sku.priceUsd * (1 - 0.029) - 0.3;
  return Math.max(0, netRevenueUsd) / sku.credits;
}
const TARGET_GROSS_MARGIN = 0.4;
const fixturePolicy: PricingPolicy = {
  netUsdPerCredit: Math.min(...EXAMPLE_SKUS.map(fixtureNetUsdPerCreditForSku)),
  targetGrossMargin: TARGET_GROSS_MARGIN,
};
function rangeInts(minInclusive: number, maxInclusive: number): number[] {
  const values: number[] = [];
  for (let value = minInclusive; value <= maxInclusive; value += 1) {
    values.push(value);
  }
  return values;
}
describe('bindingNetUsdPerCredit', () => {
  it('is the worst (lowest) net USD/credit across every SKU, matching today’s binding rate', () => {
    expect(fixturePolicy.netUsdPerCredit).toBeCloseTo(0.0008945285714285715, 15);
    expect(fixturePolicy.netUsdPerCredit).toBe(Math.min(...EXAMPLE_SKUS.map(fixtureNetUsdPerCreditForSku)));
  });
});
describe('per-output credits match the example pricing policy (single output, no planning fee)', () => {
  const imageCases: ReadonlyArray<{
    model: (typeof MODEL_KEYS)[number];
    credits: number;
  }> = [
    { model: 'nano-banana-2', credits: 75 },
    { model: 'nano-banana-2-lite', credits: 50 },
    { model: 'nano-banana-pro', credits: 170 },
    { model: 'gpt-image-2', credits: 60 },
    { model: 'seedream-5-pro', credits: 170 },
    { model: 'gpt-image-2-5-flare', credits: 15 },
    { model: 'gpt-image-2-5-sunburst', credits: 15 },
  ];
  it.each(imageCases)('$model at 1K costs $credits credits', ({ model, credits }) => {
    const price = priceRun({
      model,
      renderSpec: { kind: 'image', resolution: '1K' },
      outputs: 1,
      hasPlanningFee: false,
      policy: fixturePolicy,
    });
    expect(price.perOutputCredits).toBe(credits);
    expect(price.chargedCredits).toBe(credits);
  });
  const klingCases: ReadonlyArray<{
    quality: 'std' | 'pro' | '4K';
    durationSeconds: number;
    credits: number;
  }> = [
    { quality: 'std', durationSeconds: 6, credits: 785 },
    { quality: 'std', durationSeconds: 7, credits: 915 },
    { quality: 'std', durationSeconds: 8, credits: 1045 },
    { quality: 'pro', durationSeconds: 6, credits: 1010 },
    { quality: 'pro', durationSeconds: 7, credits: 1175 },
    { quality: 'pro', durationSeconds: 8, credits: 1345 },
    { quality: '4K', durationSeconds: 6, credits: 3745 },
    { quality: '4K', durationSeconds: 7, credits: 4370 },
    { quality: '4K', durationSeconds: 8, credits: 4995 },
  ];
  it.each(klingCases)(
    'kling-3-0-video $quality at $durationSeconds s costs $credits credits',
    ({ quality, durationSeconds, credits }) => {
      const price = priceRun({
        model: 'kling-3-0-video',
        renderSpec: { kind: 'video', quality, durationSeconds },
        outputs: 1,
        hasPlanningFee: false,
        policy: fixturePolicy,
      });
      expect(price.perOutputCredits).toBe(credits);
    },
  );
  const seedanceCases: ReadonlyArray<{
    model: 'seedance-2' | 'seedance-2-fast';
    quality: '480p' | '720p' | '1080p';
    durationSeconds: number;
    credits: number;
  }> = [
    { model: 'seedance-2', quality: '480p', durationSeconds: 4, credits: 710 },
    { model: 'seedance-2', quality: '480p', durationSeconds: 5, credits: 890 },
    { model: 'seedance-2', quality: '480p', durationSeconds: 15, credits: 2660 },
    { model: 'seedance-2', quality: '720p', durationSeconds: 4, credits: 1530 },
    { model: 'seedance-2', quality: '720p', durationSeconds: 5, credits: 1910 },
    { model: 'seedance-2', quality: '720p', durationSeconds: 15, credits: 5730 },
    { model: 'seedance-2', quality: '1080p', durationSeconds: 4, credits: 3805 },
    { model: 'seedance-2', quality: '1080p', durationSeconds: 5, credits: 4755 },
    { model: 'seedance-2', quality: '1080p', durationSeconds: 15, credits: 14255 },
    { model: 'seedance-2-fast', quality: '480p', durationSeconds: 4, credits: 580 },
    { model: 'seedance-2-fast', quality: '480p', durationSeconds: 5, credits: 725 },
    { model: 'seedance-2-fast', quality: '480p', durationSeconds: 15, credits: 2170 },
    { model: 'seedance-2-fast', quality: '720p', durationSeconds: 4, credits: 1230 },
    { model: 'seedance-2-fast', quality: '720p', durationSeconds: 5, credits: 1540 },
    { model: 'seedance-2-fast', quality: '720p', durationSeconds: 15, credits: 4615 },
  ];
  it.each(seedanceCases)(
    '$model $quality at $durationSeconds s costs $credits credits',
    ({ model, quality, durationSeconds, credits }) => {
      const price = priceRun({
        model,
        renderSpec: { kind: 'video', quality, durationSeconds },
        outputs: 1,
        hasPlanningFee: false,
        policy: fixturePolicy,
      });
      expect(price.perOutputCredits).toBe(credits);
    },
  );
  it('rejects unsupported 1080p on Seedance 2.0 Fast', () => {
    expect(() =>
      priceRun({
        model: 'seedance-2-fast',
        renderSpec: { kind: 'video', quality: '1080p', durationSeconds: 6 },
        outputs: 1,
        hasPlanningFee: false,
        policy: fixturePolicy,
      }),
    ).toThrow();
  });
});
describe('whole-run totals vs getPersonaPhotoshootPlatformCreditCost', () => {
  it('posts: 6 × nano-banana-2 with planning', () => {
    const price = priceRun({
      model: 'nano-banana-2',
      renderSpec: { kind: 'image', resolution: '1K' },
      outputs: 6,
      hasPlanningFee: true,
      policy: fixturePolicy,
    });
    expect(price.chargedCredits).toBe(490);
  });
  it('custom: 1 × gpt-image-2, no planning fee', () => {
    const price = priceRun({
      model: 'gpt-image-2',
      renderSpec: { kind: 'image', resolution: '1K' },
      outputs: 1,
      hasPlanningFee: false,
      policy: fixturePolicy,
    });
    expect(price.chargedCredits).toBe(60);
  });
  it('ugc_reaction: 12 × nano-banana-pro with planning', () => {
    const price = priceRun({
      model: 'nano-banana-pro',
      renderSpec: { kind: 'image', resolution: '1K' },
      outputs: 12,
      hasPlanningFee: true,
      policy: fixturePolicy,
    });
    expect(price.chargedCredits).toBe(2080);
  });
});
describe('margin holds at the binding rate for every catalog entry and every offered spec', () => {
  function marginOf(providerUsd: number, chargedCredits: number, policy: PricingPolicy): number {
    const revenueUsd = chargedCredits * policy.netUsdPerCredit;
    return revenueUsd > 0 ? (revenueUsd - providerUsd) / revenueUsd : 0;
  }
  const marginFloor = TARGET_GROSS_MARGIN - 1e-9;
  for (const key of MODEL_KEYS) {
    const entry = MODEL_CATALOG[key];
    if (entry.lifecycle === 'retired') {
      continue;
    }
    if (entry.kind === 'image') {
      for (const resolution of IMAGE_RESOLUTIONS) {
        const providerUsd = entry.imageCostsUsd[resolution];
        if (providerUsd === undefined) {
          continue;
        }
        it(`${key} at ${resolution} clears ${TARGET_GROSS_MARGIN * 100}% gross margin`, () => {
          const renderSpec: RenderSpec = { kind: 'image', resolution };
          const { perOutputCredits } = priceRun({
            model: key,
            renderSpec,
            outputs: 1,
            hasPlanningFee: false,
            policy: fixturePolicy,
          });
          expect(marginOf(providerUsd, perOutputCredits, fixturePolicy)).toBeGreaterThanOrEqual(marginFloor);
        });
      }
      continue;
    }
    for (const quality of VIDEO_QUALITIES) {
      const offer = entry.videoQualities[quality];
      if (!offer) {
        continue;
      }
      const durationsSeconds =
        offer.durations.kind === 'set'
          ? offer.durations.seconds
          : rangeInts(offer.durations.minSeconds, offer.durations.maxSeconds);
      for (const durationSeconds of durationsSeconds) {
        it(`${key} at ${quality} ${durationSeconds}s clears ${TARGET_GROSS_MARGIN * 100}% gross margin`, () => {
          const renderSpec: RenderSpec = { kind: 'video', quality, durationSeconds };
          const providerUsd = offer.usdPerSecond * durationSeconds;
          const { perOutputCredits } = priceRun({
            model: key,
            renderSpec,
            outputs: 1,
            hasPlanningFee: false,
            policy: fixturePolicy,
          });
          expect(marginOf(providerUsd, perOutputCredits, fixturePolicy)).toBeGreaterThanOrEqual(marginFloor);
        });
      }
    }
  }
  it('the planning fee clears the same margin floor', () => {
    const { planningFeeCredits } = priceRun({
      model: 'gpt-image-2',
      renderSpec: { kind: 'image', resolution: '1K' },
      outputs: 0,
      hasPlanningFee: true,
      policy: fixturePolicy,
    });
    expect(marginOf(PLANNING_PROVIDER_USD_COST, planningFeeCredits, fixturePolicy)).toBeGreaterThanOrEqual(
      marginFloor,
    );
  });
});
