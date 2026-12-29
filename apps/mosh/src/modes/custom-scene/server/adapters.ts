import { definition as customScene } from '../definition';
import { createLanePlanner } from '@/server/contexts/generation/infrastructure/modes/lane/lane-planner';
import { createLaneRenderer } from '@/server/contexts/generation/infrastructure/modes/lane/lane-renderer';
import type {
  ModeAdapterDeps,
  ModeAdapterPair,
} from '@/server/contexts/generation/infrastructure/modes/mode-adapter-deps';
import { customSceneLaneMode } from './lane-mode';
export function createAdapters(deps: ModeAdapterDeps): ModeAdapterPair {
  return {
    planner: createLanePlanner(customScene, customSceneLaneMode, { textModels: deps.textModels }),
    renderer: createLaneRenderer(customScene, customSceneLaneMode, {
      imageModels: deps.imageModels,
      download: deps.download,
      isFinalDownloadFailure: deps.isFinalDownloadFailure,
    }),
  };
}
