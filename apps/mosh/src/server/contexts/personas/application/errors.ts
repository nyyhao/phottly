import { AppError } from '@/server/kernel/domain/errors';
import { MAX_EXTRA_REFERENCE_IMAGES, type PersonaAngleSlot } from '../domain/vocabulary';
export const personasErrors = {
  actorNotUser: () =>
    new AppError(
      'forbidden',
      'personas.actor_not_user',
      'This action is performed on behalf of a signed-in user.',
    ),
  personaNotFound: () =>
    new AppError('not_found', 'personas.persona_not_found', 'This persona could not be found.'),
  imageNotFound: () => new AppError('not_found', 'personas.image_not_found', 'This photo could not be found.'),
  assetNotUsable: () =>
    new AppError('invalid', 'personas.asset_not_usable', 'That photo is not available to use.'),
  thumbnailNotOwnImage: () =>
    new AppError(
      'invalid',
      'personas.thumbnail_not_own_image',
      "The thumbnail must be one of this persona's own photos.",
    ),
  angleSlotFilled: (slot: PersonaAngleSlot) =>
    new AppError('conflict', 'personas.angle_slot_filled', 'That angle slot is already filled.', {
      details: { slot },
    }),
  referenceCapReached: () =>
    new AppError(
      'conflict',
      'personas.reference_cap_reached',
      `A persona can hold at most ${MAX_EXTRA_REFERENCE_IMAGES} extra reference photos.`,
      { details: { limit: MAX_EXTRA_REFERENCE_IMAGES } },
    ),
};
