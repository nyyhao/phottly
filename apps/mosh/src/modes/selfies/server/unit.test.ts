import { describe, expect, it } from 'vitest';
import type { PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { RunReferences } from '@/server/contexts/generation/application/ports';
import type { SelfiesInput } from '../definition';
import type { GenerationRunState } from '@/server/contexts/generation/domain/run/generation-run';
import { pendingSlot } from '@/server/contexts/generation/domain/run/run-slot';
import { selfiesLaneMode } from './lane-mode';
function fakeRun(): GenerationRunState {
  return {
    id: 'run-1' as RunId,
    ownerId: 'owner-1' as UserId,
    mode: 'selfies',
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
function renderContext(references: RunReferences) {
  return {
    run: fakeRun(),
    input: {
      style: 'casual',
      baseImageAssetId: undefined,
      partnerPersonaId: undefined,
    } as SelfiesInput,
    references,
    outputs: 1,
    seed: 'seed-1',
    slotIndex: 0,
    scene: { title: 'Scene', prompt: 'A scene.' },
  };
}
describe('selfies couples partner ordering', () => {
  it('appends the partner reference after identity angles', () => {
    const references: RunReferences = {
      subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: ['https://ref.example/angle-front'] },
      assets: {},
      personas: { partnerPersonaId: { anchorUrl: 'https://ref.example/partner', angleUrls: [] } },
      anchorUrl: null,
    };
    const context = renderContext(references);
    expect(selfiesLaneMode.renderReferences(context)).toEqual([
      'https://ref.example/avatar',
      'https://ref.example/angle-front',
      'https://ref.example/partner',
    ]);
    expect(selfiesLaneMode.renderPrompt(context)).toContain('This frame shows two people together');
  });
  it('has no partner clause when there is no partner', () => {
    const references: RunReferences = {
      subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: [] },
      assets: {},
      personas: {},
      anchorUrl: null,
    };
    const context = renderContext(references);
    expect(selfiesLaneMode.renderPrompt(context)).not.toContain('This frame shows two people together');
  });
});
it('plans selfies with the selected image and brief', () => {
  const ctx = renderContext({
    subject: null,
    personas: {},
    assets: { baseImageAssetId: ['https://ref.example/selected'] },
    anchorUrl: null,
  });
  const request = selfiesLaneMode.planningRequest!({
    ...ctx,
    input: { style: 'normal', prompt: 'In the garden' },
  });
  expect(request.imageUrls).toEqual(['https://ref.example/selected']);
  expect(request.prompt).toContain('In the garden');
});
