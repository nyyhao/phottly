import { personasRoutes } from '@/server/composition/http/personas';
export const GET = personasRoutes.getPersona;
export const PATCH = personasRoutes.updatePersona;
export const DELETE = personasRoutes.archivePersona;
