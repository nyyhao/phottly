import { describe, expect, it } from 'vitest';
import type { LedgerEntryId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { RunReferences } from '@/server/contexts/generation/application/ports';
import { definition as ugcReaction, type UgcReactionInput } from '../definition';
import { GenerationRun } from '@/server/contexts/generation/domain/run/generation-run';
import type {
  TextGenerationRequest,
  TextModel,
} from '@/server/contexts/generation/infrastructure/providers/contracts';
import { createLanePlanner } from '@/server/contexts/generation/infrastructure/modes/lane/lane-planner';
import { collectUgcRecentTakes, createUgcReactionLaneMode } from './lane-mode';
import type { RecentPlan } from '@/server/contexts/generation/infrastructure/modes/mode-adapter-deps';
import { withSingleGemini } from '@/server/contexts/generation/infrastructure/providers/text/testing';
const references: RunReferences = {
  subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: [] },
  assets: {},
  personas: {},
  anchorUrl: null,
};
function fakeTextModel(answer: string): TextModel & {
  requests: TextGenerationRequest[];
} {
  const requests: TextGenerationRequest[] = [];
  return {
    name: 'fake-gemini',
    requests,
    generate: async (request) => {
      requests.push(request);
      return answer;
    },
  };
}
function runState(input: UgcReactionInput, outputs: number) {
  const run = GenerationRun.create(
    {
      id: '0190a000-0000-7000-8000-0000000000b2' as RunId,
      ownerId: '11111111-1111-4111-8111-111111111111' as UserId,
      mode: 'ugc_reaction',
      modeVersion: 1,
      surface: 'ugc',
      subjectPersonaId: '0190a000-0000-7000-8000-000000000099' as PersonaId,
      origin: 'web',
      clientRequestId: null,
      input,
      renderModel: 'nano-banana-2',
      requestedOutputs: outputs,
      pricing: {
        chargedCredits: 75 * outputs,
        planningFeeCredits: 0,
        perOutputCredits: 75,
        chargeEntryId: '0190a000-0000-7000-8000-0000000000c8' as LedgerEntryId,
        allowance: null,
        teaser: false,
      },
      lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    },
    new Date('2026-09-16T12:00:00Z'),
  );
  return run.toState();
}
function reactionAnswer(emotions: readonly string[]): string {
  return JSON.stringify({
    setting_options: ['a', 'b', 'c', 'd', 'e', 'f'],
    session: {
      setting: 'a',
      background_details: '',
      light: 'l',
      outfit: 'o',
      hair_arrangement: '',
      props: '',
      camera: 'c',
    },
    reactions: emotions.map((emotion, index) => ({
      title: `Reaction ${index + 1}`,
      emotion,
      intensity: 'clear',
      framing: 'Handheld: straight-on',
      gesture: 'one hand up',
      expression: 'neutral',
      gaze: 'into the lens',
    })),
  });
}
describe('emotions beyond the output count', () => {
  it('are dropped in order, not cycled or reshuffled', async () => {
    const input: UgcReactionInput = { emotions: ['shocked', 'excited', 'confused', 'nervous'] };
    const gemini = fakeTextModel(reactionAnswer(['Shocked', 'Excited']));
    const mode = createUgcReactionLaneMode({
      recentPlans: async () => [],
      pick: () => ({ settingPick: () => 1, poolPicks: () => [] }),
    });
    const planner = createLanePlanner(ugcReaction, mode, {
      textModels: withSingleGemini({ gemini, deepseek: gemini }),
    });
    await planner.plan({ run: runState(input, 2), references });
    const prompt = gemini.requests[0]!.prompt;
    expect(prompt).toContain('1. Shocked\n2. Excited');
    expect(prompt).not.toContain('Confused');
    expect(prompt).not.toContain('Nervous');
  });
  it('keeps every pick when there is room, cycling to fill the remaining slots', async () => {
    const input: UgcReactionInput = { emotions: ['shocked', 'excited'] };
    const gemini = fakeTextModel(reactionAnswer(['Shocked', 'Excited', 'Shocked']));
    const mode = createUgcReactionLaneMode({
      recentPlans: async () => [],
      pick: () => ({ settingPick: () => 1, poolPicks: () => [] }),
    });
    const planner = createLanePlanner(ugcReaction, mode, {
      textModels: withSingleGemini({ gemini, deepseek: gemini }),
    });
    await planner.plan({ run: runState(input, 3), references });
    expect(gemini.requests[0]!.prompt).toContain('1. Shocked\n2. Excited\n3. Shocked');
  });
});
describe('collectUgcRecentTakes', () => {
  it('skips a plan whose prompt is not JSON, one with no session, and one with a non-string setting', () => {
    const plans: readonly RecentPlan[] = [
      { title: 'Not JSON', plan: { prompt: 'not json at all' } },
      { title: 'No session', plan: { prompt: JSON.stringify({ reaction: {} }) } },
      { title: 'Numeric setting', plan: { prompt: JSON.stringify({ session: { setting: 42 } }) } },
      { title: null, plan: { prompt: JSON.stringify({ session: { setting: 'a dorm room' } }) } },
      { title: 'No plan at all', plan: null },
      { title: '   ', plan: { prompt: JSON.stringify({ session: { setting: 'a kitchen' } }) } },
    ];
    const takes = collectUgcRecentTakes(plans);
    expect(takes.titles).toEqual(['Not JSON', 'No session', 'Numeric setting', 'No plan at all']);
    expect(takes.settings).toEqual(['a dorm room', 'a kitchen']);
  });
  it('dedupes an identical setting instead of repeating it up to the cap', () => {
    const plans: readonly RecentPlan[] = Array.from({ length: 8 }, () => ({
      title: 'Same session, different slot',
      plan: { prompt: JSON.stringify({ session: { setting: 'the same parked car' } }) },
    }));
    const takes = collectUgcRecentTakes(plans);
    expect(takes.settings).toEqual(['the same parked car']);
    expect(takes.titles).toHaveLength(8);
  });
  it('caps settings and titles independently of how many plans are given', () => {
    const plans: readonly RecentPlan[] = Array.from({ length: 10 }, (_, index) => ({
      title: `Take ${index}`,
      plan: { prompt: JSON.stringify({ session: { setting: `setting ${index}` } }) },
    }));
    const takes = collectUgcRecentTakes(plans);
    expect(takes.settings).toHaveLength(6);
    expect(takes.titles).toHaveLength(10);
  });
});
