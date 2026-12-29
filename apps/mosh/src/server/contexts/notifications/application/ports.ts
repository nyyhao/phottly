import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Platform } from '../domain/vocabulary';
export type PushToken = {
  readonly id: string;
  readonly userId: UserId;
  readonly token: string;
  readonly platform: Platform;
  readonly deviceName: string | null;
  readonly createdAt: Date;
  readonly lastRegisteredAt: Date;
};
export interface PushTokensRepository {
  upsert(tx: Transaction, token: PushToken): Promise<void>;
  listForUser(userId: UserId): Promise<readonly PushToken[]>;
  remove(tx: Transaction, userId: UserId, tokens: readonly string[]): Promise<void>;
  removeAllForUser(tx: Transaction, userId: UserId): Promise<void>;
}
export type PushPreferenceRecord = {
  readonly userId: UserId;
  readonly runFinished: boolean;
  readonly updatedAt: Date;
};
export interface PushPreferencesRepository {
  get(userId: UserId): Promise<PushPreferenceRecord | null>;
  upsert(
    tx: Transaction,
    userId: UserId,
    patch: {
      readonly runFinished: boolean;
    },
  ): Promise<void>;
}
export type PushMessage = {
  readonly title: string;
  readonly body: string;
  readonly data: Readonly<Record<string, string>>;
};
export type ExpoPushResult = {
  readonly invalidTokens: readonly string[];
};
export interface ExpoPushSender {
  send(tokens: readonly string[], message: PushMessage): Promise<ExpoPushResult>;
}
export type DiscordEmbed = {
  readonly title: string;
  readonly description: string;
  readonly color: number;
  readonly fields: ReadonlyArray<{
    readonly name: string;
    readonly value: string;
    readonly inline?: boolean;
  }>;
};
export interface DiscordWebhook {
  send(embed: DiscordEmbed): Promise<void>;
}
