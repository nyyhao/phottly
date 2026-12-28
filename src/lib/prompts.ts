import type { Settings } from './studio';

const changes = {
  Subtle: 'Keep the original framing and make small changes to lighting and texture.',
  Balanced: 'Vary the composition and lighting while preserving the subject and recognizable details.',
  Bold: 'Reimagine the composition, palette and visual medium around the same subject.',
};

export function renderPrompt(settings: Settings, index: number) {
  const { mode, prompt, count, strength } = settings;
  switch (mode) {
    case 'free':
    case 'video':
      return prompt;
    case 'selfies':
      return `Make a natural, arm’s-length front-camera self-portrait of the adult in the reference. Preserve their identity, facial proportions and natural skin texture. ${prompt}`.trim();
    case 'photoshoot': {
      const direction = [
        'An establishing view that shows the setting.',
        'A close portrait focused on the subject.',
        'A three-quarter composition from a different angle.',
        'A candid detail in the same scene.',
      ][index];
      return `Create a single photograph, frame ${index + 1} of ${count}, of the same subject as the reference. Preserve identity, clothing and setting. ${direction} No collages or captions. ${prompt}`.trim();
    }
    case 'edit':
      return `Edit the supplied image. Preserve everything outside the requested change. ${prompt}`;
    case 'remix':
      return `Create one new interpretation of the supplied image. ${changes[strength]} ${prompt}`.trim();
  }
}

// Leave space for the mode instructions in every frame, including the longest.
export function promptCapacity(settings: Settings, limit: number) {
  const marker = { ...settings, prompt: 'x' };
  const overhead = Math.max(
    ...Array.from({ length: settings.count }, (_, index) => renderPrompt(marker, index).length - 1),
  );
  return limit - overhead;
}
