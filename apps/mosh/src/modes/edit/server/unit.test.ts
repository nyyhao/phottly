import { describe, expect, it } from 'vitest';
import type { PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { EditInput } from '../definition';
import type { GenerationRunState } from '@/server/contexts/generation/domain/run/generation-run';
import { pendingSlot } from '@/server/contexts/generation/domain/run/run-slot';
import { editLaneMode } from './lane-mode';
function baseRun(): GenerationRunState {
  return {
    id: 'run-1' as RunId,
    ownerId: 'owner-1' as UserId,
    mode: 'edit',
    modeVersion: 1,
    surface: 'studio',
    subjectPersonaId: 'persona-1' as PersonaId,
    origin: 'web',
    clientRequestId: null,
    input: { prompt: 'Remove the sunglasses.', sourceAssetId: '00000000-0000-4000-8000-000000000000' },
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
describe('edit renderReferences', () => {
  it('never attaches the persona identity, even when one is signed', () => {
    const run = baseRun();
    const context = {
      run,
      input: run.input as EditInput,
      references: {
        subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: [] },
        assets: { sourceAssetId: ['https://ref.example/edit-source'] },
        personas: {},
        anchorUrl: null,
      },
      outputs: 1,
      seed: run.id,
      slotIndex: 0,
      scene: { title: 'Edit 1', prompt: 'Remove the sunglasses.' },
    };
    expect(editLaneMode.renderReferences(context)).toEqual(['https://ref.example/edit-source']);
  });
  it('throws when the run reaches render without its source frame reference', () => {
    const run = baseRun();
    const context = {
      run,
      input: run.input as EditInput,
      references: { subject: null, assets: {}, personas: {}, anchorUrl: null },
      outputs: 1,
      seed: run.id,
      slotIndex: 0,
      scene: { title: 'Edit 1', prompt: 'Remove the sunglasses.' },
    };
    expect(() => editLaneMode.renderReferences(context)).toThrow(/source frame/);
  });
});
