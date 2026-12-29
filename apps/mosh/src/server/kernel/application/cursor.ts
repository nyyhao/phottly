import { z } from 'zod';
import { AppError } from '../domain/errors';
export type Cursor = {
  createdAt: string;
  id: string;
};
const cursorSchema = z.object({
  createdAt: z.string().regex(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}(:\d{2})?)$/),
  id: z.uuid(),
});
export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}
export function decodeCursor(value: string): Cursor {
  try {
    return cursorSchema.parse(JSON.parse(Buffer.from(value, 'base64url').toString('utf8')));
  } catch (cause) {
    throw new AppError('invalid', 'kernel.invalid_cursor', 'This page link is no longer valid.', { cause });
  }
}
export type Page<Item> = {
  items: Item[];
  nextCursor: string | null;
};
