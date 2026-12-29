import { AppError } from '@/server/kernel/domain/errors';
import type { AssetPurpose } from '../domain/vocabulary';
export const mediaErrors = {
  actorNotUser: () =>
    new AppError('forbidden', 'media.actor_not_user', 'This action is performed on behalf of a signed-in user.'),
  adminRequired: () =>
    new AppError('forbidden', 'media.admin_required', 'This action is only available to admins.'),
  assetNotFound: () => new AppError('not_found', 'media.asset_not_found', 'This file could not be found.'),
  purposeNotUploadable: (purpose: AssetPurpose) =>
    new AppError(
      'invalid',
      'media.purpose_not_uploadable',
      'This kind of file is written by generation, not uploaded.',
      {
        details: { purpose },
      },
    ),
};
