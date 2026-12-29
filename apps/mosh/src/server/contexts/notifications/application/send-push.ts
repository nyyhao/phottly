import type { UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { PushEvent } from '../domain/push-event';
import type { ExpoPushSender, PushMessage, PushTokensRepository } from './ports';
export type SendPushCommand = {
  readonly userId: UserId;
  readonly event: PushEvent;
};
export type SendPushDeps = {
  readonly uow: UnitOfWork;
  readonly expo: ExpoPushSender;
  readonly pushTokens: PushTokensRepository;
};
export const makeSendPush =
  (deps: SendPushDeps) =>
  async (command: SendPushCommand): Promise<void> => {
    const tokens = await deps.pushTokens.listForUser(command.userId);
    if (tokens.length === 0) return;
    const message = buildPushMessage(command.event);
    const result = await deps.expo.send(
      tokens.map((token) => token.token),
      message,
    );
    if (result.invalidTokens.length > 0) {
      await deps.uow.run((tx) => deps.pushTokens.remove(tx, command.userId, result.invalidTokens));
    }
  };
function buildPushMessage(event: PushEvent): PushMessage {
  if (event.outcome === 'completed') {
    return {
      title: 'Your generation is ready',
      body: 'Tap to see it in your studio.',
      data: {
        type: 'generation_complete',
        runId: event.runId,
        ...(event.firstAssetId ? { assetId: event.firstAssetId } : {}),
      },
    };
  }
  return {
    title: 'Generation failed',
    body: 'Something went wrong — your credits were refunded.',
    data: { type: 'generation_complete', runId: event.runId },
  };
}
