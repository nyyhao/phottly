import { z, type ZodType } from 'zod';
import {
  addPersonaImageFields,
  archivePersonaQuery,
  createPersonaFields,
  listPersonasQuery,
  personaImageParams,
  personaParams,
  updatePersonaBody,
  type PersonaImageResponse,
  type PersonaResponse,
  type PersonaWithActivityResponse,
} from '@/contracts/personas';
import type { AssetId, PersonaId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import type { makeAddReferenceImage } from '../../application/add-reference-image';
import type { makeArchivePersona } from '../../application/archive-persona';
import type { makeCreatePersonaFromUpload } from '../../application/create-persona-from-upload';
import type { makeGetPersona } from '../../application/get-persona';
import type { makeListPersonaImages } from '../../application/list-persona-images';
import type { makeListPersonas, PersonaWithActivity } from '../../application/list-personas';
import type { MediaUploadInput } from '../../application/ports';
import type { makeRemovePersonaImage } from '../../application/remove-persona-image';
import type { makeRenamePersona } from '../../application/rename-persona';
import type { makeSetIdentityAngle } from '../../application/set-identity-angle';
import type { makeSetPersonaThumbnail } from '../../application/set-persona-thumbnail';
import type { Persona } from '../../domain/persona';
import type { PersonaImage } from '../../domain/persona-image';
export type PersonasHttpUseCases = {
  readonly listPersonas: ReturnType<typeof makeListPersonas>;
  readonly createPersonaFromUpload: ReturnType<typeof makeCreatePersonaFromUpload>;
  readonly getPersona: ReturnType<typeof makeGetPersona>;
  readonly renamePersona: ReturnType<typeof makeRenamePersona>;
  readonly setPersonaThumbnail: ReturnType<typeof makeSetPersonaThumbnail>;
  readonly archivePersona: ReturnType<typeof makeArchivePersona>;
  readonly listPersonaImages: ReturnType<typeof makeListPersonaImages>;
  readonly addReferenceImage: ReturnType<typeof makeAddReferenceImage>;
  readonly setIdentityAngle: ReturnType<typeof makeSetIdentityAngle>;
  readonly removePersonaImage: ReturnType<typeof makeRemovePersonaImage>;
};
type DefineRoute = ReturnType<typeof createRouteFactory>;
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
export function createPersonasRoutes(defineRoute: DefineRoute, getUseCases: () => PersonasHttpUseCases) {
  return {
    listPersonas: defineRoute({
      access: 'user',
      query: listPersonasQuery,
      async handle({ actor, query }) {
        const page = await getUseCases().listPersonas(actor, query);
        return { items: page.items.map(toPersonaWithActivityResponse), nextCursor: page.nextCursor };
      },
    }),
    createPersonaFromUpload: defineRoute({
      access: 'user',
      successStatus: 201,
      rateLimit: { bucket: 'uploads', by: 'ip' },
      async handle({ actor, request }) {
        const { file, fields } = await readUploadForm(request, createPersonaFields);
        const persona = await getUseCases().createPersonaFromUpload(actor, {
          name: fields.name ?? null,
          upload: await toMediaUploadInput(file),
        });
        return toPersonaResponse(persona);
      },
    }),
    getPersona: defineRoute({
      access: 'user',
      params: personaParams,
      async handle({ actor, params }) {
        return toPersonaResponse(await getUseCases().getPersona(actor, params.personaId as PersonaId));
      },
    }),
    updatePersona: defineRoute({
      access: 'user',
      params: personaParams,
      body: updatePersonaBody,
      async handle({ actor, params, body }) {
        const personaId = params.personaId as PersonaId;
        let persona: Persona | null = null;
        if ('name' in body)
          persona = await getUseCases().renamePersona(actor, { personaId, name: body.name ?? null });
        if ('thumbnailAssetId' in body) {
          persona = await getUseCases().setPersonaThumbnail(actor, {
            personaId,
            assetId: (body.thumbnailAssetId ?? null) as AssetId | null,
          });
        }
        return toPersonaResponse(persona!);
      },
    }),
    archivePersona: defineRoute({
      access: 'user',
      params: personaParams,
      query: archivePersonaQuery,
      async handle({ actor, params, query }) {
        const persona = await getUseCases().archivePersona(actor, {
          personaId: params.personaId as PersonaId,
          deleteStudioRuns: query.deleteStudioRuns,
        });
        return toPersonaResponse(persona);
      },
    }),
    listPersonaImages: defineRoute({
      access: 'user',
      params: personaParams,
      async handle({ actor, params }) {
        const images = await getUseCases().listPersonaImages(actor, params.personaId as PersonaId);
        return images.map(toPersonaImageResponse);
      },
    }),
    addPersonaImage: defineRoute({
      access: 'user',
      params: personaParams,
      successStatus: 201,
      rateLimit: { bucket: 'uploads', by: 'ip' },
      async handle({ actor, params, request }) {
        const { file, fields } = await readUploadForm(request, addPersonaImageFields);
        const personaId = params.personaId as PersonaId;
        const upload = await toMediaUploadInput(file);
        const image =
          fields.role === 'reference'
            ? await getUseCases().addReferenceImage(actor, { personaId, upload })
            : await getUseCases().setIdentityAngle(actor, { personaId, angleSlot: fields.angleSlot, upload });
        return toPersonaImageResponse(image);
      },
    }),
    removePersonaImage: defineRoute({
      access: 'user',
      params: personaImageParams,
      async handle({ actor, params }) {
        await getUseCases().removePersonaImage(actor, {
          personaId: params.personaId as PersonaId,
          imageId: params.imageId,
        });
      },
    }),
  };
}
async function toMediaUploadInput(file: File): Promise<MediaUploadInput> {
  return {
    bytes: new Uint8Array(await file.arrayBuffer()),
    contentType: file.type,
    originalFileName: file.name || null,
  };
}
async function readUploadForm<Fields>(
  request: Request,
  fieldsSchema: ZodType<Fields>,
): Promise<{
  file: File;
  fields: Fields;
}> {
  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > MAX_UPLOAD_BYTES) {
    throw new AppError('invalid', 'personas.upload_too_large', 'This photo is too large to upload.', {
      details: { maxBytes: MAX_UPLOAD_BYTES },
    });
  }
  const form = await request.formData();
  const file = form.get('file');
  if (!(file instanceof File)) throw new AppError('invalid', 'personas.file_missing', 'Choose a photo to upload.');
  const rest: Record<string, unknown> = {};
  for (const key of form.keys()) {
    if (key === 'file') continue;
    rest[key] = form.get(key);
  }
  const parsed = fieldsSchema.safeParse(rest);
  if (!parsed.success) {
    throw new AppError('invalid', 'kernel.invalid_body', 'Some of the information sent was not valid.', {
      details: { issues: z.treeifyError(parsed.error) },
    });
  }
  return { file, fields: parsed.data };
}
function toPersonaResponse(persona: Persona): PersonaResponse {
  return {
    id: persona.id,
    ownerId: persona.ownerId,
    name: persona.name,
    anchorAssetId: persona.anchorAssetId,
    thumbnailAssetId: persona.thumbnailAssetId,
    origin: persona.origin,
    archivedAt: persona.archivedAt?.toISOString() ?? null,
    createdAt: persona.createdAt.toISOString(),
  };
}
function toPersonaImageResponse(image: PersonaImage): PersonaImageResponse {
  return {
    id: image.id,
    personaId: image.personaId,
    assetId: image.assetId,
    role: image.role,
    angleSlot: image.angleSlot,
    position: image.position,
    createdAt: image.createdAt.toISOString(),
  };
}
function toPersonaWithActivityResponse(entry: PersonaWithActivity): PersonaWithActivityResponse {
  return {
    persona: toPersonaResponse(entry.persona),
    lastActivityAt: entry.lastActivityAt?.toISOString() ?? null,
  };
}
