import { describe, expect, it } from 'vitest';
import { definition as slideshowDeck } from './definition';
const parse = (input: unknown) => slideshowDeck.input.schema.safeParse(input);
describe('slideshow_deck input', () => {
  it('accepts a niche with a topic, a lane and text styling', () => {
    const result = parse({
      niche: 'custom',
      topic: '  a  gym   comeback  ',
      lane: 'mixed',
      textStyle: 'pill',
      textPosition: 'upper_third',
    });
    expect(result.success && result.data).toEqual({
      niche: 'custom',
      topic: 'a gym comeback',
      lane: 'mixed',
      textStyle: 'pill',
      textPosition: 'upper_third',
    });
  });
  it('requires only a niche; the planner samples the rest', () => {
    expect(parse({ niche: 'custom' }).data).toEqual({ niche: 'custom' });
  });
  it('refuses a missing niche', () => {
    expect(parse({}).success).toBe(false);
  });
  it('refuses a niche outside the register', () => {
    expect(parse({ niche: 'romance' }).success).toBe(false);
  });
  it('refuses a topic longer than 300 characters after collapsing whitespace', () => {
    expect(parse({ niche: 'photo_dump', topic: 'a'.repeat(300) }).success).toBe(true);
    expect(parse({ niche: 'photo_dump', topic: 'a'.repeat(301) }).success).toBe(false);
  });
  it('refuses a lane, text style or text position outside their vocabularies', () => {
    expect(parse({ niche: 'custom', lane: 'vlog' }).success).toBe(false);
    expect(parse({ niche: 'custom', textStyle: 'neon' }).success).toBe(false);
    expect(parse({ niche: 'custom', textPosition: 'top' }).success).toBe(false);
  });
  it('refuses fields the mode does not take, including a slide count and a render model', () => {
    expect(parse({ niche: 'custom', slideCount: 6 }).success).toBe(false);
    expect(parse({ niche: 'custom', renderModel: 'nano-banana-2' }).success).toBe(false);
    expect(parse({ niche: 'custom', avatarAssetId: '0190a000-0000-7000-8000-000000000001' }).success).toBe(false);
  });
  it('prices every slide at 1K with no planning fee', () => {
    expect(slideshowDeck.pricing.renderSpec({ niche: 'photo_dump' })).toEqual({ kind: 'image', resolution: '1K' });
    expect(slideshowDeck.pricing.planningFee).toBe(false);
    expect(slideshowDeck.pricing.charge).toBe('free');
  });
  it('spans the widest slide-count range across every lane, admin-only on backoffice', () => {
    expect(slideshowDeck.outputs).toEqual({ min: 4, max: 8, default: 6 });
    expect(slideshowDeck.lifecycle).toBe('admin_only');
    expect(slideshowDeck.surfaces).toEqual({ allowed: ['backoffice'], default: 'backoffice' });
    expect(slideshowDeck.regeneration).toEqual({ allowed: true });
  });
});
