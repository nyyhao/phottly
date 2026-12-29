import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
import type {
  ProviderDescription,
  ProviderDirectoryPort,
  ProviderSettingsRepository,
} from '../../application/ports';
import {
  IMAGE_MODEL_KEYS,
  VIDEO_MODEL_KEYS,
  type ImageModelKey,
  type ModelKey,
  type VideoModelKey,
} from '../../domain/models/model-keys';
import { DEFAULT_PROVIDER_ROUTING, routeProviders, type ProviderRouting } from '../../domain/providers/routing';
import type { Provider } from '../../domain/vocabulary';
import type { ProviderGroupLimits } from '../db/provider-calls';
import type { ImageModel, ProviderRenderResult, RenderControl, VideoModel } from './contracts';
import { positiveInt } from './kit/config';
import type {
  ProviderModule,
  ProviderRequest,
  ProviderRuntimeDeps,
  ProviderTaskModule,
} from './kit/provider-module';
import type { ProviderTaskClient } from './kit/poll';
import { renderThroughChain, type RouteLeg } from './kit/route-chain';
import { PROVIDER_MODULES } from './registry';
export const providersConfig = defineConfig(
  'providers',
  z.object({
    PROVIDER_HTTP_TIMEOUT_MS: positiveInt(30000),
    PROVIDER_CONCURRENCY_IMAGE: positiveInt(8),
    PROVIDER_CONCURRENCY_KLING_VIDEO: positiveInt(4),
    PROVIDER_CONCURRENCY_SEEDANCE_VIDEO: positiveInt(4),
    PROVIDER_CONCURRENCY_GROK_VIDEO: positiveInt(4),
  }),
);
export function providerGroupLimits(): ProviderGroupLimits {
  const config = providersConfig();
  return {
    image: config.PROVIDER_CONCURRENCY_IMAGE,
    kling_video: config.PROVIDER_CONCURRENCY_KLING_VIDEO,
    seedance_video: config.PROVIDER_CONCURRENCY_SEEDANCE_VIDEO,
    grok_video: config.PROVIDER_CONCURRENCY_GROK_VIDEO,
  };
}
export type ProviderModelDeps = Omit<ProviderRuntimeDeps, 'lookup'> & {
  readonly routing?: Pick<ProviderSettingsRepository, 'routing'>;
  readonly modules?: readonly ProviderModule[];
};
export type ProviderModels = {
  readonly imageModels: Record<ImageModelKey, ImageModel>;
  readonly videoModels: Record<VideoModelKey, VideoModel>;
};
type BuildRequest = (tasks: ProviderTaskModule) => ProviderRequest | null;
type TaskProvider = {
  readonly module: ProviderModule;
  readonly tasks: ProviderTaskModule;
  readonly client: ProviderTaskClient | null;
};
export function createProviderModels(deps: ProviderModelDeps): ProviderModels {
  const modules = deps.modules ?? PROVIDER_MODULES;
  const routing = deps.routing ?? { routing: async () => DEFAULT_PROVIDER_ROUTING };
  const timing = { clock: deps.clock, sleep: deps.sleep };
  const clientDeps = { fetch: deps.fetch, ...timing, httpTimeoutMs: providersConfig().PROVIDER_HTTP_TIMEOUT_MS };
  const taskProviders: TaskProvider[] = modules.flatMap((module) =>
    module.tasks
      ? [
          {
            module,
            tasks: module.tasks,
            client: module.isConfigured() ? module.tasks.createClient(clientDeps) : null,
          },
        ]
      : [],
  );
  async function render(build: BuildRequest, control: RenderControl): Promise<ProviderRenderResult> {
    const legs = routeLegs(taskProviders, await routing.routing(), build);
    return renderThroughChain(legs, control, timing);
  }
  const imageModels = Object.fromEntries(
    IMAGE_MODEL_KEYS.map((key): [ImageModelKey, ImageModel] => [
      key,
      { key, render: (request, control) => render((tasks) => tasks.image[key]?.(request) ?? null, control) },
    ]),
  ) as Record<ImageModelKey, ImageModel>;
  const videoModels = Object.fromEntries(
    VIDEO_MODEL_KEYS.map((key): [VideoModelKey, VideoModel] => [
      key,
      { key, render: (request, control) => render((tasks) => tasks.video[key]?.(request) ?? null, control) },
    ]),
  ) as Record<VideoModelKey, VideoModel>;
  return { imageModels, videoModels };
}
function routeLegs(providers: readonly TaskProvider[], routing: ProviderRouting, build: BuildRequest): RouteLeg[] {
  const order = routeProviders(
    providers.map((provider) => provider.module.id),
    routing,
  );
  const serving = order.flatMap((id) => {
    const provider = providers.find((candidate) => candidate.module.id === id)!;
    const request = build(provider.tasks);
    return request ? [{ provider, request }] : [];
  });
  return serving.flatMap(({ provider, request }, position) =>
    provider.client
      ? [
          {
            client: provider.client,
            ...request,
            pollTimeoutMs: provider.tasks.pollTimeoutMs(),
            isFallback: position > 0,
          },
        ]
      : [],
  );
}
export function expectedProviderOf(
  model: ModelKey,
  modules: readonly ProviderModule[] = PROVIDER_MODULES,
): Provider {
  const serving = modules.find((module) => servedModels(module).includes(model));
  return serving?.id ?? modules[0]!.id;
}
export function createProviderDirectory(
  modules: readonly ProviderModule[] = PROVIDER_MODULES,
): ProviderDirectoryPort {
  return {
    list: () => modules.map(describe),
  };
}
function describe(module: ProviderModule): ProviderDescription {
  return {
    id: module.id,
    label: module.label,
    configured: module.isConfigured(),
    credentialEnv: module.credentialEnv,
    imageModels: IMAGE_MODEL_KEYS.filter((key) => module.tasks?.image[key] !== undefined),
    videoModels: VIDEO_MODEL_KEYS.filter((key) => module.tasks?.video[key] !== undefined),
    textModels: Object.keys(module.text ?? {}),
  };
}
function servedModels(module: ProviderModule): ModelKey[] {
  const { imageModels, videoModels } = describe(module);
  return [...imageModels, ...videoModels];
}
export type {
  ImageModel,
  ImageRenderRequest,
  ProviderRenderResult,
  RenderControl,
  VideoModel,
  VideoRenderRequest,
} from './contracts';
