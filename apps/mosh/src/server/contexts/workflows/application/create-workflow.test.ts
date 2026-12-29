import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeCreateWorkflow } from './create-workflow';
import { fakeMediaPort, inMemoryWorkflows } from './testing/fakes';
const ownerId = '11111111-1111-4111-8111-111111111111' as UserId;
const owner: Actor = { kind: 'user', userId: ownerId, isAdmin: false };
const asset = '22222222-2222-4222-8222-222222222222' as AssetId;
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
function setup(
  usableAssets: readonly {
    id: AssetId;
    mediaType: 'image' | 'video';
  }[] = [],
) {
  const workflows = inMemoryWorkflows();
  const createWorkflow = makeCreateWorkflow({
    uow: immediateUnitOfWork(),
    workflows,
    media: fakeMediaPort(usableAssets),
    clock: fixedClock('2026-09-16T12:00:00Z'),
    ids: sequentialIds(),
  });
  return { createWorkflow, workflows };
}
describe('createWorkflow', () => {
  it('validates the graph and stores the workflow for its owner', async () => {
    const { createWorkflow, workflows } = setup();
    const workflow = await createWorkflow({ actor: owner, name: 'My workflow', graph: oneNodeGraph });
    expect(workflow.ownerId).toBe(ownerId);
    expect(workflow.name).toBe('My workflow');
    expect(await workflows.get(ownerId, workflow.id)).toEqual(workflow);
  });
  it('rejects a request not made on behalf of a signed-in user', async () => {
    const { createWorkflow } = setup();
    await expect(
      createWorkflow({ actor: { kind: 'system', name: 'cron' }, name: 'x', graph: oneNodeGraph }),
    ).rejects.toMatchObject({
      code: 'workflows.actor_not_user',
    });
  });
  it('rejects an invalid graph', async () => {
    const { createWorkflow } = setup();
    await expect(
      createWorkflow({ actor: owner, name: 'x', graph: { nodes: 'nope', edges: [] } }),
    ).rejects.toMatchObject({
      code: 'workflows.invalid_graph',
    });
  });
  it('accepts an empty graph — a brand new, not-yet-built workflow', async () => {
    const { createWorkflow } = setup();
    const workflow = await createWorkflow({ actor: owner, name: 'x', graph: { nodes: [], edges: [] } });
    expect(workflow.graph.nodes).toEqual([]);
  });
  it('checks every image_input node references a usable asset the owner holds', async () => {
    const { createWorkflow } = setup([]);
    const graph = { nodes: [{ id: 'img', kind: 'image_input', assetId: asset }], edges: [] };
    await expect(createWorkflow({ actor: owner, name: 'x', graph })).rejects.toMatchObject({
      code: 'workflows.image_asset_not_usable',
    });
  });
  it('accepts an image_input node once the asset is usable', async () => {
    const { createWorkflow } = setup([{ id: asset, mediaType: 'image' }]);
    const graph = {
      nodes: [
        { id: 'img', kind: 'image_input', assetId: asset },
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
      edges: [{ id: 'e1', source: 'img', target: 'g', targetField: 'referenceAssetIds' }],
    };
    const workflow = await createWorkflow({ actor: owner, name: 'x', graph });
    expect(workflow.graph.nodes).toHaveLength(2);
  });
});
