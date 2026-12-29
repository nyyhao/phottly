import { definition as ultrarealRemix } from '../definition';
import { createLanePlanner } from '@/server/contexts/generation/infrastructure/modes/lane/lane-planner';
import { createLaneRenderer } from '@/server/contexts/generation/infrastructure/modes/lane/lane-renderer';
import type {
  ModeAdapterDeps,
  ModeAdapterPair,
} from '@/server/contexts/generation/infrastructure/modes/mode-adapter-deps';
import { ultrarealRemixLaneMode } from './lane-mode';
export function createAdapters(deps: ModeAdapterDeps): ModeAdapterPair {
  return {
    planner: createLanePlanner(ultrarealRemix, ultrarealRemixLaneMode, { textModels: deps.textModels }),
    renderer: createLaneRenderer(ultrarealRemix, ultrarealRemixLaneMode, {
      imageModels: deps.imageModels,
      download: deps.download,
      isFinalDownloadFailure: deps.isFinalDownloadFailure,
    }),
  };
}
