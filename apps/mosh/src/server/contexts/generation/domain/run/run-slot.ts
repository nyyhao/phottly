import type { AssetId } from '@/server/kernel/domain/brand';
import { illegalSlotTransition } from '../errors';
import type { FailureCode, SlotStatus } from '../vocabulary';
export type SlotPlan = Readonly<Record<string, unknown>>;
export type SlotCaption = {
  readonly text: string;
  readonly x: number | null;
  readonly y: number | null;
};
export type RunSlot = {
  readonly index: number;
  readonly status: SlotStatus;
  readonly title: string | null;
  readonly plan: SlotPlan | null;
  readonly assetId: AssetId | null;
  readonly failureCode: FailureCode | null;
  readonly caption: SlotCaption | null;
  readonly startedAt: Date | null;
  readonly finishedAt: Date | null;
};
const TERMINAL_SLOT_STATUSES: ReadonlySet<SlotStatus> = new Set([
  'delivered',
  'failed',
  'blocked',
  'cancelled',
  'skipped',
  'lost',
]);
export function isTerminalSlot(slot: RunSlot): boolean {
  return TERMINAL_SLOT_STATUSES.has(slot.status);
}
export function pendingSlot(index: number): RunSlot {
  return {
    index,
    status: 'pending',
    title: null,
    plan: null,
    assetId: null,
    failureCode: null,
    caption: null,
    startedAt: null,
    finishedAt: null,
  };
}
export function planSlot(slot: RunSlot, title: string | null, plan: SlotPlan | null): RunSlot {
  requireStatus(slot, 'be planned', ['pending']);
  return { ...slot, title, plan };
}
export function beginSlotRender(slot: RunSlot, now: Date): RunSlot {
  if (slot.status === 'rendering') return slot;
  requireStatus(slot, 'start rendering', ['pending']);
  return { ...slot, status: 'rendering', startedAt: now };
}
export function deliverSlot(slot: RunSlot, assetId: AssetId, now: Date): RunSlot {
  requireStatus(slot, 'be delivered', ['rendering']);
  return { ...slot, status: 'delivered', assetId, finishedAt: now };
}
export function failSlot(slot: RunSlot, failureCode: FailureCode, now: Date): RunSlot {
  requireStatus(slot, 'fail', ['pending', 'rendering']);
  return { ...slot, status: 'failed', failureCode, finishedAt: now };
}
export function blockSlot(slot: RunSlot, now: Date): RunSlot {
  requireStatus(slot, 'be blocked', ['rendering']);
  return { ...slot, status: 'blocked', failureCode: 'moderation_blocked', finishedAt: now };
}
export function cancelSlot(slot: RunSlot, now: Date): RunSlot {
  requireStatus(slot, 'be cancelled', ['pending', 'rendering']);
  return { ...slot, status: 'cancelled', finishedAt: now };
}
export function skipSlot(slot: RunSlot, now: Date): RunSlot {
  requireStatus(slot, 'be skipped', ['pending']);
  return { ...slot, status: 'skipped', failureCode: 'planning_failed', finishedAt: now };
}
function requireStatus(slot: RunSlot, action: string, allowed: readonly SlotStatus[]): void {
  if (!allowed.includes(slot.status)) throw illegalSlotTransition(slot.index, action, slot.status);
}
