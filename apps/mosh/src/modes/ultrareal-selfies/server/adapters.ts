import { definition as ultrarealSelfies } from '../definition';
import { createLanePlanner } from '@/server/contexts/generation/infrastructure/modes/lane/lane-planner';
import { createLaneRenderer } from '@/server/contexts/generation/infrastructure/modes/lane/lane-renderer';
import type {
  ModeAdapterDeps,
  ModeAdapterPair,
} from '@/server/contexts/generation/infrastructure/modes/mode-adapter-deps';
import { ultrarealSelfiesLaneMode } from './lane-mode';
export function createAdapters(deps: ModeAdapterDeps): ModeAdapterPair {
  return {
    planner: createLanePlanner(ultrarealSelfies, ultrarealSelfiesLaneMode, {
      textModels: deps.textModels,
      logger: deps.logger,
    }),
    renderer: createLaneRenderer(ultrarealSelfies, ultrarealSelfiesLaneMode, {
      imageModels: deps.imageModels,
      download: deps.download,
      isFinalDownloadFailure: deps.isFinalDownloadFailure,
    }),
  };
}
