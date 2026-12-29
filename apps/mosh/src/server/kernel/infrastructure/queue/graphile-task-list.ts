import type { TaskList } from 'graphile-worker';
import type { Logger } from '../../application/ports';
import type { RegisteredTask } from '../../application/tasks';
export function toGraphileTaskList(tasks: readonly RegisteredTask[], logger: Logger): TaskList {
  const names = new Set<string>();
  const list: TaskList = {};
  for (const task of tasks) {
    if (names.has(task.name)) throw new Error(`Task ${task.name} is registered twice`);
    names.add(task.name);
    list[task.name] = async (payload, helpers) => {
      const jobLogger = logger.child({ task: task.name, jobId: helpers.job.id, attempt: helpers.job.attempts });
      await task.run(payload, {
        attempt: helpers.job.attempts,
        maxAttempts: helpers.job.max_attempts,
        logger: jobLogger,
        schedule: async (name, nextPayload, options) => {
          await helpers.addJob(name, nextPayload, options);
        },
      });
    };
  }
  return list;
}
