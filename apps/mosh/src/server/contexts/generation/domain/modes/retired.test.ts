import { describe, expect, it } from 'vitest';
import { RETIRED_MODE_KEYS } from './mode-keys';
import { modeDefinition } from './registry';
const definitions = RETIRED_MODE_KEYS.map((key) => modeDefinition(key));
describe('retired mode definitions', () => {
  it('are retired image modes with labels', () => {
    for (const definition of definitions) {
      expect(definition.lifecycle).toBe('retired');
      expect(definition.outputKind).toBe('image');
      expect(definition.labels.product.length).toBeGreaterThan(0);
      expect(definition.labels.short.length).toBeGreaterThan(0);
    }
  });
  it('list history on the screen it came from', () => {
    const surfaces = Object.fromEntries(
      definitions.map((definition) => [definition.key, definition.surfaces.default]),
    );
    expect(surfaces).toEqual({
      ultrareal_selfies_legacy: 'studio',
      legacy_hook: 'studio',
      legacy_ultrareal_candids: 'studio',
      legacy_ultrareal_posed: 'studio',
      legacy_social_magic: 'studio',
      legacy_image_generation: 'create',
      viral: 'studio',
      ultrareal_fits: 'studio',
      ultrareal_slideshow: 'studio',
    });
  });
  it('can be told apart in history by their labels', () => {
    const labels = new Set(definitions.map((definition) => definition.labels.product));
    expect(labels.size).toBe(definitions.length);
  });
});
