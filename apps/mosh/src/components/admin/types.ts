import type { RoleContract } from '@/contracts/identity';
import type { SubscriptionPlanId } from '@/config/subscription-plans';
import type { AccountType } from '@/features/session';
export type AdminSuspensionView = {
  id: string;
  severity: string;
  reason: string;
  createdAt: string;
};
export type AdminUserView = {
  id: string;
  email: string | undefined;
  role: RoleContract;
  accountType: AccountType;
  subscriptionPlan: SubscriptionPlanId | null;
  subscriptionTier: 'studio' | 'atelier' | 'maison' | null;
  hasActiveSubscription: boolean;
  monthlyCredits: number;
  credits: number;
  createdAt: string;
  bannedUntil?: string | null;
  isBanned?: boolean;
  suspension?: AdminSuspensionView | null;
  subscriptionStatus?: string | null;
};
export type AdminTransactionView = {
  id: string;
  transactionType: string;
  amount: number;
  description: string | null;
  createdAt: string;
};
export type AdminJobView = {
  id: string;
  status: string;
  model: string;
  prompt: string;
  creditsCost: number;
  numOutputs: number;
  assetType: string | null;
  errorMessage: string | null;
  generationMode: string | null;
  createdAt: string;
  completedAt: string | null;
  previewUrls: string[];
};
export type AdminUserOverview = {
  user: AdminUserView;
  counts: {
    jobs: number;
    assets: number;
    uploads: number;
    references: number;
  };
  recentJobs: AdminJobView[];
  recentTransactions?: AdminTransactionView[];
};
export type AdminQueueJobView = {
  id: string;
  userId: string;
  userEmail: string | null;
  status: 'pending' | 'processing';
  model: string;
  prompt: string;
  creditsCost: number;
  numOutputs: number;
  generationMode: string | null;
  progress: string | null;
  createdAt: string;
  startedAt: string | null;
};
