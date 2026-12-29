import type {
  ModeAdapterDeps,
  ModeAdapterPair,
} from '@/server/contexts/generation/infrastructure/modes/mode-adapter-deps';
import { createCreateImageRenderer } from './renderer';
export function createAdapters(deps: ModeAdapterDeps): ModeAdapterPair {
  return {
    planner: null,
    renderer: createCreateImageRenderer(deps),
  };
}
