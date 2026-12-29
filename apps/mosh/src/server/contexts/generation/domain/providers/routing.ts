import type { Provider } from '../vocabulary';
export type ProviderSetting = {
  readonly provider: Provider;
  readonly enabled: boolean;
  readonly priority: number;
};
export type ProviderRouting = readonly ProviderSetting[];
export const DEFAULT_PROVIDER_ROUTING: ProviderRouting = [];
export function orderProviders(candidates: readonly Provider[], routing: ProviderRouting): ProviderSetting[] {
  const settings = new Map(routing.map((setting) => [setting.provider, setting]));
  return candidates
    .map((provider, index) => ({ provider, index, setting: settings.get(provider) }))
    .sort((a, b) => rank(a.setting, a.index) - rank(b.setting, b.index) || a.index - b.index)
    .map(({ provider, setting }, position) => ({
      provider,
      enabled: setting?.enabled ?? true,
      priority: position,
    }));
}
export function routeProviders(candidates: readonly Provider[], routing: ProviderRouting): Provider[] {
  return orderProviders(candidates, routing)
    .filter((setting) => setting.enabled)
    .map((setting) => setting.provider);
}
function rank(setting: ProviderSetting | undefined, index: number): number {
  return setting ? setting.priority : Number.MAX_SAFE_INTEGER - 1000 + index;
}
