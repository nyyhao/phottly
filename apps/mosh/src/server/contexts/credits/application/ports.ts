import type { Page } from '@/server/kernel/application/cursor';
import type { Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import type { LedgerReference } from '../domain/movement';
import type { LedgerReason } from '../domain/vocabulary';
export type LedgerEntry = {
  readonly id: LedgerEntryId;
  readonly userId: UserId;
  readonly delta: number;
  readonly balanceAfter: number;
  readonly reason: LedgerReason;
  readonly reference: LedgerReference | null;
  readonly idempotencyKey: string;
  readonly note: string | null;
  readonly actorUserId: UserId | null;
  readonly createdAt: Date;
};
export interface LedgerRepository {
  lockBalance(tx: Transaction, userId: UserId): Promise<number>;
  findByIdempotencyKey(tx: Transaction, idempotencyKey: string): Promise<LedgerEntry | null>;
  record(tx: Transaction, entry: LedgerEntry): Promise<void>;
}
export type LedgerListFilter = {
  readonly userId?: UserId;
  readonly cursor?: string;
  readonly limit: number;
};
export interface LedgerQueries {
  getBalance(userId: UserId): Promise<number>;
  listLedger(filter: LedgerListFilter): Promise<Page<LedgerEntry>>;
}
