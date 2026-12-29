import { describe, expect, it } from 'vitest';
import { AppError } from '@/server/kernel/domain/errors';
import {
  dependenciesOf,
  downstreamGenerationNodes,
  resolveNodeInput,
  validateGraph,
  type WorkflowGraph,
} from './graph';
const assetId = '11111111-1111-4111-8111-111111111111';
function chainGraph(): unknown {
  return {
    nodes: [
      { id: 'prompt', kind: 'prompt', text: 'a red bicycle' },
      {
        id: 'gen1',
        kind: 'generation',
        mode: 'create_image',
        outputKind: 'image',
        outputs: 1,
        input: { aspectRatio: '1:1' },
        sockets: [{ field: 'prompt', kind: 'text', required: true, multiple: false }],
      },
      {
        id: 'gen2',
        kind: 'generation',
        mode: 'create_image',
        outputKind: 'image',
        outputs: 1,
        input: {},
        sockets: [{ field: 'referenceAssetIds', kind: 'image', required: true, multiple: true }],
      },
    ],
    edges: [
      { id: 'e1', source: 'prompt', target: 'gen1', targetField: 'prompt' },
      { id: 'e2', source: 'gen1', target: 'gen2', targetField: 'referenceAssetIds' },
    ],
  };
}
describe('validateGraph', () => {
  it('accepts a valid chain and preserves node and edge order', () => {
    const graph = validateGraph(chainGraph());
    expect(graph.nodes.map((node) => node.id)).toEqual(['prompt', 'gen1', 'gen2']);
    expect(graph.edges.map((edge) => edge.id)).toEqual(['e1', 'e2']);
  });
  it('accepts a graph with no edges at all', () => {
    const graph = validateGraph({
      nodes: [
        {
          id: 'gen1',
          kind: 'generation',
          mode: 'create_image',
          outputKind: 'image',
          outputs: 1,
          input: {},
          sockets: [],
        },
      ],
      edges: [],
    });
    expect(graph.nodes).toHaveLength(1);
  });
  it('rejects a shape that does not parse', () => {
    expect(() => validateGraph({ nodes: 'nope', edges: [] })).toThrow(AppError);
  });
  it('rejects duplicate node ids', () => {
    const graph = chainGraph() as {
      nodes: unknown[];
    };
    graph.nodes.push({ id: 'prompt', kind: 'prompt', text: 'a second bicycle' });
    expect(() => validateGraph(graph)).toThrow(/unique/i);
  });
  it('rejects an edge from a node that does not exist', () => {
    const graph = chainGraph() as {
      edges: {
        source: string;
      }[];
    };
    graph.edges[0]!.source = 'missing';
    expect(() => validateGraph(graph)).toThrow(/does not exist/);
  });
  it('rejects an edge into a socket the target does not declare', () => {
    const graph = chainGraph() as {
      edges: {
        targetField: string;
      }[];
    };
    graph.edges[0]!.targetField = 'nope';
    expect(() => validateGraph(graph)).toThrow(/does not declare/);
  });
  it('rejects an edge whose kinds do not match', () => {
    const graph = {
      nodes: [
        { id: 'img', kind: 'image_input', assetId },
        {
          id: 'g',
          kind: 'generation',
          mode: 'create_image',
          outputKind: 'image',
          outputs: 1,
          input: {},
          sockets: [{ field: 'prompt', kind: 'text', required: false, multiple: false }],
        },
      ],
      edges: [{ id: 'e1', source: 'img', target: 'g', targetField: 'prompt' }],
    };
    expect(() => validateGraph(graph)).toThrow(/connects an? "image" output to a "text" socket/);
  });
  it('rejects a self-loop', () => {
    const graph = chainGraph() as {
      edges: {
        id: string;
        source: string;
        target: string;
        targetField: string;
      }[];
    };
    graph.edges[0]! = { id: 'e1', source: 'gen1', target: 'gen1', targetField: 'prompt' };
    expect(() => validateGraph(graph)).toThrow(/connects a node to itself/);
  });
  it('rejects a required socket left unconnected', () => {
    const graph = chainGraph() as {
      edges: unknown[];
    };
    graph.edges.length = 0;
    expect(() => validateGraph(graph)).toThrow(/requires a connection/);
  });
  it('rejects a second edge into a socket that does not accept multiple', () => {
    const graph = chainGraph() as {
      nodes: {
        id: string;
      }[];
      edges: {
        id: string;
        source: string;
        target: string;
        targetField: string;
      }[];
    };
    graph.edges.push({ id: 'e3', source: 'prompt', target: 'gen1', targetField: 'prompt' });
    expect(() => validateGraph(graph)).toThrow(/only one connection/);
  });
  it('rejects a cycle', () => {
    const graph = {
      nodes: [
        {
          id: 'a',
          kind: 'generation',
          mode: 'create_image',
          outputKind: 'image',
          outputs: 1,
          input: {},
          sockets: [{ field: 'referenceAssetIds', kind: 'image', required: false, multiple: true }],
        },
        {
          id: 'b',
          kind: 'generation',
          mode: 'create_image',
          outputKind: 'image',
          outputs: 1,
          input: {},
          sockets: [{ field: 'referenceAssetIds', kind: 'image', required: false, multiple: true }],
        },
      ],
      edges: [
        { id: 'e1', source: 'a', target: 'b', targetField: 'referenceAssetIds' },
        { id: 'e2', source: 'b', target: 'a', targetField: 'referenceAssetIds' },
      ],
    };
    expect(() => validateGraph(graph)).toThrow(/cycle/);
  });
  it('rejects a video node feeding another node (a video output is a sink)', () => {
    const graph = {
      nodes: [
        {
          id: 'v',
          kind: 'generation',
          mode: 'create_video',
          outputKind: 'video',
          outputs: 1,
          input: {},
          sockets: [],
        },
        {
          id: 'g',
          kind: 'generation',
          mode: 'create_image',
          outputKind: 'image',
          outputs: 1,
          input: {},
          sockets: [{ field: 'referenceAssetIds', kind: 'image', required: false, multiple: true }],
        },
      ],
      edges: [{ id: 'e1', source: 'v', target: 'g', targetField: 'referenceAssetIds' }],
    };
    expect(() => validateGraph(graph)).toThrow(/video/);
  });
  it('rejects a socket field also given as a literal input value', () => {
    const graph = {
      nodes: [
        {
          id: 'g',
          kind: 'generation',
          mode: 'create_image',
          outputKind: 'image',
          outputs: 1,
          input: { referenceAssetIds: [assetId] },
          sockets: [{ field: 'referenceAssetIds', kind: 'image', required: false, multiple: true }],
        },
      ],
      edges: [],
    };
    expect(() => validateGraph(graph)).toThrow(AppError);
  });
});
describe('dependenciesOf and downstreamGenerationNodes', () => {
  it('finds a generation node upstream of another, skipping source nodes', () => {
    const graph = validateGraph(chainGraph());
    expect(dependenciesOf(graph, 'gen1')).toEqual([]);
    expect(dependenciesOf(graph, 'gen2')).toEqual(['gen1']);
    expect(downstreamGenerationNodes(graph, 'gen1')).toEqual(['gen2']);
    expect(downstreamGenerationNodes(graph, 'gen2')).toEqual([]);
  });
});
describe('resolveNodeInput', () => {
  it('resolves a text socket from a prompt source and leaves it out when unresolved', () => {
    const graph = validateGraph(chainGraph()) as WorkflowGraph;
    expect(resolveNodeInput(graph, 'gen1', new Map())).toEqual({ aspectRatio: '1:1', prompt: 'a red bicycle' });
  });
  it('resolves an image socket from a completed upstream node, in edge order', () => {
    const graph = validateGraph(chainGraph()) as WorkflowGraph;
    const upstream = new Map([['gen1', { assetIds: [assetId] }]]);
    expect(resolveNodeInput(graph, 'gen2', upstream)).toEqual({ referenceAssetIds: [assetId] });
  });
  it('omits a socket whose upstream generation node has not completed yet', () => {
    const graph = validateGraph(chainGraph()) as WorkflowGraph;
    expect(resolveNodeInput(graph, 'gen2', new Map())).toEqual({});
  });
  it('collapses a single-value socket to one id instead of an array', () => {
    const graph = validateGraph({
      nodes: [
        { id: 'img', kind: 'image_input', assetId },
        {
          id: 'g',
          kind: 'generation',
          mode: 'custom_scene',
          outputKind: 'image',
          outputs: 1,
          input: {},
          sockets: [{ field: 'baseImageAssetId', kind: 'image', required: false, multiple: false }],
        },
      ],
      edges: [{ id: 'e1', source: 'img', target: 'g', targetField: 'baseImageAssetId' }],
    });
    expect(resolveNodeInput(graph, 'g', new Map())).toEqual({ baseImageAssetId: assetId });
  });
});
