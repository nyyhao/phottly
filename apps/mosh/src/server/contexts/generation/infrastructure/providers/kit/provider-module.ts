import type { Clock } from '@/server/kernel/application/ports';
import type { ImageModelKey, VideoModelKey } from '../../../domain/models/model-keys';
import type { Provider } from '../../../domain/vocabulary';
import type { ImageRenderRequest, TextModel, VideoRenderRequest } from '../contracts';
import type { DnsLookup } from '../text/remote-image';
import type { FetchLike } from './http';
import type { ProviderTaskClient } from './poll';
import type { Sleep } from './rate-limiter';
export type ProviderRuntimeDeps = {
  readonly fetch: FetchLike;
  readonly clock?: Clock;
  readonly sleep?: Sleep;
  readonly lookup?: DnsLookup;
};
export type ProviderRequest = {
  readonly model: string;
  readonly input: Record<string, unknown>;
};
export type RequestBuilder<Request> = (request: Request) => ProviderRequest | null;
export type TaskClientDeps = ProviderRuntimeDeps & {
  readonly httpTimeoutMs: number;
};
export type ProviderTaskModule = {
  createClient(deps: TaskClientDeps): ProviderTaskClient;
  pollTimeoutMs(): number;
  readonly image: Partial<Record<ImageModelKey, RequestBuilder<ImageRenderRequest>>>;
  readonly video: Partial<Record<VideoModelKey, RequestBuilder<VideoRenderRequest>>>;
};
export const TEXT_MODEL_FAMILIES = ['gemini', 'deepseek'] as const;
export type TextModelFamily = (typeof TEXT_MODEL_FAMILIES)[number];
export type ProviderModule = {
  readonly id: Provider;
  readonly label: string;
  readonly credentialEnv: readonly string[];
  isConfigured(): boolean;
  readonly tasks?: ProviderTaskModule;
  readonly text?: Partial<Record<TextModelFamily, (deps: ProviderRuntimeDeps) => TextModel>>;
};
export function defineProviderModule(module: ProviderModule): ProviderModule {
  return module;
}
