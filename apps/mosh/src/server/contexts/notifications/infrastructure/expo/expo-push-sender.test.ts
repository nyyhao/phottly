import { describe, expect, it, vi } from 'vitest';
import { createExpoPushSender } from './expo-push-sender';
function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const message = {
  title: 'Your generation is ready',
  body: 'Tap to see it.',
  data: { type: 'generation_complete' },
};
describe('createExpoPushSender', () => {
  it('sends nothing and calls out to nobody for an empty token list', async () => {
    const fetchImpl = vi.fn();
    const result = await createExpoPushSender({ fetch: fetchImpl as never, accessToken: undefined }).send(
      [],
      message,
    );
    expect(result).toEqual({ invalidTokens: [] });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('posts every token in one request and reports no invalid tokens when every ticket is ok', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ data: [{ status: 'ok' }, { status: 'ok' }] }));
    const result = await createExpoPushSender({ fetch: fetchImpl as never, accessToken: 'token-abc' }).send(
      ['a', 'b'],
      message,
    );
    expect(result).toEqual({ invalidTokens: [] });
    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token-abc');
    const sent = JSON.parse(init.body as string) as Array<{
      to: string;
    }>;
    expect(sent.map((m) => m.to)).toEqual(['a', 'b']);
  });
  it('reports tokens Expo flags DeviceNotRegistered or InvalidCredentials as invalid', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [
          { status: 'ok' },
          { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
          { status: 'error', message: 'bad key', details: { error: 'InvalidCredentials' } },
        ],
      }),
    );
    const result = await createExpoPushSender({ fetch: fetchImpl as never, accessToken: undefined }).send(
      ['a', 'b', 'c'],
      message,
    );
    expect(result.invalidTokens).toEqual(['b', 'c']);
  });
  it('does not treat a transient error ticket as an invalid token', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [{ status: 'error', message: 'rate limited', details: { error: 'MessageRateExceeded' } }],
      }),
    );
    const result = await createExpoPushSender({ fetch: fetchImpl as never, accessToken: undefined }).send(
      ['a'],
      message,
    );
    expect(result.invalidTokens).toEqual([]);
  });
  it('throws (retryable) on a network error', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('down'));
    await expect(
      createExpoPushSender({ fetch: fetchImpl as never, accessToken: undefined }).send(['a'], message),
    ).rejects.toMatchObject({ code: 'notifications.sender_unavailable' });
  });
  it('throws (retryable) on a non-2xx response', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('server error', { status: 500 }));
    await expect(
      createExpoPushSender({ fetch: fetchImpl as never, accessToken: undefined }).send(['a'], message),
    ).rejects.toMatchObject({ code: 'notifications.sender_unavailable' });
  });
});
