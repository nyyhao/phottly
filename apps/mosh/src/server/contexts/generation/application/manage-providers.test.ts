import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeListAdminProviders, makeSaveProviderRouting } from './manage-providers';
import type { ProviderDescription } from './ports';
import { fakeProviderDirectory, inMemoryProviderSettings } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: '11111111-1111-4111-8111-111111111111' as UserId, isAdmin: true };
const member: Actor = { ...admin, isAdmin: false };
const poyo: ProviderDescription = {
  id: 'poyo',
  label: 'PoYo',
  configured: true,
  credentialEnv: ['POYO_API_KEY'],
  imageModels: ['nano-banana-2'],
  videoModels: [],
  textModels: ['gemini'],
};
const kie: ProviderDescription = {
  id: 'kie',
  label: 'Kie',
  configured: true,
  credentialEnv: ['KIE_API_KEY'],
  imageModels: ['nano-banana-2'],
  videoModels: ['seedance-2'],
  textModels: [],
};
function setup(providers: readonly ProviderDescription[] = [poyo, kie]) {
  const deps = {
    providerDirectory: fakeProviderDirectory(providers),
    providerSettings: inMemoryProviderSettings(),
  };
  return { ...deps, list: makeListAdminProviders(deps), save: makeSaveProviderRouting(deps) };
}
describe('listAdminProviders', () => {
  it('refuses a member', async () => {
    await expect(setup().list(member)).rejects.toMatchObject({ code: 'generation.admin_only' });
  });
  it('lists installed providers in default order, all on', async () => {
    const { providers } = await setup().list(admin);
    expect(providers.map(({ id, enabled, priority }) => ({ id, enabled, priority }))).toEqual([
      { id: 'poyo', enabled: true, priority: 0 },
      { id: 'kie', enabled: true, priority: 1 },
    ]);
  });
  it('shows which providers would serve each catalog model now', async () => {
    const { coverage } = await setup([{ ...poyo, configured: false }, kie]).list(admin);
    expect(coverage.find((entry) => entry.model === 'nano-banana-2')?.providers).toEqual(['kie']);
    expect(coverage.find((entry) => entry.model === 'kling-3-0-video')?.providers).toEqual([]);
  });
});
describe('saveProviderRouting', () => {
  it('saves the new order and on/off state', async () => {
    const { save, providerSettings } = setup();
    const result = await save(admin, [
      { provider: 'kie', enabled: true },
      { provider: 'poyo', enabled: false },
    ]);
    expect(result.providers.map((provider) => provider.id)).toEqual(['kie', 'poyo']);
    expect(await providerSettings.routing()).toEqual([
      { provider: 'kie', enabled: true, priority: 0 },
      { provider: 'poyo', enabled: false, priority: 1 },
    ]);
    expect(result.coverage.find((entry) => entry.model === 'nano-banana-2')?.providers).toEqual(['kie']);
  });
  it.each([
    [
      'a provider listed twice',
      [
        { provider: 'kie', enabled: true },
        { provider: 'kie', enabled: true },
      ],
    ],
    [
      'a provider that is not installed',
      [
        { provider: 'kie', enabled: true },
        { provider: 'openai', enabled: true },
      ],
    ],
    ['a missing provider', [{ provider: 'kie', enabled: true }]],
  ] as const)('refuses %s', async (_, change) => {
    await expect(setup().save(admin, change)).rejects.toMatchObject({
      code: 'generation.provider_routing_invalid',
    });
  });
});
