import {
  registerPushTokenRequest,
  setPushPreferenceRequest,
  unregisterPushTokensQuery,
} from '@/contracts/notifications';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import type { RegisterPushTokenCommand } from '../../application/register-push-token';
import type { SetPushPreferenceCommand } from '../../application/set-push-preference';
import type { UnregisterPushTokensCommand } from '../../application/unregister-push-tokens';
type DefineRoute = ReturnType<typeof createRouteFactory>;
export type NotificationsRouteUseCases = {
  readonly registerPushToken: (command: RegisterPushTokenCommand) => Promise<void>;
  readonly unregisterPushTokens: (command: UnregisterPushTokensCommand) => Promise<void>;
  readonly setPushPreference: (command: SetPushPreferenceCommand) => Promise<void>;
};
export function createNotificationsRoutes(
  defineRoute: DefineRoute,
  getUseCases: () => NotificationsRouteUseCases,
) {
  return {
    registerPushToken: defineRoute({
      access: 'user',
      body: registerPushTokenRequest,
      handle: async ({ actor, body }) => {
        await getUseCases().registerPushToken({
          actor,
          token: body.token,
          platform: body.platform,
          deviceName: body.deviceName,
        });
      },
    }),
    unregisterPushTokens: defineRoute({
      access: 'user',
      query: unregisterPushTokensQuery,
      handle: async ({ actor, query }) => {
        await getUseCases().unregisterPushTokens({ actor, tokens: query.tokens });
      },
    }),
    setPushPreference: defineRoute({
      access: 'user',
      body: setPushPreferenceRequest,
      handle: async ({ actor, body }) => {
        await getUseCases().setPushPreference({ actor, runFinished: body.runFinished });
      },
    }),
  };
}
