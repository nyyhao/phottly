import type { makeBanAuthUser, makeUnbanAuthUser } from '@/server/contexts/identity';
import type { makeRefund } from '@/server/contexts/credits';
import type { CreditsRefunds, IdentityBans, OpsNotifier } from '@/server/contexts/moderation';
import type { makeNotifyOps } from '@/server/contexts/notifications';
export type ModerationIdentityAdapterDeps = {
  readonly banAuthUser: ReturnType<typeof makeBanAuthUser>;
  readonly unbanAuthUser: ReturnType<typeof makeUnbanAuthUser>;
};
export function makeModerationIdentityBansPort(deps: ModerationIdentityAdapterDeps): IdentityBans {
  return { banAuthUser: deps.banAuthUser, unbanAuthUser: deps.unbanAuthUser };
}
export type ModerationCreditsAdapterDeps = {
  readonly refund: ReturnType<typeof makeRefund>;
};
export function makeModerationCreditsRefundsPort(deps: ModerationCreditsAdapterDeps): CreditsRefunds {
  return {
    async refundReport(movement) {
      const result = await deps.refund({
        userId: movement.userId,
        amount: movement.credits,
        reason: 'report_refund',
        reference: { type: 'report', id: movement.reportId },
        idempotencyKey: movement.idempotencyKey,
      });
      return result.entryId;
    },
  };
}
export type ModerationNotificationsAdapterDeps = {
  readonly notifyOps: ReturnType<typeof makeNotifyOps>;
};
export function makeModerationOpsNotifierPort(deps: ModerationNotificationsAdapterDeps): OpsNotifier {
  return { notifyOps: (event) => deps.notifyOps(event) };
}
