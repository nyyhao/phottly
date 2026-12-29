import { isRetryable } from '@/server/kernel/domain/errors';
import type { RunId } from '@/server/kernel/domain/brand';
import type { ProviderCallsPort, ProviderTaskCancelPort } from './ports';
export type CancelProviderTasksDeps = {
  readonly providerCalls: ProviderCallsPort;
  readonly providerTaskCancel: ProviderTaskCancelPort;
};
export type ProviderCancelResult = {
  readonly slotIndex: number;
  readonly provider: string;
  readonly outcome: 'cancelled' | 'unsupported' | 'failed';
};
export const makeCancelProviderTasks =
  (deps: CancelProviderTasksDeps) =>
  async ({ runId }: { runId: RunId }): Promise<readonly ProviderCancelResult[]> => {
    const calls = await deps.providerCalls.listCancelledRenderCalls(runId);
    const results: ProviderCancelResult[] = [];
    for (const call of calls) {
      try {
        const outcome = await deps.providerTaskCancel.cancel({ provider: call.provider, taskId: call.taskId });
        results.push({ slotIndex: call.slotIndex, provider: call.provider, outcome });
      } catch (error) {
        if (isRetryable(error)) throw error;
        results.push({ slotIndex: call.slotIndex, provider: call.provider, outcome: 'failed' });
      }
    }
    return results;
  };
