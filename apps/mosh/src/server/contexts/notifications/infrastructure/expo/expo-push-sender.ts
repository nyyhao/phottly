import { notificationsErrors } from '../../application/errors';
import type { ExpoPushResult, ExpoPushSender, PushMessage } from '../../application/ports';
export type FetchLike = typeof fetch;
export type ExpoPushSenderDeps = {
  readonly fetch: FetchLike;
  readonly accessToken: string | undefined;
};
const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';
type ExpoTicket =
  | {
      readonly status: 'ok';
    }
  | {
      readonly status: 'error';
      readonly message: string;
      readonly details?: {
        readonly error?: string;
      };
    };
type ExpoPushResponse = {
  readonly data?: readonly ExpoTicket[];
};
const INVALID_TOKEN_ERRORS = new Set(['DeviceNotRegistered', 'InvalidCredentials']);
export function createExpoPushSender(deps: ExpoPushSenderDeps): ExpoPushSender {
  return {
    async send(tokens: readonly string[], message: PushMessage): Promise<ExpoPushResult> {
      if (tokens.length === 0) return { invalidTokens: [] };
      let response: Response;
      try {
        response = await deps.fetch(EXPO_PUSH_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(deps.accessToken ? { Authorization: `Bearer ${deps.accessToken}` } : {}),
          },
          body: JSON.stringify(
            tokens.map((to) => ({
              to,
              title: message.title,
              body: message.body,
              data: message.data,
              priority: 'high',
            })),
          ),
        });
      } catch (error) {
        throw notificationsErrors.senderUnavailable('expo', error);
      }
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        throw notificationsErrors.senderUnavailable('expo', detail);
      }
      const body = (await response.json().catch((error: unknown) => {
        throw notificationsErrors.senderUnavailable('expo', error);
      })) as ExpoPushResponse;
      const tickets = body.data ?? [];
      const invalidTokens = tokens.filter((_token, index) => {
        const ticket = tickets[index];
        return (
          ticket?.status === 'error' &&
          ticket.details?.error !== undefined &&
          INVALID_TOKEN_ERRORS.has(ticket.details.error)
        );
      });
      return { invalidTokens };
    },
  };
}
