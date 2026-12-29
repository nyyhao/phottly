import { createPersonasRoutes } from '@/server/contexts/personas/interface/http/routes';
import { getApp } from '../app';
import { defineRoute } from '../http';
export const personasRoutes = createPersonasRoutes(defineRoute, () => getApp().personas);
