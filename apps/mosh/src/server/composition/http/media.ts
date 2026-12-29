import { createMediaRoutes } from '@/server/contexts/media/interface/http/routes';
import { getApp } from '../app';
import { defineRoute } from '../http';
export const mediaRoutes = createMediaRoutes(defineRoute, () => getApp().media);
