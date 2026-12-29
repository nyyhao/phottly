import type { Page } from '@/server/kernel/application/cursor';
import type { Actor } from '@/server/kernel/application/ports';
import type { PersonaId } from '@/server/kernel/domain/brand';
import type { Persona } from '../domain/persona';
import { personasErrors } from './errors';
import type { PersonaListFilter, PersonaRepository, StudioActivityPort } from './ports';
export type PersonaWithActivity = {
  readonly persona: Persona;
  readonly lastActivityAt: Date | null;
};
export type ListPersonasDeps = {
  readonly personas: PersonaRepository;
  readonly studioActivity: StudioActivityPort;
};
export const makeListPersonas =
  (deps: ListPersonasDeps) =>
  async (actor: Actor, filter: PersonaListFilter): Promise<Page<PersonaWithActivity>> => {
    if (actor.kind !== 'user') throw personasErrors.actorNotUser();
    const page = await deps.personas.list(actor.userId, filter);
    const ids = page.items.map((persona) => persona.id) as PersonaId[];
    const activity = await deps.studioActivity.latestActivity(actor.userId, ids);
    return {
      items: page.items.map((persona) => ({ persona, lastActivityAt: activity.get(persona.id) ?? null })),
      nextCursor: page.nextCursor,
    };
  };
