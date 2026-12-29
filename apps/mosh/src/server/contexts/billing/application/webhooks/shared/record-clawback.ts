import type { Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Provider, RefundKind } from '../../../domain/vocabulary';
import type { CreditsLedgerPort, OpsNotifier, RefundRepository } from '../../ports';
import { notifyBestEffort } from './notify-best-effort';
export type RecordClawbackDeps = {
  readonly uow: UnitOfWork;
  readonly refunds: RefundRepository;
  readonly credits: CreditsLedgerPort;
  readonly ops: OpsNotifier;
  readonly clock: Clock;
};
export type RecordClawbackInput = {
  readonly refundId: string;
  readonly userId: UserId;
  readonly provider: Provider;
  readonly providerRefundId: string;
  readonly kind: RefundKind;
  readonly purchaseId: string | null;
  readonly subscriptionId: string | null;
  readonly amountMinor: bigint | null;
  readonly currency: string | null;
  readonly creditsRequested: number;
  readonly reason: string;
};
export async function recordClawback(deps: RecordClawbackDeps, input: RecordClawbackInput): Promise<number> {
  const clawedBack = await deps.uow.run(async (tx) => {
    const result = await deps.credits.clawBack(tx, {
      userId: input.userId,
      amount: input.creditsRequested,
      reference: { type: 'refund', id: input.refundId },
      idempotencyKey: `billing_clawback:${input.provider}:${input.providerRefundId}`,
      note: input.reason,
    });
    await deps.refunds.insert(tx, {
      id: input.refundId,
      userId: input.userId,
      provider: input.provider,
      providerRefundId: input.providerRefundId,
      kind: input.kind,
      purchaseId: input.purchaseId,
      subscriptionId: input.subscriptionId,
      amountMinor: input.amountMinor,
      currency: input.currency,
      creditsRequested: input.creditsRequested,
      creditsClawedBack: result.clawedBack,
      clawbackEntryId: result.entryId,
      reason: input.reason,
      createdAt: deps.clock.now(),
    });
    return result.clawedBack;
  });
  await notifyBestEffort(deps.ops, {
    kind: 'refund',
    userId: input.userId,
    creditsClawedBack: clawedBack,
    creditsRequested: input.creditsRequested,
    isDispute: input.kind === 'dispute',
  });
  return clawedBack;
}
