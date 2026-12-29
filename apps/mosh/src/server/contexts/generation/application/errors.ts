import { AppError } from '@/server/kernel/domain/errors';
export const generationErrors = {
  unknownMode: (mode: string) =>
    new AppError('invalid', 'generation.unknown_mode', 'This mode does not exist.', { details: { mode } }),
  modeRetired: (mode: string) =>
    new AppError('invalid', 'generation.mode_retired', 'This mode is no longer available.', { details: { mode } }),
  modeUnavailable: (mode: string) =>
    new AppError(
      'invalid',
      'generation.mode_unavailable',
      'No provider is available for this mode. Try another mode or ask the administrator to configure a provider.',
      { details: { mode } },
    ),
  modeDisabled: (mode: string) =>
    new AppError('forbidden', 'generation.mode_disabled', 'This mode is switched off for now.', {
      details: { mode },
    }),
  modeAdminOnly: (mode: string) =>
    new AppError('forbidden', 'generation.mode_admin_only', 'This mode is not available on your account.', {
      details: { mode },
    }),
  adminOnlyField: (field: string) =>
    new AppError(
      'forbidden',
      'generation.admin_only_field',
      `The field "${field}" is not available on your account.`,
      {
        details: { field },
      },
    ),
  invalidInput: (
    issues: readonly {
      path: string;
      message: string;
    }[],
  ) =>
    new AppError('invalid', 'generation.invalid_input', 'Some settings for this run are not valid.', {
      details: { issues },
    }),
  surfaceNotAllowed: (mode: string, surface: string) =>
    new AppError('invalid', 'generation.surface_not_allowed', 'This mode cannot run here.', {
      details: { mode, surface },
    }),
  subjectRequired: () => new AppError('invalid', 'generation.subject_required', 'Pick a persona for this run.'),
  subjectNotAllowed: () =>
    new AppError('invalid', 'generation.subject_not_allowed', 'This mode does not take a persona.'),
  outputsOutOfRange: (outputs: number, min: number, max: number) =>
    new AppError('invalid', 'generation.outputs_out_of_range', `Choose between ${min} and ${max} outputs.`, {
      details: { outputs, min, max },
    }),
  modelNotAllowed: (model: string) =>
    new AppError('invalid', 'generation.model_not_allowed', 'This model is not available for this mode.', {
      details: { model },
    }),
  modelDoesNotFit: (model: string, reason: 'aspect_ratio' | 'reference_images') =>
    new AppError('invalid', 'generation.model_does_not_fit', 'The chosen model does not support these settings.', {
      details: { model, reason },
    }),
  entitlementMissing: (entitlement: string) =>
    new AppError('payment_required', 'generation.entitlement_missing', 'Your plan does not include this mode.', {
      details: { entitlement },
    }),
  teaserNotEligible: () =>
    new AppError('invalid', 'generation.teaser_not_eligible', 'The free run is not available for this mode.'),
  referenceNotFound: (field: string) =>
    new AppError(
      'invalid',
      'generation.reference_not_found',
      'A photo or persona for this run could not be found.',
      {
        details: { field },
      },
    ),
  referenceNotUsable: (field: string) =>
    new AppError(
      'invalid',
      'generation.reference_not_usable',
      'A photo chosen for this run cannot be used here.',
      {
        details: { field },
      },
    ),
  referenceIsSubject: (field: string) =>
    new AppError(
      'invalid',
      'generation.reference_is_subject',
      'Pick a different persona than the one this run is about.',
      {
        details: { field },
      },
    ),
  workflowLineageMismatch: () =>
    new AppError(
      'invalid',
      'generation.workflow_lineage_mismatch',
      'Runs on the workflow surface are started by a workflow, and only there.',
    ),
  actorNotUser: () =>
    new AppError('forbidden', 'generation.actor_not_user', 'Runs are started on behalf of a signed-in user.'),
  runNotFound: () => new AppError('not_found', 'generation.run_not_found', 'This run could not be found.'),
  runNotFinished: () =>
    new AppError(
      'conflict',
      'generation.run_not_finished',
      'Cancel this run before removing it from your history.',
    ),
  inspirationLinkUnusable: () =>
    new AppError(
      'invalid',
      'generation.inspiration_link_unusable',
      "That link doesn't contain a photo we can use.",
    ),
  regenerationNotAllowed: (mode: string, reason: string) =>
    new AppError('invalid', 'generation.regeneration_not_allowed', reason, { details: { mode } }),
  slotNotRegenerable: (index: number) =>
    new AppError(
      'invalid',
      'generation.slot_not_regenerable',
      'Only a delivered slot of a current run can be regenerated.',
      {
        details: { index },
      },
    ),
  adminOnly: () => new AppError('forbidden', 'generation.admin_only', 'This is only available to admins.'),
  providerRoutingInvalid: (reason: string) =>
    new AppError('invalid', 'generation.provider_routing_invalid', `The provider order is not valid: ${reason}`),
  deckNotPlanned: () =>
    new AppError(
      'conflict',
      'generation.deck_not_planned',
      'This deck was never planned, so there is nothing to burn.',
    ),
  deckNothingDelivered: () =>
    new AppError(
      'conflict',
      'generation.deck_nothing_delivered',
      'No slide of this deck was delivered, so there is nothing to burn.',
    ),
};
