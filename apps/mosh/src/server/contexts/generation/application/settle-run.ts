import type { Transaction } from '@/server/kernel/application/ports';
import type { GenerationRun } from '../domain/run/generation-run';
import type { AccountsPort, CreditsPort, EntitlementsPort, RunLifecyclePort } from './ports';
export type SettlementDeps = {
  readonly credits: CreditsPort;
  readonly accounts: AccountsPort;
  readonly entitlements: EntitlementsPort;
};
async function settleRun(tx: Transaction, deps: SettlementDeps, run: GenerationRun): Promise<void> {
  const refund = run.refundDue();
  if (refund > 0 && run.pricing.refundEntryId === null) {
    const entryId = await deps.credits.refundRun(tx, {
      userId: run.ownerId,
      runId: run.id,
      credits: refund,
      idempotencyKey: `run:${run.id}:refund`,
    });
    run.recordRefund(entryId);
  }
  if (run.deliveredCount > 0) return;
  if (run.pricing.teaser) await deps.accounts.releaseTeaser(tx, run.ownerId, run.id);
  if (run.pricing.allowance !== null)
    await deps.entitlements.releaseAllowance(tx, run.ownerId, run.pricing.allowance);
}
export type EndRunDeps = SettlementDeps & {
  readonly lifecycle: RunLifecyclePort;
};
export async function endRun(tx: Transaction, deps: EndRunDeps, run: GenerationRun): Promise<void> {
  await settleRun(tx, deps, run);
  await deps.lifecycle.runEnded(tx, run.toState());
}
