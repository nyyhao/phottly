import type { UserId } from '../domain/brand';
export interface Clock {
  now(): Date;
}
export interface IdGenerator {
  newId(): string;
}
export type LogFields = Record<string, unknown>;
export interface Logger {
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  child(fields: LogFields): Logger;
}
declare const transactionBrand: unique symbol;
export type Transaction = {
  readonly [transactionBrand]: true;
};
export interface UnitOfWork {
  run<T>(work: (tx: Transaction) => Promise<T>): Promise<T>;
}
export type EnqueueOptions = {
  jobKey?: string;
  runAt?: Date;
  maxAttempts?: number;
  priority?: number;
};
export interface JobQueue {
  enqueue(
    tx: Transaction,
    task: string,
    payload: Record<string, unknown>,
    options?: EnqueueOptions,
  ): Promise<void>;
}
export type Actor =
  | {
      kind: 'user';
      userId: UserId;
      isAdmin: boolean;
    }
  | {
      kind: 'system';
      name: string;
    };
