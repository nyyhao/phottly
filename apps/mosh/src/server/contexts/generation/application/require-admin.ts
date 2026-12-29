import type { Actor } from '@/server/kernel/application/ports';
import { generationErrors } from './errors';
export type AdminActor = Extract<
  Actor,
  {
    kind: 'user';
  }
>;
export function requireAdmin(actor: Actor): AdminActor {
  if (actor.kind !== 'user' || !actor.isAdmin) throw generationErrors.adminOnly();
  return actor;
}
