import { definition as inspiration } from '../definition';
import { createLanePlanner } from '@/server/contexts/generation/infrastructure/modes/lane/lane-planner';
import { createLaneRenderer } from '@/server/contexts/generation/infrastructure/modes/lane/lane-renderer';
import type {
  ModeAdapterDeps,
  ModeAdapterPair,
} from '@/server/contexts/generation/infrastructure/modes/mode-adapter-deps';
import { inspirationLaneMode } from './lane-mode';
export function createAdapters(deps: ModeAdapterDeps): ModeAdapterPair {
  return {
    planner: createLanePlanner(inspiration, inspirationLaneMode, { textModels: deps.textModels }),
    renderer: createLaneRenderer(inspiration, inspirationLaneMode, {
      imageModels: deps.imageModels,
      download: deps.download,
      isFinalDownloadFailure: deps.isFinalDownloadFailure,
    }),
  };
}
