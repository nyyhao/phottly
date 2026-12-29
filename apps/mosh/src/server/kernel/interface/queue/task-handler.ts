import type { ZodType } from 'zod';
import type { Logger } from '../../application/ports';
import type { RegisteredTask, TaskSpec } from '../../application/tasks';
export type TaskRun = {
  readonly attempt: number;
  readonly isLastAttempt: boolean;
  readonly logger: Logger;
  retryLater(delayMs: number): Promise<void>;
};
export function defineTaskHandler<Payload extends Record<string, unknown>>(definition: {
  readonly spec: TaskSpec<Payload>;
  readonly payload: ZodType<Payload>;
  handle(payload: Payload, run: TaskRun): Promise<void>;
}): RegisteredTask {
  const { spec } = definition;
  return {
    name: spec.name,
    async run(raw, job) {
      const parsed = definition.payload.safeParse(raw);
      if (!parsed.success) {
        job.logger.error('Dropped a job whose payload does not match its task', { issues: parsed.error.issues });
        return;
      }
      const payload = parsed.data;
      await definition.handle(payload, {
        attempt: job.attempt,
        isLastAttempt: job.attempt >= job.maxAttempts,
        logger: job.logger,
        retryLater: (delayMs) =>
          job.schedule(spec.name, payload, {
            runAt: new Date(Date.now() + delayMs),
            jobKey: spec.jobKey(payload),
            maxAttempts: spec.maxAttempts,
          }),
      });
    },
  };
}
