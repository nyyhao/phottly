import type {
  ModeAdapterDeps,
  ModeAdapterPair,
} from '@/server/contexts/generation/infrastructure/modes/mode-adapter-deps';
import { createSlideshowDeckPlanner } from './planner';
import { createSlideshowDeckRenderer } from './renderer';
export function createAdapters(deps: ModeAdapterDeps): ModeAdapterPair {
  return {
    planner: createSlideshowDeckPlanner({ textModels: deps.textModels, recentPlans: deps.recentPlans }),
    renderer: createSlideshowDeckRenderer(deps),
  };
}
