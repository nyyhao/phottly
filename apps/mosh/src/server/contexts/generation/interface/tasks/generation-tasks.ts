import { z } from 'zod';
import type { RegisteredTask } from '@/server/kernel/application/tasks';
import type { RunId } from '@/server/kernel/domain/brand';
import { isAppError, isRetryable } from '@/server/kernel/domain/errors';
import { defineTaskHandler, type TaskRun } from '@/server/kernel/interface/queue/task-handler';
import type { makeCancelProviderTasks } from '../../application/cancel-provider-tasks';
import type { makeExecuteRun } from '../../application/execute-run';
import type { makeFailRun } from '../../application/fail-run';
import type { makeFinalizeRun } from '../../application/finalize-run';
import type { makeRenderSlot } from '../../application/render-slot';
import type { makeSweepStuckRuns } from '../../application/sweep-stuck-runs';
import { GENERATION_TASKS } from '../../application/tasks';
import type { FailureCode } from '../../domain/vocabulary';
export type GenerationTaskUseCases = {
  readonly executeRun: ReturnType<typeof makeExecuteRun>;
  readonly renderSlot: ReturnType<typeof makeRenderSlot>;
  readonly finalizeRun: ReturnType<typeof makeFinalizeRun>;
  readonly failRun: ReturnType<typeof makeFailRun>;
  readonly cancelProviderTasks: ReturnType<typeof makeCancelProviderTasks>;
  readonly sweepStuckRuns: ReturnType<typeof makeSweepStuckRuns>;
};
export function leaseRetryDelayMs(random: () => number = Math.random): number {
  return 5000 + Math.floor(random() * 10000);
}
const runPayload = z.object({ runId: z.uuid().transform((id) => id as RunId) });
const slotPayload = z.object({
  runId: z.uuid().transform((id) => id as RunId),
  slotIndex: z.number().int().nonnegative(),
});
export function generationTasks(useCases: GenerationTaskUseCases): RegisteredTask[] {
  return [
    defineTaskHandler({
      spec: GENERATION_TASKS.executeRun,
      payload: runPayload,
      async handle({ runId }, run) {
        try {
          await useCases.executeRun({ runId });
        } catch (error) {
          const failureCode = giveUpCode(error, run, 'planning_failed');
          if (!failureCode) throw error;
          run.logger.error('Run execution gave up', { runId, failureCode, error });
          await useCases.failRun({ runId, failureCode });
        }
      },
    }),
    defineTaskHandler({
      spec: GENERATION_TASKS.renderSlot,
      payload: slotPayload,
      async handle({ runId, slotIndex }, run) {
        try {
          const outcome = await useCases.renderSlot({ runId, slotIndex });
          if (outcome === 'deferred') await run.retryLater(leaseRetryDelayMs());
        } catch (error) {
          const failureCode = giveUpCode(error, run, 'provider_error');
          if (!failureCode) throw error;
          run.logger.error('Slot render gave up', { runId, slotIndex, failureCode, error });
          await useCases.failRun({ runId, slotIndex, failureCode });
        }
      },
    }),
    defineTaskHandler({
      spec: GENERATION_TASKS.finalizeRun,
      payload: runPayload,
      async handle({ runId }) {
        await useCases.finalizeRun({ runId });
      },
    }),
    defineTaskHandler({
      spec: GENERATION_TASKS.cancelProviderTasks,
      payload: runPayload,
      async handle({ runId }, run) {
        const results = await useCases.cancelProviderTasks({ runId });
        for (const result of results) {
          if (result.outcome === 'failed') {
            run.logger.error('Provider task cancel failed', {
              runId,
              slotIndex: result.slotIndex,
              provider: result.provider,
            });
          }
        }
      },
    }),
    defineTaskHandler({
      spec: GENERATION_TASKS.sweepStuckRuns,
      payload: z.object({}),
      async handle() {
        await useCases.sweepStuckRuns();
      },
    }),
  ];
}
function giveUpCode(error: unknown, run: TaskRun, exhaustedCode: FailureCode): FailureCode | null {
  if (isAppError(error) && !isRetryable(error)) return 'internal';
  return run.isLastAttempt ? exhaustedCode : null;
}
