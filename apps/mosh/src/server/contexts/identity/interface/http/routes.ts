import { z } from 'zod';
import { setRoleRequest, type SetRoleResponse } from '@/contracts/identity';
import type { UserId } from '@/server/kernel/domain/brand';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import type { SetRoleCommand } from '../../application/set-role';
type DefineRoute = ReturnType<typeof createRouteFactory>;
export type IdentityRouteUseCases = {
  readonly setRole: (command: SetRoleCommand) => Promise<void>;
};
const targetParams = z.object({ id: z.uuid().transform((id) => id as UserId) });
export function createIdentityRoutes(defineRoute: DefineRoute, getUseCases: () => IdentityRouteUseCases) {
  return {
    setRole: defineRoute({
      access: 'admin',
      params: targetParams,
      body: setRoleRequest,
      handle: async ({ actor, params, body }): Promise<SetRoleResponse> => {
        await getUseCases().setRole({ actor, targetUserId: params.id, role: body.role });
        return { userId: params.id, role: body.role };
      },
    }),
  };
}
