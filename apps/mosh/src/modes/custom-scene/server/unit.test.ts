import { describe, expect, it } from 'vitest';
import type { PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { CustomSceneInput } from '../definition';
import type { GenerationRunState } from '@/server/contexts/generation/domain/run/generation-run';
import { pendingSlot } from '@/server/contexts/generation/domain/run/run-slot';
import { customSceneLaneMode } from './lane-mode';
function fakeRun(): GenerationRunState {
  return {
    id: 'run-1' as RunId,
    ownerId: 'owner-1' as UserId,
    mode: 'custom_scene',
    modeVersion: 1,
    surface: 'studio',
    subjectPersonaId: 'persona-1' as PersonaId,
    origin: 'web',
    clientRequestId: null,
    input: { prompt: 'A scene.' },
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
describe('custom scene renderPrompt without identity angles', () => {
  it('omits the identity angle clause when the persona has no angle photos', () => {
    const run = fakeRun();
    const context = {
      run,
      input: run.input as CustomSceneInput,
      references: {
        subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: [] },
        assets: {},
        personas: {},
        anchorUrl: null,
      },
      outputs: 1,
      seed: run.id,
      slotIndex: 0,
      scene: { title: 'Custom 1', prompt: 'A scene.' },
    };
    const prompt = customSceneLaneMode.renderPrompt(context);
    expect(prompt).not.toContain('further views of the same face');
    expect(customSceneLaneMode.renderReferences(context)).toEqual(['https://ref.example/avatar']);
  });
});
