import type { ModeRenderer } from '@/server/contexts/generation/application/ports';
import { imagePromptDocumentSchema } from '../document';
export const JSON_DOCUMENT_CONTENT_TYPE = 'application/json';
export function createImageToJsonRenderer(): ModeRenderer {
  return {
    async render({ slot }) {
      const parsed = imagePromptDocumentSchema.safeParse(slot.plan?.document);
      if (!parsed.success) return { kind: 'failed', failureCode: 'internal' };
      const bytes = new TextEncoder().encode(`${JSON.stringify(parsed.data, null, 2)}\n`);
      return { kind: 'delivered', content: { bytes, contentType: JSON_DOCUMENT_CONTENT_TYPE } };
    },
  };
}
