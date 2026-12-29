import { createRewardsRoutes } from '@/server/contexts/rewards/interface/http/routes';
import { getApp } from '../app';
import { defineRoute } from '../http';
export const { getStreak, claimDailyStreak, getFeedbackGiftStatus, submitFeedbackGift, resetFeedbackGift } =
  createRewardsRoutes(defineRoute, () => getApp().rewards);
