import type { JobQueue, Logger, Transaction } from './ports';
export type TaskSpec<Payload extends Record<string, unknown>> = {
  readonly name: string;
  readonly maxAttempts: number;
  jobKey(payload: Payload): string;
};
export function taskSpec<Payload extends Record<string, unknown>>(spec: TaskSpec<Payload>): TaskSpec<Payload> {
  return spec;
}
export function enqueueTask<Payload extends Record<string, unknown>>(
  queue: JobQueue,
  tx: Transaction,
  spec: TaskSpec<Payload>,
  payload: Payload,
  options: {
    readonly runAt?: Date;
  } = {},
): Promise<void> {
  return queue.enqueue(tx, spec.name, payload, {
    jobKey: spec.jobKey(payload),
    maxAttempts: spec.maxAttempts,
    ...(options.runAt ? { runAt: options.runAt } : {}),
  });
}
export type QueueJob = {
  readonly attempt: number;
  readonly maxAttempts: number;
  readonly logger: Logger;
  schedule(
    task: string,
    payload: Record<string, unknown>,
    options: {
      runAt: Date;
      jobKey: string;
      maxAttempts: number;
    },
  ): Promise<void>;
};
export type RegisteredTask = {
  readonly name: string;
  run(payload: unknown, job: QueueJob): Promise<void>;
};
