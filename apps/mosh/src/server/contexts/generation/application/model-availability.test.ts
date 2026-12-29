import { describe, it, expect } from 'vitest';
import { definition as direct } from '@/modes/create-image/definition';
import { definition as photo } from '@/modes/posts/definition';
import { definition as analysis } from '@/modes/image-to-json/definition';
import { configuredMode, liveAvailability, requireConfiguredMode } from './model-availability';
import type { ProviderDescription } from './ports';
const fal: ProviderDescription = {
  id: 'fal',
  label: 'fal',
  configured: true,
  credentialEnv: ['FAL_KEY'],
  imageModels: ['nano-banana-3'],
  videoModels: ['seedance-2-6'],
  textModels: [],
};
const planner: ProviderDescription = {
  id: 'replicate',
  label: 'Replicate',
  configured: true,
  credentialEnv: ['REPLICATE_API_TOKEN'],
  imageModels: [],
  videoModels: [],
  textModels: ['gemini'],
};
describe('Live model availability', () => {
  it('permits a single rendering provider without a text key', async () => {
    const state = await liveAvailability(
      { list: () => [fal, { ...planner, configured: false }] },
      { routing: async () => [] },
    )();
    expect(configuredMode(direct, state)?.models).toEqual({
      allowed: ['nano-banana-3'],
      default: 'nano-banana-3',
    });
    expect(configuredMode(photo, state)).toBeNull();
    expect(() => requireConfiguredMode(analysis, state)).toThrow(/no provider/i);
  });
  it('respects disabled providers and allows text-only output without image credentials', async () => {
    const state = await liveAvailability(
      { list: () => [fal, planner] },
      { routing: async () => [{ provider: 'fal', enabled: false, priority: 0 }] },
    )();
    expect(configuredMode(direct, state)).toBeNull();
    expect(configuredMode(analysis, state)).toEqual(analysis);
  });
  it('uses the intersection of mode and provider models', async () => {
    const state = await liveAvailability({ list: () => [fal, planner] }, { routing: async () => [] })();
    expect(requireConfiguredMode(photo, state).models.allowed).toEqual(['nano-banana-3']);
    expect(direct.models.allowed.length).toBeGreaterThan(1);
  });
});
