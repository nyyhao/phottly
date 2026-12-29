import { insufficientBalance } from './errors';
import type { Movement } from './movement';
export type AppliedMovement = {
  readonly delta: number;
  readonly balanceAfter: number;
  readonly note: string | null;
};
export function applyMovementToBalance(balance: number, movement: Movement): AppliedMovement | null {
  const balanceAfter = balance + movement.delta;
  if (balanceAfter >= 0) {
    return { delta: movement.delta, balanceAfter, note: movement.note };
  }
  if (movement.reason !== 'billing_clawback') {
    throw insufficientBalance(movement.userId, balance, movement.delta);
  }
  if (balance === 0) return null;
  const requested = Math.abs(movement.delta);
  const shortfall = requested - balance;
  const clampNote = `Clawback clamped: ${balance} of the requested ${requested} credits were available; ${shortfall} written off.`;
  return {
    delta: -balance,
    balanceAfter: 0,
    note: movement.note ? `${movement.note} — ${clampNote}` : clampNote,
  };
}
