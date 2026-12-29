import type { UserId } from '@/server/kernel/domain/brand';
import type { Role } from '../domain/vocabulary';
import type { RoleRepository } from './ports';
export type GetRoleDeps = {
  readonly roles: RoleRepository;
};
export const makeGetRole =
  (deps: GetRoleDeps) =>
  (userId: UserId): Promise<Role> =>
    deps.roles.getRole(userId);
