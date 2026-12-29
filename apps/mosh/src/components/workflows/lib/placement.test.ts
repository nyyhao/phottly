import { describe, expect, it } from 'vitest';
import type { WorkflowNode } from './types';
import { nextStepPosition } from './placement';

describe('workflow library placement', () => {
  it('spaces unmeasured steps in rows and respects existing nodes', () => {
    const nodes: WorkflowNode[] = [];
    const center = { x: 124, y: 96 };
    for (let i = 0; i < 5; i++) {
      const position = nextStepPosition(nodes, center);
      nodes.push({ id: String(i), type: 'prompt', position, data: { label: 'Prompt', status: 'idle' } });
    }
    expect(nodes.map((n) => n.position)).toEqual([
      { x: 0, y: 0 },
      { x: 384, y: 0 },
      { x: 768, y: 0 },
      { x: 0, y: 468 },
      { x: 384, y: 468 },
    ]);
    nodes[4].measured = { width: 240, height: 686 };
    nodes[4].position.x = 768;
    expect(nextStepPosition(nodes, center)).toEqual({ x: 0, y: 1250 });
  });
});
