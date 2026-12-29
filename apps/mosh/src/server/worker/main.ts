import { createLogger } from '@/server/kernel/infrastructure/logger';
import { Logger as GraphileLogger, parseCronItems, run, type LogLevel as GraphileLogLevel } from 'graphile-worker';
import { createApp } from '@/server/composition/app';
import { createPlatform } from '@/server/composition/platform';
import { workerConfig, WORKER_CRONTAB, workerTasks } from '@/server/composition/worker';
import type { Logger as KernelLogger } from '@/server/kernel/application/ports';
import { kernelConfig } from '@/server/kernel/infrastructure/config';
import { toGraphileTaskList } from '@/server/kernel/infrastructure/queue/graphile-task-list';
function toKernelLevel(level: GraphileLogLevel): 'debug' | 'info' | 'warn' | 'error' {
  return level === 'warning' ? 'warn' : level;
}
function toGraphileLogger(logger: KernelLogger): GraphileLogger {
  return new GraphileLogger((scope) => {
    const scoped = logger.child({ component: 'graphile-worker', ...scope });
    return (level, message, meta) => {
      const summary = level === 'error' || level === 'warning' ? 'Graphile Worker reported a problem' : message;
      scoped[toKernelLevel(level)](summary, meta);
    };
  });
}
async function main(): Promise<void> {
  const platform = createPlatform();
  const app = createApp(platform);
  const concurrency = workerConfig().WORKER_CONCURRENCY;
  const graphileLogger = toGraphileLogger(platform.logger);
  const taskList = toGraphileTaskList(workerTasks(app), platform.logger);
  const parsedCronItems = parseCronItems([...WORKER_CRONTAB]);
  platform.logger.info('Worker starting', {
    concurrency,
    tasks: Object.keys(taskList),
    crontabEntries: parsedCronItems.length,
  });
  const runner = await run({
    connectionString: kernelConfig().DATABASE_URL,
    concurrency,
    logger: graphileLogger,
    taskList,
    parsedCronItems,
    noHandleSignals: true,
    minResetLockedInterval: 10 * 60000,
    maxResetLockedInterval: 12 * 60000,
  });
  let shuttingDown = false;
  const shutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    platform.logger.info('Worker shutting down', { signal });
    void runner
      .stop()
      .then(() => platform.close())
      .then(() => {
        platform.logger.info('Worker shut down cleanly');
        process.exit(0);
      })
      .catch((error: unknown) => {
        platform.logger.error('Worker shutdown failed', { error });
        process.exit(1);
      });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  await runner.promise;
}
main().catch((error: unknown) => {
  createLogger({ level: 'error' }).error(
    'Worker failed to start. Check the environment, database and migrations.',
    { error },
  );
  process.exit(1);
});
