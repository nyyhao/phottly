import { describe, expect, it } from 'vitest';
import type { PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { RunReferences } from '@/server/contexts/generation/application/ports';
import type { PostsInput } from '../definition';
import type { GenerationRunState } from '@/server/contexts/generation/domain/run/generation-run';
import { pendingSlot } from '@/server/contexts/generation/domain/run/run-slot';
import { postsLaneMode } from './lane-mode';
function fakeRun(): GenerationRunState {
  return {
    id: 'run-1' as RunId,
    ownerId: 'owner-1' as UserId,
    mode: 'posts',
    modeVersion: 1,
    surface: 'studio',
    subjectPersonaId: 'persona-1' as PersonaId,
    origin: 'web',
    clientRequestId: null,
    input: {},
    renderModel: 'nano-banana-2',
    status: 'running',
    stage: 'rendering',
    slots: [pendingSlot(0)],
    pricing: {
      chargedCredits: 0,
      planningFeeCredits: 0,
      perOutputCredits: 0,
      chargeEntryId: null,
      refundEntryId: null,
      refundedCredits: 0,
      allowance: null,
      teaser: false,
    },
    lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    failure: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    startedAt: null,
    finishedAt: null,
    cancelledAt: null,
    deletedAt: null,
  };
}
function renderContext(input: Partial<PostsInput>, references: RunReferences) {
  return {
    run: fakeRun(),
    input: {
      baseImageAssetId: undefined,
      productAssetId: undefined,
      partnerPersonaId: undefined,
      teaser: undefined,
      ...input,
    } as PostsInput,
    references,
    outputs: 1,
    seed: 'seed-1',
    slotIndex: 0,
    scene: { title: 'Scene', prompt: 'A scene.' },
  };
}
const noAngles: RunReferences = {
  subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: [] },
  assets: {},
  personas: {},
  anchorUrl: null,
};
describe('posts reference ordering', () => {
  it('appends the product reference alone when there is no partner', () => {
    const references: RunReferences = { ...noAngles, assets: { productAssetId: ['https://ref.example/product'] } };
    const context = renderContext({}, references);
    expect(postsLaneMode.renderReferences(context)).toEqual([
      'https://ref.example/avatar',
      'https://ref.example/product',
    ]);
    expect(postsLaneMode.renderPrompt(context)).toContain('Use the product from the product reference image');
  });
  it('appends the partner reference alone when there is no product', () => {
    const references: RunReferences = {
      ...noAngles,
      personas: { partnerPersonaId: { anchorUrl: 'https://ref.example/partner', angleUrls: [] } },
    };
    const context = renderContext({}, references);
    expect(postsLaneMode.renderReferences(context)).toEqual([
      'https://ref.example/avatar',
      'https://ref.example/partner',
    ]);
    expect(postsLaneMode.renderPrompt(context)).toContain('This frame shows two people together');
  });
  it('leaves out product directions when none is attached', () => {
    const context = renderContext({}, noAngles);
    expect(postsLaneMode.renderPrompt(context)).not.toContain('Use the product');
  });
});
describe('posts scene shortfall', () => {
  it('returns fewer scenes than requested rather than throwing (the run applies its shortfall policy)', () => {
    const scenes = postsLaneMode.normalizeScenes?.(
      [{ title: 'Only one', prompt: 'One scene.' }],
      renderContext({}, noAngles),
    );
    expect(scenes).toEqual([{ title: 'Only one', prompt: 'One scene.' }]);
  });
});
function planningContext(input: Partial<PostsInput>, outputs: number) {
  return {
    run: fakeRun(),
    input: {
      baseImageAssetId: undefined,
      productAssetId: undefined,
      partnerPersonaId: undefined,
      teaser: undefined,
      ...input,
    } as PostsInput,
    references: noAngles,
    outputs,
    seed: 'seed-1',
  };
}
it('includes the user brief in the plan for both paid and trial frames', () => {
  for (const teaser of [true, undefined] as const) {
    const request = postsLaneMode.planningRequest!(planningContext({ prompt: 'Market square', teaser }, 3));
    expect(request.prompt).toContain('Market square');
    expect(request.prompt).toContain('Generate exactly 3 scenes');
    expect(request.imageUrls).toEqual(['https://ref.example/avatar']);
  }
});
