import { AppError } from '@/server/kernel/domain/errors';
import type { StartableModeDefinition } from '../domain/modes/mode-definition';
import { modeDefinition, isStartableMode } from '../domain/modes/registry';
import type { GenerationRunState } from '../domain/run/generation-run';
export function executableDefinition(run: GenerationRunState): StartableModeDefinition {
  const definition = modeDefinition(run.mode);
  if (!isStartableMode(definition)) {
    throw new AppError('internal', 'generation.run_not_executable', 'This run cannot be executed.', {
      details: { runId: run.id, mode: run.mode },
    });
  }
  return definition;
}
