import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { PersonaId, UserId } from '@/server/kernel/domain/brand';
import type { PricingPolicy } from '../domain/models/pricing';
import { makeQuoteRun, type QuoteRunDraft } from './quote-run';
import { fakeEntitlements, inMemoryModeSettings } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const persona = '0190a000-0000-7000-8000-00000000000a' as PersonaId;
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
const policy: PricingPolicy = { netUsdPerCredit: 0.000894529, targetGrossMargin: 0.4 };
function setup(granted: Parameters<typeof fakeEntitlements>[0] = []) {
  const entitlements = fakeEntitlements(granted);
  const quoteRun = makeQuoteRun({ entitlements, modeSettings: inMemoryModeSettings(), pricingPolicy: policy });
  return { quoteRun };
}
function ugc(overrides: Partial<QuoteRunDraft> = {}): QuoteRunDraft {
  return {
    mode: 'ugc_reaction',
    subjectPersonaId: persona,
    outputs: 6,
    input: {},
    ...overrides,
  };
}
describe('quoteRun', () => {
  it('prices a draft without side effects', async () => {
    const { quoteRun } = setup();
    const quote = await quoteRun(user, ugc());
    expect(quote).toEqual({
      chargedCredits: 40 + 75 * 6,
      planningFeeCredits: 40,
      perOutputCredits: 75,
      outputs: 6,
      model: 'nano-banana-2',
    });
  });
  it('applies mode defaults for an omitted output count and model', async () => {
    const { quoteRun } = setup();
    const quote = await quoteRun(user, ugc({ outputs: undefined, model: undefined }));
    expect(quote).toMatchObject({ outputs: 6, model: 'nano-banana-2' });
  });
  it('quotes the teaser at 0 charge', async () => {
    const { quoteRun } = setup();
    const quote = await quoteRun(user, {
      mode: 'posts',
      subjectPersonaId: persona,
      outputs: 3,
      input: { teaser: true },
    });
    expect(quote.chargedCredits).toBe(0);
  });
  it('quotes a free admin mode at 0 charge', async () => {
    const { quoteRun } = setup();
    const quote = await quoteRun(admin, {
      mode: 'slideshow_deck',
      surface: 'backoffice',
      subjectPersonaId: persona,
      outputs: 6,
      input: { niche: 'photo_dump' },
    });
    expect(quote.chargedCredits).toBe(0);
  });
  it('refuses a system actor', async () => {
    const { quoteRun } = setup();
    await expect(quoteRun({ kind: 'system', name: 'cron' }, ugc())).rejects.toMatchObject({
      code: 'generation.actor_not_user',
    });
  });
  describe('refuses', () => {
    const cases: Array<[string, Partial<QuoteRunDraft>, string]> = [
      ['an unknown mode', { mode: 'photoshoot' }, 'generation.unknown_mode'],
      ['a retired mode', { mode: 'legacy_hook' }, 'generation.mode_retired'],
      [
        'an admin-only mode for a member',
        { mode: 'slideshow_deck', input: { niche: 'photo_dump' } },
        'generation.mode_admin_only',
      ],
      ['invalid input', { input: { emotions: ['bored'] } }, 'generation.invalid_input'],
      ['a surface the mode is not listed on', { surface: 'studio' }, 'generation.surface_not_allowed'],
      ['a missing subject', { subjectPersonaId: null }, 'generation.subject_required'],
      ['outputs outside the range', { outputs: 13 }, 'generation.outputs_out_of_range'],
      ['a model the mode does not offer', { model: 'gpt-image-2' }, 'generation.model_not_allowed'],
    ];
    it.each(cases)('%s', async (_name, overrides, code) => {
      const { quoteRun } = setup();
      await expect(quoteRun(user, ugc(overrides))).rejects.toMatchObject({ code });
    });
    it('a mode whose entitlement is missing, and accepts it once granted', async () => {
      const draft: QuoteRunDraft = {
        mode: 'ultrareal_selfies',
        surface: 'ultrareal',
        subjectPersonaId: persona,
        outputs: 4,
        input: {},
      };
      await expect(setup().quoteRun(user, draft)).rejects.toMatchObject({
        code: 'generation.entitlement_missing',
      });
      await expect(setup(['ultrareal_modes']).quoteRun(user, draft)).resolves.toMatchObject({ outputs: 4 });
    });
    it('the teaser on a mode whose input does not take it', async () => {
      const { quoteRun } = setup();
      await expect(
        quoteRun(user, { mode: 'selfies', surface: 'studio', subjectPersonaId: persona, input: { teaser: true } }),
      ).rejects.toMatchObject({ code: 'generation.invalid_input' });
    });
  });
});
