import { createAccountsRoutes } from '@/server/contexts/accounts/interface/http/routes';
import { hashIdentity } from '@/server/contexts/moderation';
import { moderationConfig } from '@/server/contexts/moderation/infrastructure/config';
import type { Actor } from '@/server/kernel/application/ports';
import { AppError } from '@/server/kernel/domain/errors';
import { getApp } from '../app';
import { defineRoute } from '../http';
function accountsUseCases() {
  const app = getApp();
  return {
    ...app.accounts,
    requestAccountDeletion: async (actor: Actor) => {
      if (actor.kind !== 'user') {
        throw new AppError(
          'forbidden',
          'accounts.actor_not_user',
          'This action is performed on behalf of a signed-in user.',
        );
      }
      const email = await app.identity.getAccountEmail(actor.userId);
      if (!email) throw new AppError('internal', 'accounts.email_missing', 'This account has no email on file.');
      const emailHmac = hashIdentity(moderationConfig().MODERATION_HMAC_SECRET, 'email', email);
      return app.accounts.requestAccountDeletion(actor, { emailHmac });
    },
  };
}
export const {
  patchProfile,
  getConsents,
  postConsent,
  postAgeVerification,
  getPreferences,
  patchPreferences,
  getExport,
  postDeletion,
} = createAccountsRoutes(defineRoute, accountsUseCases);
