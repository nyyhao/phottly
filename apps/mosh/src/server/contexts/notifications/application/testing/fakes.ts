import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type {
  DiscordEmbed,
  DiscordWebhook,
  ExpoPushResult,
  ExpoPushSender,
  PushMessage,
  PushPreferenceRecord,
  PushPreferencesRepository,
  PushToken,
  PushTokensRepository,
} from '../ports';
export function inMemoryPushTokens(): PushTokensRepository & {
  all(): readonly PushToken[];
} {
  const rows: PushToken[] = [];
  return {
    all: () => rows,
    upsert: async (_tx: Transaction, token: PushToken) => {
      const index = rows.findIndex((row) => row.userId === token.userId && row.token === token.token);
      if (index >= 0) rows[index] = token;
      else rows.push(token);
    },
    listForUser: async (userId: UserId) => rows.filter((row) => row.userId === userId),
    remove: async (_tx: Transaction, userId: UserId, tokens: readonly string[]) => {
      const doomed = new Set(tokens);
      for (let i = rows.length - 1; i >= 0; i -= 1) {
        const row = rows[i]!;
        if (row.userId === userId && doomed.has(row.token)) rows.splice(i, 1);
      }
    },
    removeAllForUser: async (_tx: Transaction, userId: UserId) => {
      for (let i = rows.length - 1; i >= 0; i -= 1) {
        if (rows[i]!.userId === userId) rows.splice(i, 1);
      }
    },
  };
}
export function inMemoryPushPreferences(): PushPreferencesRepository & {
  all(): readonly PushPreferenceRecord[];
} {
  const rows = new Map<UserId, PushPreferenceRecord>();
  return {
    all: () => [...rows.values()],
    get: async (userId: UserId) => rows.get(userId) ?? null,
    upsert: async (
      _tx: Transaction,
      userId: UserId,
      patch: {
        readonly runFinished: boolean;
      },
    ) => {
      rows.set(userId, { userId, runFinished: patch.runFinished, updatedAt: new Date() });
    },
  };
}
export function fakeExpoPushSender(result: ExpoPushResult = { invalidTokens: [] }): ExpoPushSender & {
  calls: Array<{
    tokens: readonly string[];
    message: PushMessage;
  }>;
} {
  const calls: Array<{
    tokens: readonly string[];
    message: PushMessage;
  }> = [];
  return {
    calls,
    send: async (tokens, message) => {
      calls.push({ tokens, message });
      return result;
    },
  };
}
export function unavailableExpoPushSender(): ExpoPushSender {
  return {
    send: async () => {
      throw new Error('Expo unreachable');
    },
  };
}
export function fakeDiscordWebhook(): DiscordWebhook & {
  sent: DiscordEmbed[];
} {
  const sent: DiscordEmbed[] = [];
  return {
    sent,
    send: async (embed) => {
      sent.push(embed);
    },
  };
}
export function unavailableDiscordWebhook(): DiscordWebhook {
  return {
    send: async () => {
      throw new Error('Discord unreachable');
    },
  };
}
