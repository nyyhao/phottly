import { describe, expect, it } from 'vitest';
import type { AssetId } from '@/server/kernel/domain/brand';
import { SLOT_STATUSES, type SlotStatus } from '../vocabulary';
import {
  beginSlotRender,
  blockSlot,
  cancelSlot,
  deliverSlot,
  failSlot,
  isTerminalSlot,
  pendingSlot,
  planSlot,
  skipSlot,
  type RunSlot,
} from './run-slot';
const now = new Date('2026-09-16T12:00:00Z');
const later = new Date('2026-09-16T12:01:00Z');
const assetId = '0190a000-0000-7000-8000-000000000001' as AssetId;
function slotIn(status: SlotStatus): RunSlot {
  return { ...pendingSlot(2), status };
}
const TRANSITIONS: Array<{
  name: string;
  from: SlotStatus[];
  apply: (slot: RunSlot) => RunSlot;
}> = [
  { name: 'plan', from: ['pending'], apply: (slot) => planSlot(slot, 'Title', { prompt: 'p' }) },
  { name: 'begin render', from: ['pending', 'rendering'], apply: (slot) => beginSlotRender(slot, now) },
  { name: 'deliver', from: ['rendering'], apply: (slot) => deliverSlot(slot, assetId, later) },
  { name: 'fail', from: ['pending', 'rendering'], apply: (slot) => failSlot(slot, 'provider_error', later) },
  { name: 'block', from: ['rendering'], apply: (slot) => blockSlot(slot, later) },
  { name: 'cancel', from: ['pending', 'rendering'], apply: (slot) => cancelSlot(slot, later) },
  { name: 'skip', from: ['pending'], apply: (slot) => skipSlot(slot, later) },
];
describe('run slot', () => {
  it.each(TRANSITIONS)('$name is allowed only from $from', ({ from, apply }) => {
    for (const status of SLOT_STATUSES) {
      const attempt = () => apply(slotIn(status));
      if (from.includes(status)) expect(attempt).not.toThrow();
      else
        expect(attempt).toThrow(
          expect.objectContaining({ kind: 'conflict', code: 'generation.illegal_slot_transition' }),
        );
    }
  });
  it('never leaves a terminal status', () => {
    for (const status of SLOT_STATUSES.filter((status) => isTerminalSlot(slotIn(status)))) {
      for (const { apply } of TRANSITIONS) expect(() => apply(slotIn(status))).toThrow();
    }
  });
  it('renders, then delivers with the asset and both timestamps', () => {
    const delivered = deliverSlot(beginSlotRender(pendingSlot(0), now), assetId, later);
    expect(delivered).toMatchObject({
      status: 'delivered',
      assetId,
      startedAt: now,
      finishedAt: later,
      failureCode: null,
    });
  });
  it('resumes a slot that is already rendering without touching its start time', () => {
    const rendering = beginSlotRender(pendingSlot(0), now);
    expect(beginSlotRender(rendering, later)).toBe(rendering);
  });
  it('records why a slot ended without an output', () => {
    const rendering = beginSlotRender(pendingSlot(0), now);
    expect(failSlot(rendering, 'timeout', later).failureCode).toBe('timeout');
    expect(blockSlot(rendering, later).failureCode).toBe('moderation_blocked');
    expect(skipSlot(pendingSlot(1), later).failureCode).toBe('planning_failed');
    expect(cancelSlot(rendering, later).failureCode).toBeNull();
  });
  it('keeps the plan it was given', () => {
    expect(planSlot(pendingSlot(3), 'Mirror selfie', { prompt: 'x' })).toMatchObject({
      index: 3,
      title: 'Mirror selfie',
      plan: { prompt: 'x' },
    });
  });
  it('treats lost as terminal history', () => {
    expect(isTerminalSlot(slotIn('lost'))).toBe(true);
    expect(isTerminalSlot(slotIn('pending'))).toBe(false);
    expect(isTerminalSlot(slotIn('rendering'))).toBe(false);
  });
});
