import { personasRoutes } from '@/server/composition/http/personas';
export const GET = personasRoutes.listPersonas;
export const POST = personasRoutes.createPersonaFromUpload;
