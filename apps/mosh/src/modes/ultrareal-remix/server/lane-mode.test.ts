import { describe, expect, it } from 'vitest';
import type { LedgerEntryId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { RunReferences } from '@/server/contexts/generation/application/ports';
import type { UltrarealRemixInput } from '../definition';
import { GenerationRun, type GenerationRunState } from '@/server/contexts/generation/domain/run/generation-run';
import type { LaneRenderContext } from '@/server/contexts/generation/infrastructure/modes/lane/lane-mode';
import { ultrarealRemixLaneMode } from './lane-mode';
function buildRun(input: UltrarealRemixInput): GenerationRunState {
  const run = GenerationRun.create(
    {
      id: '01900000-0000-7000-8000-000000000002' as RunId,
      ownerId: '11111111-1111-4111-8111-111111111111' as UserId,
      mode: 'ultrareal_remix',
      modeVersion: 1,
      surface: 'studio',
      subjectPersonaId: '22222222-2222-4222-8222-222222222222' as PersonaId,
      origin: 'web',
      clientRequestId: null,
      input,
      renderModel: 'gpt-image-2',
      requestedOutputs: 1,
      pricing: {
        chargedCredits: 0,
        planningFeeCredits: 0,
        perOutputCredits: 0,
        chargeEntryId: null as LedgerEntryId | null,
        allowance: null,
        teaser: false,
      },
      lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    },
    new Date('2026-09-16T12:00:00Z'),
  );
  return run.toState();
}
function renderContext(
  references: RunReferences,
  input: UltrarealRemixInput,
): LaneRenderContext<UltrarealRemixInput> {
  return {
    run: buildRun(input),
    input,
    references,
    outputs: 1,
    seed: 'seed',
    slotIndex: 0,
    scene: { title: 'Social Magic 1', prompt: 'a scene' },
  };
}
describe('ultrarealRemixLaneMode.renderReferences', () => {
  it('uses the source frame when one was picked', () => {
    const references: RunReferences = {
      subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: ['https://ref.example/front'] },
      assets: { sourceAssetId: ['https://ref.example/shot'] },
      personas: {},
      anchorUrl: null,
    };
    expect(ultrarealRemixLaneMode.renderReferences(renderContext(references, {}))).toEqual([
      'https://ref.example/shot',
    ]);
  });
  it('falls back to baseImageAssetId when no source frame was picked', () => {
    const references: RunReferences = {
      subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: [] },
      assets: { baseImageAssetId: ['https://ref.example/override'] },
      personas: {},
      anchorUrl: null,
    };
    expect(ultrarealRemixLaneMode.renderReferences(renderContext(references, {}))).toEqual([
      'https://ref.example/override',
    ]);
  });
  it('falls back to the persona avatar when neither is set', () => {
    const references: RunReferences = {
      subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: [] },
      assets: {},
      personas: {},
      anchorUrl: null,
    };
    expect(ultrarealRemixLaneMode.renderReferences(renderContext(references, {}))).toEqual([
      'https://ref.example/avatar',
    ]);
  });
  it('never attaches identity angles, even when the reference signing left some on the subject', () => {
    const references: RunReferences = {
      subject: {
        anchorUrl: 'https://ref.example/avatar',
        angleUrls: ['https://ref.example/front', 'https://ref.example/left'],
      },
      assets: {},
      personas: {},
      anchorUrl: null,
    };
    expect(ultrarealRemixLaneMode.renderReferences(renderContext(references, {}))).toEqual([
      'https://ref.example/avatar',
    ]);
  });
});
it('uses the same source when planning and rendering a remix', () => {
  const context = renderContext(
    { subject: null, personas: {}, assets: { sourceAssetId: ['https://ref.example/source'] }, anchorUrl: null },
    {},
  );
  expect(ultrarealRemixLaneMode.planningRequest!(context).imageUrls).toEqual(
    ultrarealRemixLaneMode.renderReferences(context),
  );
});
