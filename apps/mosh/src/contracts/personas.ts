import { z } from 'zod';
import { isoDateTime, pageOf, pageQuery, uuidParam } from './common';
export const personaOriginSchema = z.enum(['upload', 'generated']);
export const personaImageRoleSchema = z.enum(['reference', 'angle']);
export const personaAngleSlotSchema = z.enum(['front', 'left', 'right']);
export type PersonaAngleSlot = z.infer<typeof personaAngleSlotSchema>;
const MAX_PERSONA_NAME_LENGTH = 140;
const personaName = z.string().trim().min(1).max(MAX_PERSONA_NAME_LENGTH);
export const personaResponse = z.object({
  id: uuidParam,
  ownerId: uuidParam,
  name: z.string().nullable(),
  anchorAssetId: uuidParam,
  thumbnailAssetId: uuidParam.nullable(),
  origin: personaOriginSchema,
  archivedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
});
export type PersonaResponse = z.infer<typeof personaResponse>;
export const personaImageResponse = z.object({
  id: uuidParam,
  personaId: uuidParam,
  assetId: uuidParam,
  role: personaImageRoleSchema,
  angleSlot: personaAngleSlotSchema.nullable(),
  position: z.number().int().nonnegative(),
  createdAt: isoDateTime,
});
export type PersonaImageResponse = z.infer<typeof personaImageResponse>;
export const personaParams = z.object({ personaId: uuidParam });
export type PersonaParams = z.infer<typeof personaParams>;
export const listPersonasQuery = pageQuery;
export type ListPersonasQuery = z.infer<typeof listPersonasQuery>;
export const personaWithActivityResponse = z.object({
  persona: personaResponse,
  lastActivityAt: isoDateTime.nullable(),
});
export type PersonaWithActivityResponse = z.infer<typeof personaWithActivityResponse>;
export const listPersonasResponse = pageOf(personaWithActivityResponse);
export const createPersonaFields = z.object({ name: personaName.nullable().optional() });
export type CreatePersonaFields = z.infer<typeof createPersonaFields>;
export const createPersonaResponse = personaResponse;
export const getPersonaResponse = personaResponse;
export const updatePersonaBody = z
  .object({ name: personaName.nullable().optional(), thumbnailAssetId: uuidParam.nullable().optional() })
  .refine((body) => 'name' in body || 'thumbnailAssetId' in body, {
    message: 'Provide a name or a thumbnail to update.',
  });
export type UpdatePersonaBody = z.infer<typeof updatePersonaBody>;
export const updatePersonaResponse = personaResponse;
export const archivePersonaQuery = z.object({
  deleteStudioRuns: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});
export type ArchivePersonaQuery = z.infer<typeof archivePersonaQuery>;
export const archivePersonaResponse = personaResponse;
export const listPersonaImagesResponse = z.array(personaImageResponse);
export type ListPersonaImagesResponse = z.infer<typeof listPersonaImagesResponse>;
export const addPersonaImageFields = z.discriminatedUnion('role', [
  z.object({ role: z.literal('reference') }),
  z.object({ role: z.literal('angle'), angleSlot: personaAngleSlotSchema }),
]);
export type AddPersonaImageFields = z.infer<typeof addPersonaImageFields>;
export const addPersonaImageResponse = personaImageResponse;
export const personaImageParams = z.object({ personaId: uuidParam, imageId: uuidParam });
export type PersonaImageParams = z.infer<typeof personaImageParams>;
