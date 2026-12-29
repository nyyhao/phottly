import { describe, expect, it } from 'vitest';
import { MODEL_SLIDER_OPTIONS } from '@/components/studio/PowerSlider';
import { getPersonaPhotoshootPlatformCreditCost } from '@/lib/pricing/platform-economics';
import { STARTABLE_MODE_DEFINITIONS } from '@/modes/_registry/definitions';
import { modeCreditCost } from './credit-cost';
import { MULTI_REFERENCE_MODELS } from './ModeControls';
const SCREENS = [
  { mode: 'ultrareal_selfies', legacy: 'newreal', models: MODEL_SLIDER_OPTIONS },
  { mode: 'inspiration', legacy: 'inspiration', models: MULTI_REFERENCE_MODELS },
  { mode: 'ugc_reaction', legacy: 'ugc_reaction', models: MODEL_SLIDER_OPTIONS },
] as const;
describe('modeCreditCost', () => {
  it.each(SCREENS)(
    '$mode: every model the screen offers costs what the legacy table said',
    ({ mode, legacy, models }) => {
      const definition = STARTABLE_MODE_DEFINITIONS[mode];
      for (const { value: model } of models) {
        for (const outputs of [1, 2, 3, 4, 6, 8, 12]) {
          expect(modeCreditCost(definition, { outputs, model }), `${model} x${outputs}`).toBe(
            getPersonaPhotoshootPlatformCreditCost({
              resolution: '1K',
              frameCount: outputs,
              generationMode: legacy,
              model,
            }),
          );
        }
      }
    },
  );
});
