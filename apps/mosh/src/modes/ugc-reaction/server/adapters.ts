import { definition as ugcReaction } from '../definition';
import { createLanePlanner } from '@/server/contexts/generation/infrastructure/modes/lane/lane-planner';
import { createLaneRenderer } from '@/server/contexts/generation/infrastructure/modes/lane/lane-renderer';
import type {
  ModeAdapterDeps,
  ModeAdapterPair,
} from '@/server/contexts/generation/infrastructure/modes/mode-adapter-deps';
import { createUgcReactionLaneMode } from './lane-mode';
export function createAdapters(deps: ModeAdapterDeps): ModeAdapterPair {
  const mode = createUgcReactionLaneMode({ recentPlans: deps.recentPlans });
  return {
    planner: createLanePlanner(ugcReaction, mode, { textModels: deps.textModels }),
    renderer: createLaneRenderer(ugcReaction, mode, {
      imageModels: deps.imageModels,
      download: deps.download,
      isFinalDownloadFailure: deps.isFinalDownloadFailure,
    }),
  };
}
