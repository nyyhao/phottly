import type { ModelKey } from '../domain/models/model-keys';
import type { StartableModeDefinition } from '../domain/modes/mode-definition';
import { routeProviders } from '../domain/providers/routing';
import type { ProviderDirectoryPort, ProviderSettingsRepository } from './ports';
import { generationErrors } from './errors';

export type ModelAvailability = {
  render: ReadonlySet<ModelKey>;
  planning: boolean;
};
export type ReadAvailability = () => Promise<ModelAvailability>;

export function liveAvailability(
  directory: ProviderDirectoryPort,
  settings: Pick<ProviderSettingsRepository, 'routing'>,
): ReadAvailability {
  return async () => {
    const all = directory.list().filter((provider) => provider.configured);
    const enabled = routeProviders(
      all.map((provider) => provider.id),
      await settings.routing(),
    );
    const providers = all.filter((provider) => enabled.includes(provider.id));
    return {
      render: new Set(providers.flatMap((provider) => [...provider.imageModels, ...provider.videoModels])),
      planning: providers.some((provider) => provider.textModels.includes('gemini')),
    };
  };
}

export function configuredMode(
  definition: StartableModeDefinition,
  availability?: ModelAvailability,
): StartableModeDefinition | null {
  if (!availability) return definition;
  if (definition.planning.kind === 'llm' && !availability.planning) return null;
  if (definition.outputKind === 'json') return definition;
  const allowed = definition.models.allowed.filter((model) => availability.render.has(model));
  if (!allowed.length) return null;
  return {
    ...definition,
    models: {
      allowed,
      default: allowed.includes(definition.models.default) ? definition.models.default : allowed[0]!,
    },
  };
}

export function requireConfiguredMode(definition: StartableModeDefinition, availability?: ModelAvailability) {
  const mode = configuredMode(definition, availability);
  if (!mode) throw generationErrors.modeUnavailable(definition.key);
  return mode;
}
