import { z } from 'zod';
export const imagePromptDocumentSchema = z.object({
  meta_data: z.object({
    style: z.string().min(1),
    aspect_ratio: z.string().min(1),
  }),
  prompt_components: z.object({
    subject: z.string().min(1),
    environment: z.string().min(1),
    lighting: z.string().min(1),
    camera_gear: z.string().min(1),
    processing: z.string().min(1),
    imperfections: z.string().min(1),
  }),
  full_prompt_string: z.string().min(1),
  negative_prompt: z.string().min(1),
});
export type ImagePromptDocument = z.output<typeof imagePromptDocumentSchema>;
