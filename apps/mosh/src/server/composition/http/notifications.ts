import { createNotificationsRoutes } from '@/server/contexts/notifications/interface/http/routes';
import { getApp } from '../app';
import { defineRoute } from '../http';
export const { registerPushToken, unregisterPushTokens, setPushPreference } = createNotificationsRoutes(
  defineRoute,
  () => getApp().notifications,
);
