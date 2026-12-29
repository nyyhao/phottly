import { MODE_ADAPTER_FACTORIES } from '@/modes/_registry/server/adapters';
import { AppError } from '@/server/kernel/domain/errors';
import type { ModeAdapters, ModePlanner, ModeRenderer } from '../../application/ports';
import type { StartableModeKey } from '../../domain/modes/mode-keys';
import type { ModeAdapterDeps, ModeAdapterPair } from './mode-adapter-deps';
export function createModeAdapters(deps: ModeAdapterDeps): ModeAdapters & {
  readonly pairs: Readonly<Record<StartableModeKey, ModeAdapterPair>>;
} {
  const pairs = Object.fromEntries(
    (Object.keys(MODE_ADAPTER_FACTORIES) as StartableModeKey[]).map((mode) => [
      mode,
      MODE_ADAPTER_FACTORIES[mode](deps),
    ]),
  ) as Record<StartableModeKey, ModeAdapterPair>;
  return {
    pairs,
    planner(mode): ModePlanner {
      const planner = pairs[mode].planner;
      if (!planner) {
        throw new AppError(
          'internal',
          'generation.mode_has_no_planner',
          `Mode ${mode} is not planned by a planner.`,
        );
      }
      return planner;
    },
    renderer(mode): ModeRenderer {
      return pairs[mode].renderer;
    },
  };
}
