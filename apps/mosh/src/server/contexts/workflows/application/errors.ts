import { AppError } from '@/server/kernel/domain/errors';
export const workflowsErrors = {
  actorNotUser: () =>
    new AppError(
      'forbidden',
      'workflows.actor_not_user',
      'This action is performed on behalf of a signed-in user.',
    ),
  workflowNotFound: () =>
    new AppError('not_found', 'workflows.workflow_not_found', 'This workflow could not be found.'),
  workflowRunNotFound: () =>
    new AppError('not_found', 'workflows.run_not_found', 'This workflow run could not be found.'),
  imageAssetNotUsable: (assetId: string) =>
    new AppError(
      'invalid',
      'workflows.image_asset_not_usable',
      'A photo used in this workflow could not be found.',
      {
        details: { assetId },
      },
    ),
};
