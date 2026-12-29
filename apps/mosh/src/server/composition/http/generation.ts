import { createGenerationRoutes } from '@/server/contexts/generation/interface/http/routes';
import { getApp } from '../app';
import { defineRoute } from '../http';
export const generationRoutes = createGenerationRoutes(defineRoute, () => getApp().generation);
