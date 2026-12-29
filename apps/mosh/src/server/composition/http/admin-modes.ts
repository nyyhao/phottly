import {
  saveProviderRoutingRequest,
  setModeAvailabilityRequest,
  type AdminModeResponse,
  type AdminProvidersResponse,
} from '@/contracts/admin';
import type { AdminModeEntry, AdminProviders } from '@/server/contexts/generation';
import type { Actor } from '@/server/kernel/application/ports';
import type { App } from '../app';
import { runAction, type ActionResult } from './action-result';
export type AdminModesDeps = {
  readonly generation: Pick<
    App['generation'],
    'listAdminModes' | 'setModeAvailability' | 'listAdminProviders' | 'saveProviderRouting'
  >;
};
export async function loadAdminModes(deps: AdminModesDeps, actor: Actor): Promise<AdminModeResponse[]> {
  return (await deps.generation.listAdminModes(actor)).map(toModeResponse);
}
export function setModeAvailability(
  deps: AdminModesDeps,
  actor: Actor,
  input: unknown,
): Promise<ActionResult<AdminModeResponse>> {
  return runAction(setModeAvailabilityRequest, input, async ({ mode, availability }) =>
    toModeResponse(await deps.generation.setModeAvailability(actor, mode, availability)),
  );
}
export async function loadAdminProviders(deps: AdminModesDeps, actor: Actor): Promise<AdminProvidersResponse> {
  return toProvidersResponse(await deps.generation.listAdminProviders(actor));
}
export function saveProviderRouting(
  deps: AdminModesDeps,
  actor: Actor,
  input: unknown,
): Promise<ActionResult<AdminProvidersResponse>> {
  return runAction(saveProviderRoutingRequest, input, async ({ providers }) =>
    toProvidersResponse(await deps.generation.saveProviderRouting(actor, providers)),
  );
}
function toModeResponse(entry: AdminModeEntry): AdminModeResponse {
  return { ...entry, labels: { ...entry.labels }, models: [...entry.models] };
}
function toProvidersResponse(result: AdminProviders): AdminProvidersResponse {
  return {
    providers: result.providers.map((provider) => ({
      ...provider,
      credentialEnv: [...provider.credentialEnv],
      imageModels: [...provider.imageModels],
      videoModels: [...provider.videoModels],
      textModels: [...provider.textModels],
    })),
    coverage: result.coverage.map((entry) => ({ ...entry, providers: [...entry.providers] })),
  };
}
