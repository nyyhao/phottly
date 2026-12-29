import { describe, expect, it } from 'vitest';
import { STARTABLE_MODE_KEYS, type StartableModeKey } from '../../domain/modes/mode-keys';
import { isStartableMode, modeDefinition } from '../../domain/modes/registry';
import type { ModeAdapterDeps } from './mode-adapter-deps';
import { createModeAdapters } from './index';
const unused = () => {
  throw new Error('not used while building adapters');
};
function executablePlanning(mode: StartableModeKey): string {
  const definition = modeDefinition(mode);
  return isStartableMode(definition) ? definition.planning.kind : 'none';
}
const deps = {
  textModels: new Proxy({}, { get: () => ({ name: 'unused', generate: unused }) }),
  imageModels: new Proxy({}, { get: () => ({ render: unused }) }),
  videoModels: new Proxy({}, { get: () => ({ render: unused }) }),
  download: unused,
  isFinalDownloadFailure: () => false,
  recentPlans: unused,
} as unknown as ModeAdapterDeps;
describe('mode adapters', () => {
  it('build a renderer for every startable mode', () => {
    const adapters = createModeAdapters(deps);
    expect(Object.keys(adapters.pairs).sort()).toEqual([...STARTABLE_MODE_KEYS].sort());
    for (const mode of STARTABLE_MODE_KEYS) expect(adapters.renderer(mode)).toBeDefined();
  });
  it('have a planner exactly for the modes whose definition plans', () => {
    const adapters = createModeAdapters(deps);
    for (const mode of STARTABLE_MODE_KEYS) {
      const plans = executablePlanning(mode) !== 'none';
      expect(adapters.pairs[mode].planner !== null, mode).toBe(plans);
    }
  });
});
