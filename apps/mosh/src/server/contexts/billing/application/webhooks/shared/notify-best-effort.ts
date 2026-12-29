import type { BillingOpsEvent, OpsNotifier } from '../../ports';
export async function notifyBestEffort(notifier: OpsNotifier, event: BillingOpsEvent): Promise<void> {
  try {
    await notifier.notifyOps(event);
  } catch {}
}
