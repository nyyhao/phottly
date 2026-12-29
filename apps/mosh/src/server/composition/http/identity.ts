import { createIdentityRoutes } from '@/server/contexts/identity/interface/http/routes';
import { getApp } from '../app';
import { defineRoute } from '../http';
export const { setRole } = createIdentityRoutes(defineRoute, () => getApp().identity);
