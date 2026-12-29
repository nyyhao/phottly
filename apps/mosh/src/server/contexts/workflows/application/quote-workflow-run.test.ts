import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { UserId, WorkflowId } from '@/server/kernel/domain/brand';
import { createWorkflow } from '../domain/workflow';
import { makeQuoteWorkflowRun } from './quote-workflow-run';
import { fakeGenerationPort, inMemoryWorkflows } from './testing/fakes';
const ownerId = '11111111-1111-4111-8111-111111111111' as UserId;
const owner: Actor = { kind: 'user', userId: ownerId, isAdmin: false };
const chainGraph = {
  nodes: [
    {
      id: 'gen1',
      kind: 'generation',
      mode: 'create_image',
      outputKind: 'image',
      outputs: 1,
      input: { prompt: 'a' },
      sockets: [],
    },
    {
      id: 'gen2',
      kind: 'generation',
      mode: 'create_image',
      outputKind: 'image',
      outputs: 2,
      input: {},
      sockets: [{ field: 'referenceAssetIds', kind: 'image', required: true, multiple: true }],
    },
  ],
  edges: [{ id: 'e1', source: 'gen1', target: 'gen2', targetField: 'referenceAssetIds' }],
};
async function setup() {
  const workflows = inMemoryWorkflows();
  const seeded = createWorkflow({
    id: '22222222-2222-4222-8222-222222222222' as WorkflowId,
    ownerId,
    name: 'Chain',
    graph: chainGraph,
    now: new Date('2026-09-16T12:00:00Z'),
  });
  await workflows.insert({} as Transaction, seeded);
  const generation = fakeGenerationPort({ quoteCredits: (request) => (request.outputs ?? 1) * 5 });
  return { quoteWorkflowRun: makeQuoteWorkflowRun({ workflows, generation }), id: seeded.id, generation };
}
describe('quoteWorkflowRun', () => {
  it('sums every generation node’s own quote', async () => {
    const { quoteWorkflowRun, id } = await setup();
    const quote = await quoteWorkflowRun(owner, id);
    expect(quote.perNode).toEqual({ gen1: 5, gen2: 10 });
    expect(quote.totalCredits).toBe(15);
  });
  it('quotes a node whose reference socket has not resolved yet, without its content', async () => {
    const { quoteWorkflowRun, id, generation } = await setup();
    let seenInput: unknown;
    const original = generation.quote.bind(generation);
    generation.quote = async (actor, request) => {
      if (request.mode === 'create_image' && request.outputs === 2) seenInput = request.input;
      return original(actor, request);
    };
    await quoteWorkflowRun(owner, id);
    expect(seenInput).toEqual({});
  });
});
