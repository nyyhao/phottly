import { v7 as uuidv7 } from 'uuid';
export function newIdempotencyKey(): string {
  return uuidv7();
}
