import { describe, expect, it } from 'vitest';
import type { UserId, WorkflowId } from '@/server/kernel/domain/brand';
import { createWorkflow, updateWorkflow } from './workflow';
const id = '11111111-1111-4111-8111-111111111111' as WorkflowId;
const ownerId = '22222222-2222-4222-8222-222222222222' as UserId;
const now = new Date('2026-09-16T12:00:00.000Z');
const oneNodeGraph = {
  nodes: [
    {
      id: 'g',
      kind: 'generation',
      mode: 'create_image',
      outputKind: 'image',
      outputs: 1,
      input: { prompt: 'a cat' },
      sockets: [],
    },
  ],
  edges: [],
};
describe('createWorkflow', () => {
  it('normalizes the name and validates the graph', () => {
    const workflow = createWorkflow({ id, ownerId, name: '  My workflow  ', graph: oneNodeGraph, now });
    expect(workflow).toMatchObject({ id, ownerId, name: 'My workflow', createdAt: now, updatedAt: now });
    expect(workflow.graph.nodes).toHaveLength(1);
  });
  it('rejects a blank name', () => {
    expect(() => createWorkflow({ id, ownerId, name: '   ', graph: oneNodeGraph, now })).toThrow(/needs a name/);
  });
  it('rejects an invalid graph', () => {
    expect(() => createWorkflow({ id, ownerId, name: 'Bad', graph: { nodes: 'nope' }, now })).toThrow();
  });
});
describe('updateWorkflow', () => {
  it('changes only what is given, and bumps updatedAt', () => {
    const workflow = createWorkflow({ id, ownerId, name: 'Original', graph: oneNodeGraph, now });
    const later = new Date(now.getTime() + 1000);
    const renamed = updateWorkflow(workflow, { name: 'Renamed' }, later);
    expect(renamed.name).toBe('Renamed');
    expect(renamed.graph).toEqual(workflow.graph);
    expect(renamed.updatedAt).toEqual(later);
  });
  it('replaces the graph when one is given', () => {
    const workflow = createWorkflow({ id, ownerId, name: 'Original', graph: oneNodeGraph, now });
    const twoNodeGraph = {
      nodes: [
        ...oneNodeGraph.nodes,
        {
          id: 'g2',
          kind: 'generation',
          mode: 'create_image',
          outputKind: 'image',
          outputs: 1,
          input: { prompt: 'a dog' },
          sockets: [],
        },
      ],
      edges: [],
    };
    const updated = updateWorkflow(workflow, { graph: twoNodeGraph }, now);
    expect(updated.graph.nodes).toHaveLength(2);
  });
});
