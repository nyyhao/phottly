import type {
  Clock,
  EnqueueOptions,
  IdGenerator,
  JobQueue,
  LogFields,
  Logger,
  Transaction,
  UnitOfWork,
} from '../application/ports';
import type { RateLimiter } from '../application/rate-limiter';
export function fixedClock(start: Date | string): Clock & {
  advance(ms: number): void;
  set(to: Date | string): void;
} {
  let current = new Date(start);
  return {
    now: () => new Date(current),
    advance: (ms) => {
      current = new Date(current.getTime() + ms);
    },
    set: (to) => {
      current = new Date(to);
    },
  };
}
export function sequentialIds(): IdGenerator {
  let next = 1;
  return {
    newId: () => `00000000-0000-7000-8000-${String(next++).padStart(12, '0')}`,
  };
}
export type RecordedLog = {
  level: string;
  message: string;
  fields: LogFields;
};
export function recordingLogger(
  records: RecordedLog[] = [],
  bindings: LogFields = {},
): Logger & {
  records: RecordedLog[];
} {
  const write =
    (level: string) =>
    (message: string, fields: LogFields = {}) => {
      records.push({ level, message, fields: { ...bindings, ...fields } });
    };
  return {
    records,
    debug: write('debug'),
    info: write('info'),
    warn: write('warn'),
    error: write('error'),
    child: (fields) => recordingLogger(records, { ...bindings, ...fields }),
  };
}
export function immediateUnitOfWork(): UnitOfWork & {
  runs: number;
} {
  const uow = {
    runs: 0,
    run: async <T>(work: (tx: Transaction) => Promise<T>) => {
      uow.runs += 1;
      return work({} as Transaction);
    },
  };
  return uow;
}
export type RecordedJob = {
  task: string;
  payload: Record<string, unknown>;
  options: EnqueueOptions;
};
export function recordingJobQueue(): JobQueue & {
  jobs: RecordedJob[];
} {
  const jobs: RecordedJob[] = [];
  return {
    jobs,
    enqueue: async (_tx, task, payload, options = {}) => {
      jobs.push({ task, payload, options });
    },
  };
}
export function inMemoryRateLimiter(clock: Clock = { now: () => new Date() }): RateLimiter {
  const counts = new Map<string, number>();
  return {
    async consume(bucket, key, { limit, windowSeconds }) {
      const windowMs = windowSeconds * 1000;
      const nowMs = clock.now().getTime();
      const windowStartMs = Math.floor(nowMs / windowMs) * windowMs;
      const mapKey = `${bucket}\u0000${key}\u0000${windowStartMs}`;
      const count = (counts.get(mapKey) ?? 0) + 1;
      counts.set(mapKey, count);
      const allowed = count <= limit;
      const retryAfterSeconds = allowed ? 0 : Math.max(1, Math.ceil((windowStartMs + windowMs - nowMs) / 1000));
      return { allowed, retryAfterSeconds };
    },
  };
}
