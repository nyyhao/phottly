import { createModerationRoutes } from '@/server/contexts/moderation/interface/http/routes';
import { getApp } from '../app';
import { defineRoute } from '../http';
export const moderationRoutes = createModerationRoutes(defineRoute, () => getApp().moderation);
