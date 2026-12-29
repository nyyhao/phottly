import { describe, expect, it } from 'vitest';
import { paths } from './paths';
describe('paths', () => {
  it('builds collection paths under /api/v1', () => {
    expect(paths.me()).toBe('/api/v1/me');
    expect(paths.modes()).toBe('/api/v1/modes');
    expect(paths.runs()).toBe('/api/v1/runs');
    expect(paths.personas()).toBe('/api/v1/personas');
    expect(paths.assets()).toBe('/api/v1/assets');
  });
  it('builds member paths from ids', () => {
    expect(paths.run('r1')).toBe('/api/v1/runs/r1');
    expect(paths.runCancellation('r1')).toBe('/api/v1/runs/r1/cancellation');
    expect(paths.runSlotRegenerations('r1', 2)).toBe('/api/v1/runs/r1/slots/2/regenerations');
    expect(paths.personaImage('p1', 'i1')).toBe('/api/v1/personas/p1/images/i1');
    expect(paths.assetContent('a1', 'thumbnail')).toBe('/api/v1/assets/a1/content?variant=thumbnail');
  });
  it('keeps workflow runs on their own collection', () => {
    expect(paths.workflowRun('w1')).toBe('/api/v1/workflow-runs/w1');
    expect(paths.workflowRunCancellation('w1')).toBe('/api/v1/workflow-runs/w1/cancellation');
  });
});
