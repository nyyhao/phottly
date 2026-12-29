import { describe, expect, it } from 'vitest';
import type { LedgerEntryId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { RunReferences } from '@/server/contexts/generation/application/ports';
import type { UltrarealSelfiesInput } from '../definition';
import { GenerationRun, type GenerationRunState } from '@/server/contexts/generation/domain/run/generation-run';
import type { LaneRenderContext } from '@/server/contexts/generation/infrastructure/modes/lane/lane-mode';
import { ultrarealSelfiesLaneMode } from './lane-mode';
const baseReferences: RunReferences = {
  subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: [] },
  assets: {},
  personas: {},
  anchorUrl: null,
};
function buildRun(id: string, input: UltrarealSelfiesInput): GenerationRunState {
  const run = GenerationRun.create(
    {
      id: id as RunId,
      ownerId: '11111111-1111-4111-8111-111111111111' as UserId,
      mode: 'ultrareal_selfies',
      modeVersion: 1,
      surface: 'studio',
      subjectPersonaId: '22222222-2222-4222-8222-222222222222' as PersonaId,
      origin: 'web',
      clientRequestId: null,
      input,
      renderModel: 'nano-banana-2-lite',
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
  input: UltrarealSelfiesInput,
): LaneRenderContext<UltrarealSelfiesInput> {
  return {
    run: buildRun('01900000-0000-7000-8000-000000000003', input),
    input,
    references,
    outputs: 1,
    seed: 'seed',
    slotIndex: 0,
    scene: { title: 'NewReal 1', prompt: '{"pose":{}}' },
  };
}
describe('ultrarealSelfiesLaneMode.renderPrompt', () => {
  it('passes the JSON caption through verbatim, with and without angles', () => {
    const withAngles: RunReferences = {
      ...baseReferences,
      subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: ['https://ref.example/front'] },
    };
    const off = ultrarealSelfiesLaneMode.renderPrompt(renderContext(baseReferences, { lighting: 'bright' }));
    const on = ultrarealSelfiesLaneMode.renderPrompt(
      renderContext(withAngles, { lighting: 'bright', identityAngles: 'verbatim' }),
    );
    expect(on).toBe(off);
    expect(on).toBe('{"pose":{}}');
  });
});
describe('ultrarealSelfiesLaneMode.renderReferences', () => {
  it('gets no angles when none were signed (the non-verbatim lane never signs them, per `run-references.ts`)', () => {
    expect(
      ultrarealSelfiesLaneMode.renderReferences(renderContext(baseReferences, { lighting: 'bright' })),
    ).toEqual(['https://ref.example/avatar']);
  });
  it('gets angles after the avatar when they were signed (the verbatim lane)', () => {
    const references: RunReferences = {
      ...baseReferences,
      subject: {
        anchorUrl: 'https://ref.example/avatar',
        angleUrls: ['https://ref.example/front', 'https://ref.example/left'],
      },
    };
    expect(
      ultrarealSelfiesLaneMode.renderReferences(
        renderContext(references, { lighting: 'bright', identityAngles: 'verbatim' }),
      ),
    ).toEqual(['https://ref.example/avatar', 'https://ref.example/front', 'https://ref.example/left']);
  });
});
it('requests the selected lighting', () => {
  const plan = ultrarealSelfiesLaneMode.planningRequest!(renderContext(baseReferences, { lighting: 'dark' }));
  expect(plan.prompt).toContain('low ambient light');
});
