import type { ProviderSettingsRepository } from '../../../application/ports';
import { DEFAULT_PROVIDER_ROUTING, routeProviders } from '../../../domain/providers/routing';
import type { Provider } from '../../../domain/vocabulary';
import type { TextModel } from '../contracts';
import type { ProviderModule, ProviderRuntimeDeps, TextModelFamily } from '../kit/provider-module';
import { PROVIDER_MODULES } from '../registry';
import { createFallbackTextModel } from './fallback-text-model';
import { providerTextErrors } from './provider-text-errors';
import type { DnsLookup } from './remote-image';
export type TextModels = {
  readonly gemini: TextModel;
  readonly geminiModels: () => Promise<readonly TextModel[]>;
  readonly deepseek: TextModel;
};
export type CreateTextModelsDeps = {
  readonly fetch: typeof fetch;
  readonly lookup?: DnsLookup;
  readonly routing?: Pick<ProviderSettingsRepository, 'routing'>;
  readonly modules?: readonly ProviderModule[];
};
type HostedModel = {
  readonly provider: Provider;
  readonly model: TextModel;
};
export function createTextModels(deps: CreateTextModelsDeps): TextModels {
  const modules = deps.modules ?? PROVIDER_MODULES;
  const routing = deps.routing ?? { routing: async () => DEFAULT_PROVIDER_ROUTING };
  const runtime: ProviderRuntimeDeps = { fetch: deps.fetch, lookup: deps.lookup };
  const hosted = (family: TextModelFamily): HostedModel[] =>
    modules.flatMap((module) => {
      const create = module.text?.[family];
      return create && module.isConfigured() ? [{ provider: module.id, model: create(runtime) }] : [];
    });
  const gemini = hosted('gemini');
  const ordered = async (models: readonly HostedModel[]): Promise<TextModel[]> => {
    const order = routeProviders(
      models.map((entry) => entry.provider),
      await routing.routing(),
    );
    return order.map((provider) => models.find((entry) => entry.provider === provider)!.model);
  };
  return {
    gemini: routedTextModel('Gemini', gemini, ordered),
    geminiModels: () => ordered(gemini),
    deepseek: routedTextModel('DeepSeek', hosted('deepseek'), ordered),
  };
}
function routedTextModel(
  family: string,
  models: readonly HostedModel[],
  ordered: (models: readonly HostedModel[]) => Promise<TextModel[]>,
): TextModel {
  return {
    name: models.length > 0 ? models.map((entry) => entry.model.name).join(' -> ') : family.toLowerCase(),
    async generate(request) {
      const chain = await ordered(models);
      if (chain.length === 0)
        throw providerTextErrors.textFailed(`${family} is not configured on any enabled provider.`);
      return createFallbackTextModel(chain).generate(request);
    },
  };
}
