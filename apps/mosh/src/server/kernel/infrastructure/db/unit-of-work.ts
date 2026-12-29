import type { Transaction, UnitOfWork } from '../../application/ports';
import { toApplicationTransaction, type Database } from './client';
export function createUnitOfWork(db: Database): UnitOfWork {
  return {
    run: <T>(work: (tx: Transaction) => Promise<T>) => db.transaction((tx) => work(toApplicationTransaction(tx))),
  };
}
