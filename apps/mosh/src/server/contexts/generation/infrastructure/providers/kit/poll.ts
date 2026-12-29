import type { Clock } from '@/server/kernel/application/ports';
import { AppError } from '@/server/kernel/domain/errors';
import type { Provider } from '../../../domain/vocabulary';
import type { Sleep } from './rate-limiter';
export type ProviderTaskStatus =
  | {
      readonly kind: 'pending';
    }
  | {
      readonly kind: 'succeeded';
      readonly urls: readonly string[];
    }
  | {
      readonly kind: 'failed';
      readonly detail: string;
      readonly refusedByProvider: boolean;
    };
export interface ProviderTaskClient {
  readonly provider: Provider;
  submit(model: string, input: Record<string, unknown>): Promise<string>;
  status(taskId: string): Promise<ProviderTaskStatus>;
}
export class ProviderSubmitRefused extends Error {
  constructor() {
    super('Provider declined the request.');
  }
}
export class ProviderSubmitFailed extends Error {
  readonly detail: string;
  constructor(
    detail: string,
    options: {
      cause?: unknown;
    } = {},
  ) {
    super('Provider task submission failed');
    this.name = 'ProviderSubmitFailed';
    this.detail = detail;
    if (options.cause !== undefined) this.cause = options.cause;
  }
}
const INITIAL_INTERVAL_MS = 5000;
const BACKOFF_AFTER_MS = 30000;
const MAX_INTERVAL_MS = 20000;
const BACKOFF_FACTOR = 1.5;
export type PollOptions = {
  readonly timeoutMs: number;
  readonly clock?: Clock;
  readonly sleep?: Sleep;
  readonly signal?: AbortSignal;
};
export async function pollUntilDone(
  client: Pick<ProviderTaskClient, 'status'>,
  taskId: string,
  options: PollOptions,
): Promise<
  Extract<
    ProviderTaskStatus,
    {
      kind: 'succeeded' | 'failed';
    }
  >
> {
  const clock = options.clock ?? { now: () => new Date() };
  const sleep = options.sleep ?? defaultSleep;
  const startedAt = clock.now().getTime();
  let intervalMs = INITIAL_INTERVAL_MS;
  for (;;) {
    if (options.signal?.aborted) {
      throw new AppError(
        'unavailable',
        'providers.poll.aborted',
        'The render was cancelled while waiting on the provider.',
      );
    }
    const elapsedMs = clock.now().getTime() - startedAt;
    if (elapsedMs > options.timeoutMs) {
      throw new AppError(
        'unavailable',
        'providers.poll.timeout',
        `The provider did not finish within ${Math.round(options.timeoutMs / 60000)} minutes.`,
      );
    }
    const status = await client.status(taskId);
    if (status.kind !== 'pending') {
      return status;
    }
    await sleep(intervalMs);
    if (clock.now().getTime() - startedAt > BACKOFF_AFTER_MS) {
      intervalMs = Math.min(Math.round(intervalMs * BACKOFF_FACTOR), MAX_INTERVAL_MS);
    }
  }
}
function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
