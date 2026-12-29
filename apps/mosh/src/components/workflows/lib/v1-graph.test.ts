import { describe, expect, it } from 'vitest';
import { HANDLE_IMAGE, HANDLE_PROMPT, HANDLE_START_FRAME } from './types';
import { legacyDocToV1Graph, v1GraphToLegacyDoc, type V1Graph } from './v1-graph';
const PERSONA = 'cdcc7aae-5c52-44a9-90dc-0ca6ff5eb5b8';
const ASSET = '94ad13d9-d1bf-44cc-8f63-c6c6989697e9';
function node(id: string, type: string, data: Record<string, unknown> = {}, position = { x: 0, y: 0 }) {
  return { id, type, position, data: { label: id, status: 'idle', ...data } };
}
function edge(id: string, source: string, target: string, targetHandle: string, sourceHandle?: string) {
  return { id, source, target, sourceHandle, targetHandle };
}
describe('legacyDocToV1Graph', () => {
  it('preserves the selected video engine, duration, and tier across save and restore', () => {
    const { graph } = legacyDocToV1Graph({
      nodes: [
        node('v', 'videoGenerate', {
          model: 'seedance-2-6-flash',
          durationSeconds: 24,
          resolution: '1080p',
          mode: 'std',
          text: 'Sunrise',
        }),
      ],
      edges: [],
    });
    expect(graph.nodes[0]).toMatchObject({
      model: 'seedance-2-6-flash',
      input: { quality: '1080p', durationSeconds: 24 },
    });
    const restored = v1GraphToLegacyDoc(graph);
    expect(restored.nodes[0]?.data).toMatchObject({
      model: 'seedance-2-6-flash',
      resolution: '1080p',
      durationSeconds: 24,
    });
  });
  it('keeps the subject model on studio nodes', () => {
    const { graph } = legacyDocToV1Graph({
      nodes: [
        node('s', 'studioMode', {
          studioGenerationMode: 'photoshoot',
          avatarAssetId: PERSONA,
          renderModel: 'nano-banana-3',
        }),
      ],
      edges: [],
    });
    expect(graph.nodes[0]).toMatchObject({ mode: 'posts', model: 'nano-banana-3' });
    expect(v1GraphToLegacyDoc(graph).nodes[0]?.data.renderModel).toBe('nano-banana-3');
  });

  it('maps a prompt → imageGenerate chain with a prompt socket', () => {
    const { graph, notes } = legacyDocToV1Graph({
      nodes: [
        node('p1', 'prompt', { text: 'a rainy alley at dusk' }),
        node('g1', 'imageGenerate', { model: 'gpt-image-2', aspectRatio: '2:3' }),
      ],
      edges: [edge('xy-edge__p1-g1', 'p1', 'g1', HANDLE_PROMPT)],
    });
    expect(graph.nodes).toEqual([
      { id: 'p1', kind: 'prompt', text: 'a rainy alley at dusk' },
      {
        id: 'g1',
        kind: 'generation',
        mode: 'create_image',
        model: 'gpt-image-2',
        outputKind: 'image',
        subjectPersonaId: null,
        outputs: 1,
        input: { aspectRatio: '2:3' },
        sockets: [{ field: 'prompt', kind: 'text', required: false, multiple: false }],
      },
    ]);
    expect(graph.edges).toEqual([{ id: 'xy-edge__p1-g1', source: 'p1', target: 'g1', targetField: 'prompt' }]);
    expect(notes).toEqual([]);
  });
  it('collects imageInput edges into a multiple referenceAssetIds socket', () => {
    const { graph } = legacyDocToV1Graph({
      nodes: [
        node('i1', 'imageInput', { assetId: ASSET }),
        node('i2', 'imageInput', { assetId: '5d7d1521-2a5b-439f-9de6-76228ae54f42' }),
        node('g1', 'imageGenerate', {}),
      ],
      edges: [edge('e1', 'i1', 'g1', HANDLE_IMAGE), edge('e2', 'i2', 'g1', HANDLE_IMAGE)],
    });
    const gen = graph.nodes.find((n) => n.id === 'g1');
    expect(gen).toMatchObject({ kind: 'generation', mode: 'create_image' });
    expect(gen && 'sockets' in gen && gen.sockets).toEqual([
      { field: 'referenceAssetIds', kind: 'image', required: false, multiple: true },
    ]);
    expect(graph.edges).toHaveLength(2);
  });
  it('keeps only the first edge into a single-value socket', () => {
    const { graph, notes } = legacyDocToV1Graph({
      nodes: [
        node('p1', 'prompt', { text: 'one' }),
        node('p2', 'prompt', { text: 'two' }),
        node('v1', 'videoGenerate', {}),
      ],
      edges: [edge('e1', 'p1', 'v1', HANDLE_PROMPT), edge('e2', 'p2', 'v1', HANDLE_PROMPT)],
    });
    expect(graph.edges).toEqual([{ id: 'e1', source: 'p1', target: 'v1', targetField: 'prompt' }]);
    expect(notes.some((n) => n.includes('duplicates'))).toBe(true);
  });
  it('uses the literal prompt only when no edge feeds it', () => {
    const wired = legacyDocToV1Graph({
      nodes: [node('p1', 'prompt', { text: 'wired' }), node('g1', 'imageGenerate', { text: 'own' })],
      edges: [edge('e1', 'p1', 'g1', HANDLE_PROMPT)],
    });
    const gen = wired.graph.nodes.find((n) => n.id === 'g1');
    expect(gen && 'input' in gen && gen.input.prompt).toBeUndefined();
    const literal = legacyDocToV1Graph({
      nodes: [node('g1', 'imageGenerate', { text: 'own prompt' })],
      edges: [],
    });
    const gen2 = literal.graph.nodes.find((n) => n.id === 'g1');
    expect(gen2 && 'input' in gen2 && gen2.input.prompt).toBe('own prompt');
  });
  it('maps studioMode submodes to v1 modes with persona passthrough and outputs clamp', () => {
    const { graph } = legacyDocToV1Graph({
      nodes: [
        node('s1', 'studioMode', {
          studioGenerationMode: 'photoshoot',
          avatarAssetId: PERSONA,
          frameCount: 6,
          renderModel: 'nano-banana-2',
        }),
        node('s2', 'studioMode', {
          studioGenerationMode: 'social_magic',
          avatarAssetId: PERSONA,
          frameCount: 4,
          lighting: 'mix',
        }),
        node('s3', 'studioMode', {
          studioGenerationMode: 'newreal',
          avatarAssetId: PERSONA,
          frameCount: 4,
          lighting: 'bright',
        }),
        node('s4', 'studioMode', { studioGenerationMode: 'wall_text', avatarAssetId: PERSONA, frameCount: 99 }),
        node('s5', 'studioMode', {
          studioGenerationMode: 'custom',
          avatarAssetId: PERSONA,
          frameCount: 1,
          text: 'on a rooftop',
        }),
      ],
      edges: [],
    });
    const byId = new Map(graph.nodes.map((n) => [n.id, n]));
    expect(byId.get('s1')).toMatchObject({ mode: 'posts', subjectPersonaId: PERSONA, outputs: 6 });
    expect(byId.get('s2')).toMatchObject({ mode: 'ultrareal_selfies', input: { lighting: 'mix' } });
    expect(byId.get('s3')).toMatchObject({ mode: 'ultrareal_selfies', input: { lighting: 'bright' } });
    expect(byId.get('s4')).toMatchObject({ mode: 'selfies' });
    expect(byId.get('s5')).toMatchObject({ mode: 'custom_scene', input: { prompt: 'on a rooftop' } });
  });
  it('routes a custom studioMode prompt edge to the prompt socket', () => {
    const { graph } = legacyDocToV1Graph({
      nodes: [
        node('p1', 'prompt', { text: 'rooftop' }),
        node('s1', 'studioMode', { studioGenerationMode: 'custom', avatarAssetId: PERSONA }),
      ],
      edges: [edge('e1', 'p1', 's1', HANDLE_PROMPT)],
    });
    const gen = graph.nodes.find((n) => n.id === 's1');
    expect(gen).toMatchObject({ kind: 'generation', mode: 'custom_scene' });
    expect(gen && 'sockets' in gen && gen.sockets).toEqual([
      { field: 'prompt', kind: 'text', required: false, multiple: false },
    ]);
  });
  it('drops prompt edges into non-custom studio modes', () => {
    const { graph, notes } = legacyDocToV1Graph({
      nodes: [
        node('p1', 'prompt', { text: 'unused' }),
        node('s1', 'studioMode', { studioGenerationMode: 'photoshoot', avatarAssetId: PERSONA }),
      ],
      edges: [edge('e1', 'p1', 's1', HANDLE_PROMPT)],
    });
    expect(graph.edges).toHaveLength(0);
    expect(notes.some((n) => n.includes('no input'))).toBe(true);
  });
  it('drops note nodes, empty prompts and unpicked image inputs with their edges', () => {
    const { graph, notes } = legacyDocToV1Graph({
      nodes: [
        node('n1', 'note', { text: 'remember to fix' }),
        node('p1', 'prompt', { text: '  ' }),
        node('i1', 'imageInput', {}),
        node('g1', 'imageGenerate', {}),
      ],
      edges: [edge('e1', 'p1', 'g1', HANDLE_PROMPT), edge('e2', 'i1', 'g1', HANDLE_IMAGE)],
    });
    expect(graph.nodes).toHaveLength(1);
    expect(graph.edges).toHaveLength(0);
    expect(notes.length).toBeGreaterThanOrEqual(3);
  });
  it('maps video quality from mode or resolution and clamps duration', () => {
    const { graph } = legacyDocToV1Graph({
      nodes: [
        node('v1', 'videoGenerate', {
          model: 'kling-3-0-video',
          mode: 'pro',
          durationSeconds: 10,
          aspectRatio: '9:16',
        }),
        node('v2', 'videoGenerate', { resolution: '1080p', durationSeconds: 30 }),
        node('i1', 'imageInput', { assetId: ASSET }),
      ],
      edges: [edge('e1', 'i1', 'v1', HANDLE_START_FRAME)],
    });
    const v1 = graph.nodes.find((n) => n.id === 'v1');
    expect(v1).toMatchObject({
      mode: 'create_video',
      outputKind: 'video',
      input: { aspectRatio: '9:16', durationSeconds: 10, quality: 'pro' },
      sockets: [{ field: 'startFrameAssetId', kind: 'image', required: false, multiple: false }],
    });
    const v2 = graph.nodes.find((n) => n.id === 'v2');
    expect(v2).toMatchObject({ input: { quality: '1080p' } });
  });
  it('drops edges into source nodes and unknown node types', () => {
    const { graph, notes } = legacyDocToV1Graph({
      nodes: [
        node('p1', 'prompt', { text: 'x' }),
        node('i1', 'imageInput', { assetId: ASSET }),
        node('w1', 'weird', {}),
      ],
      edges: [edge('e1', 'i1', 'p1', HANDLE_PROMPT)],
    });
    expect(graph.nodes).toHaveLength(2);
    expect(graph.edges).toHaveLength(0);
    expect(notes.some((n) => n.includes('unknown type'))).toBe(true);
  });
  it('generates replacement edge ids for invalid or duplicate ids', () => {
    const { graph } = legacyDocToV1Graph({
      nodes: [
        node('p1', 'prompt', { text: 'x' }),
        node('i1', 'imageInput', { assetId: ASSET }),
        node('i2', 'imageInput', { assetId: '5d7d1521-2a5b-439f-9de6-76228ae54f42' }),
        node('g1', 'imageGenerate', {}),
      ],
      edges: [
        { id: 'dup', source: 'p1', target: 'g1', targetHandle: HANDLE_PROMPT },
        { id: 'dup', source: 'i1', target: 'g1', targetHandle: HANDLE_IMAGE },
        { id: 'bad id!', source: 'i2', target: 'g1', targetHandle: HANDLE_IMAGE },
      ],
    });
    expect(graph.edges.map((e) => e.id)).toEqual(['dup', 'e1', 'e2']);
  });
});
describe('v1GraphToLegacyDoc', () => {
  it('synthesizes a positioned canvas doc from a v1 graph', () => {
    const graph: V1Graph = {
      nodes: [
        { id: 'p1', kind: 'prompt', text: 'dusk' },
        { id: 'i1', kind: 'image_input', assetId: ASSET },
        {
          id: 'g1',
          kind: 'generation',
          mode: 'create_image',
          outputKind: 'image',
          subjectPersonaId: null,
          outputs: 1,
          input: { aspectRatio: '3:4' },
          sockets: [
            { field: 'prompt', kind: 'text', required: false, multiple: false },
            { field: 'referenceAssetIds', kind: 'image', required: false, multiple: true },
          ],
        },
        {
          id: 's1',
          kind: 'generation',
          mode: 'posts',
          outputKind: 'image',
          subjectPersonaId: PERSONA,
          outputs: 6,
          input: {},
          sockets: [{ field: 'referenceAssetIds', kind: 'image', required: false, multiple: true }],
        },
      ],
      edges: [
        { id: 'e1', source: 'p1', target: 'g1', targetField: 'prompt' },
        { id: 'e2', source: 'i1', target: 'g1', targetField: 'referenceAssetIds' },
      ],
    };
    const doc = v1GraphToLegacyDoc(graph);
    const byId = new Map(doc.nodes.map((n) => [n.id, n]));
    expect(byId.get('p1')).toMatchObject({ type: 'prompt', data: { text: 'dusk' } });
    expect(byId.get('i1')).toMatchObject({ type: 'imageInput', data: { assetId: ASSET } });
    expect(byId.get('g1')).toMatchObject({ type: 'imageGenerate', data: { aspectRatio: '3:4' } });
    expect(byId.get('s1')).toMatchObject({
      type: 'studioMode',
      data: { studioGenerationMode: 'photoshoot', frameCount: 6, avatarAssetId: PERSONA },
    });
    const e1 = doc.edges.find((e) => e.id === 'e1');
    expect(e1).toMatchObject({ targetHandle: HANDLE_PROMPT, sourceHandle: HANDLE_PROMPT });
    const e2 = doc.edges.find((e) => e.id === 'e2');
    expect(e2).toMatchObject({ targetHandle: HANDLE_IMAGE, sourceHandle: HANDLE_IMAGE });
    const px = byId.get('p1')!.position.x;
    const gx = byId.get('g1')!.position.x;
    expect(gx).toBeGreaterThan(px);
  });
});
