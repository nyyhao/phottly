import { definition as imageToJson } from '../definition';
import type {
  ModeAdapterDeps,
  ModeAdapterPair,
} from '@/server/contexts/generation/infrastructure/modes/mode-adapter-deps';
import { createImageToJsonPlanner } from './planner';
import { createImageToJsonRenderer } from './renderer';
export function createAdapters(deps: ModeAdapterDeps): ModeAdapterPair {
  return {
    planner: createImageToJsonPlanner(imageToJson, { textModels: deps.textModels }),
    renderer: createImageToJsonRenderer(),
  };
}
