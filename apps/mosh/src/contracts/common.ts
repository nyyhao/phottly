import { z } from 'zod';
export const errorResponse = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});
export type ErrorResponse = z.infer<typeof errorResponse>;
export const pageQuery = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
export function pageOf<Item extends z.ZodType>(item: Item) {
  return z.object({ items: z.array(item), nextCursor: z.string().nullable() });
}
export const uuidParam = z.uuid();
export const isoDateTime = z.iso.datetime({ offset: true });
export const relativePath = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^\/(?!\/|\\)\S*$/, 'Must be a path on this site, such as "/app/billing".');
