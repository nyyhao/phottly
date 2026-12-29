import type { Actor } from '@/server/kernel/application/ports';
import type { RunId } from '@/server/kernel/domain/brand';
import { generationErrors } from './errors';
import { runDeliveryUrls, toRunView, type RunView } from './get-run';
import type { AdminRunQueries, MediaPort, ProviderCallRecord } from './ports';
import type { GenerationRunState } from '../domain/run/generation-run';
import { requireAdmin } from './require-admin';
export type RunTrace = {
  readonly run: RunView;
  readonly input: GenerationRunState['input'];
  readonly renderModel: GenerationRunState['renderModel'];
  readonly providerCalls: readonly ProviderCallRecord[];
};
export type GetRunTraceDeps = {
  readonly adminRunQueries: AdminRunQueries;
  readonly media: MediaPort;
};
export const makeGetRunTrace =
  (deps: GetRunTraceDeps) =>
  async (actor: Actor, runId: RunId): Promise<RunTrace> => {
    requireAdmin(actor);
    const trace = await deps.adminRunQueries.getRunTrace(runId);
    if (!trace) throw generationErrors.runNotFound();
    const deliveryUrls = await runDeliveryUrls(deps.media, trace.run.ownerId, [trace.run]);
    return {
      run: toRunView(trace.run, deliveryUrls),
      input: trace.run.input,
      renderModel: trace.run.renderModel,
      providerCalls: trace.providerCalls,
    };
  };
