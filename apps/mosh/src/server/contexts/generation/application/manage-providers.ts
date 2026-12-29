import type { Actor } from '@/server/kernel/application/ports';
import { MODEL_CATALOG } from '../domain/models/catalog';
import { MODEL_KEYS, type ModelKey } from '../domain/models/model-keys';
import { orderProviders, type ProviderRouting } from '../domain/providers/routing';
import type { Provider } from '../domain/vocabulary';
import { generationErrors } from './errors';
import type { ProviderDescription, ProviderDirectoryPort, ProviderSettingsRepository } from './ports';
import { requireAdmin } from './require-admin';
export type AdminProviderEntry = ProviderDescription & {
  readonly enabled: boolean;
  readonly priority: number;
};
export type ModelCoverage = {
  readonly model: ModelKey;
  readonly label: string;
  readonly providers: readonly Provider[];
};
export type AdminProviders = {
  readonly providers: readonly AdminProviderEntry[];
  readonly coverage: readonly ModelCoverage[];
};
export type ProviderRoutingChange = readonly {
  readonly provider: Provider;
  readonly enabled: boolean;
}[];
export type ManageProvidersDeps = {
  readonly providerDirectory: ProviderDirectoryPort;
  readonly providerSettings: ProviderSettingsRepository;
};
export const makeListAdminProviders =
  (deps: ManageProvidersDeps) =>
  async (actor: Actor): Promise<AdminProviders> => {
    requireAdmin(actor);
    return describeProviders(deps.providerDirectory.list(), await deps.providerSettings.routing());
  };
export const makeSaveProviderRouting =
  (deps: ManageProvidersDeps) =>
  async (actor: Actor, change: ProviderRoutingChange): Promise<AdminProviders> => {
    const admin = requireAdmin(actor);
    const installed = deps.providerDirectory.list();
    assertCoversEveryProvider(change, installed);
    const routing: ProviderRouting = change.map((entry, priority) => ({ ...entry, priority }));
    await deps.providerSettings.replaceRouting(routing, admin.userId);
    return describeProviders(installed, routing);
  };
function describeProviders(installed: readonly ProviderDescription[], routing: ProviderRouting): AdminProviders {
  const byId = new Map(installed.map((description) => [description.id, description]));
  const providers = orderProviders(
    installed.map((description) => description.id),
    routing,
  ).map((setting) => ({ ...byId.get(setting.provider)!, enabled: setting.enabled, priority: setting.priority }));
  const serving = providers.filter((provider) => provider.enabled && provider.configured);
  const coverage = MODEL_KEYS.flatMap((model): ModelCoverage[] => {
    const entry = MODEL_CATALOG[model];
    if (entry.lifecycle !== 'active') return [];
    const served = serving.filter((provider) =>
      [...provider.imageModels, ...provider.videoModels].includes(model),
    );
    return [{ model, label: entry.label, providers: served.map((provider) => provider.id) }];
  });
  return { providers, coverage };
}
function assertCoversEveryProvider(
  change: ProviderRoutingChange,
  installed: readonly ProviderDescription[],
): void {
  const listed = change.map((entry) => entry.provider);
  if (new Set(listed).size !== listed.length)
    throw generationErrors.providerRoutingInvalid('a provider is listed twice.');
  const installedIds = new Set(installed.map((description) => description.id));
  const unknown = listed.find((provider) => !installedIds.has(provider));
  if (unknown) throw generationErrors.providerRoutingInvalid(`"${unknown}" is not an installed provider.`);
  if (listed.length !== installedIds.size)
    throw generationErrors.providerRoutingInvalid('every installed provider must be listed.');
}
