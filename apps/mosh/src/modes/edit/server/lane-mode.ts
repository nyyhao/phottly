import { AppError } from '@/server/kernel/domain/errors';
import type { RunReferences } from '@/server/contexts/generation/application/ports';
import type { EditInput } from '../definition';
import { defineLaneMode, type LaneMode } from '@/server/contexts/generation/infrastructure/modes/lane/lane-mode';
import { assetUrl } from '@/server/contexts/generation/infrastructure/modes/lane/reference-order';
function sourceFrameUrl(references: RunReferences): string {
  const url = assetUrl(references, 'sourceAssetId');
  if (!url) {
    throw new AppError(
      'internal',
      'generation.edit_source_missing',
      'Edit mode ran without its source frame reference.',
    );
  }
  return url;
}
export const editLaneMode: LaneMode<EditInput> = defineLaneMode({
  key: 'edit',
  staticScenes(context) {
    return Array.from({ length: context.outputs }, (_, index) => ({
      title: `Edit ${index + 1}`,
      prompt: context.input.prompt,
    }));
  },
  renderPrompt(context) {
    return context.scene.prompt;
  },
  renderReferences(context) {
    return [sourceFrameUrl(context.references)];
  },
});
