import type { Actor, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Role } from '../domain/vocabulary';
import { identityErrors } from './errors';
import type { RoleRepository } from './ports';
export type SetRoleCommand = {
  readonly actor: Actor;
  readonly targetUserId: UserId;
  readonly role: Role;
};
export type SetRoleDeps = {
  readonly uow: UnitOfWork;
  readonly roles: RoleRepository;
};
export const makeSetRole =
  (deps: SetRoleDeps) =>
  async (command: SetRoleCommand): Promise<void> => {
    if (command.actor.kind !== 'user' || !command.actor.isAdmin) throw identityErrors.adminOnly();
    if (command.actor.userId === command.targetUserId) throw identityErrors.cannotChangeOwnRole();
    const grantedBy = command.actor.userId;
    await deps.uow.run((tx) => deps.roles.setRole(tx, command.targetUserId, command.role, grantedBy));
  };
