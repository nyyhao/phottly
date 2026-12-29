import type { Clock, JobQueue, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import type { RunId } from '@/server/kernel/domain/brand';
import { isRetryable } from '@/server/kernel/domain/errors';
import type { GenerationRun, PlannedSlot } from '../domain/run/generation-run';
import { isTerminalSlot } from '../domain/run/run-slot';
import type { ModeAdapters, RunRepository } from './ports';
import { executableDefinition } from './run-definition';
import { signRunReferences, type ReferenceSigningDeps } from './run-references';
import { endRun, type EndRunDeps } from './settle-run';
import { GENERATION_TASKS } from './tasks';
export type ExecuteRunDeps = ReferenceSigningDeps &
  EndRunDeps & {
    readonly uow: UnitOfWork;
    readonly runs: RunRepository;
    readonly adapters: ModeAdapters;
    readonly queue: JobQueue;
    readonly clock: Clock;
  };
export const makeExecuteRun =
  (deps: ExecuteRunDeps) =>
  async ({ runId }: { runId: RunId }): Promise<void> => {
    const started = await deps.uow.run(async (tx) => {
      const run = await deps.runs.getForUpdate(tx, runId);
      if (!run || run.isFinished) return null;
      if (run.status === 'queued') {
        run.start(deps.clock.now());
        await deps.runs.save(tx, run);
      }
      if (run.stage !== 'planning') {
        await enqueueRenders(tx, deps.queue, run, ['pending', 'rendering']);
        return null;
      }
      return run.toState();
    });
    if (!started) return;
    const definition = executableDefinition(started);
    let plans: readonly PlannedSlot[];
    if (started.slots.every((slot) => slot.plan !== null)) {
      plans = started.slots.map((slot) => ({ title: slot.title, plan: slot.plan }));
    } else if (definition.planning.kind === 'none') {
      plans = started.slots.map(() => ({ title: null, plan: null }));
    } else {
      try {
        const references = await signRunReferences(deps, started, definition, null);
        plans = await deps.adapters.planner(definition.key).plan({ run: started, references });
      } catch (error) {
        if (isRetryable(error)) throw error;
        plans = [];
      }
    }
    await deps.uow.run(async (tx) => {
      const run = await deps.runs.getForUpdate(tx, runId);
      if (!run || run.isFinished || run.stage !== 'planning') return;
      run.applyPlans(plans, definition.planning.shortfall, deps.clock.now());
      if (run.isFinished) await endRun(tx, deps, run);
      await deps.runs.save(tx, run);
      if (!run.isFinished) await enqueueRenders(tx, deps.queue, run, ['pending']);
    });
  };
export async function enqueueRenders(
  tx: Transaction,
  queue: JobQueue,
  run: GenerationRun,
  statuses: readonly ('pending' | 'rendering')[],
): Promise<void> {
  const definition = executableDefinition(run.toState());
  const open = run.slots.filter((slot) => (statuses as readonly string[]).includes(slot.status));
  const anchor = run.slots[0];
  const anchorOpen = definition.rendering.anchorFirst && anchor !== undefined && !isTerminalSlot(anchor);
  for (const slot of anchorOpen ? open.filter((candidate) => candidate.index === 0) : open) {
    await enqueueTask(queue, tx, GENERATION_TASKS.renderSlot, { runId: run.id, slotIndex: slot.index });
  }
}
