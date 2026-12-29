import { describe, expect, it } from 'vitest';
import { resolveDefinition } from './run-request';
describe('resolveDefinition', () => {
  it("follows the mode's definition when no override is saved", () => {
    expect(() => resolveDefinition('slideshow_deck', false, new Map())).toThrow(
      expect.objectContaining({ code: 'generation.mode_admin_only' }),
    );
    expect(resolveDefinition('slideshow_deck', true, new Map()).key).toBe('slideshow_deck');
  });
  it('lets a member start an admin-only mode an admin opened to everyone', () => {
    expect(resolveDefinition('slideshow_deck', false, new Map([['slideshow_deck', 'active']])).key).toBe(
      'slideshow_deck',
    );
  });
  it('refuses a switched-off mode to everyone, admins included', () => {
    expect(() => resolveDefinition('selfies', true, new Map([['selfies', 'disabled']]))).toThrow(
      expect.objectContaining({ code: 'generation.mode_disabled' }),
    );
  });
});
