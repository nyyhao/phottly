import { createCreditsRoutes } from '@/server/contexts/credits/interface/http/routes';
import { getApp } from '../app';
import { defineRoute } from '../http';
export const { getBalance, getLedger, adjust } = createCreditsRoutes(defineRoute, () => getApp().credits);
