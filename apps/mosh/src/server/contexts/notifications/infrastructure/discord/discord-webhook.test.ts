import { describe, expect, it, vi } from 'vitest';
import { createDiscordWebhook } from './discord-webhook';
const embed = {
  title: 'Run failed',
  description: 'reason',
  color: 16711680,
  fields: [{ name: 'Run', value: 'run-1', inline: true }],
};
describe('createDiscordWebhook', () => {
  it('no-ops without posting when no webhook URL is configured', async () => {
    const fetchImpl = vi.fn();
    await createDiscordWebhook({ fetch: fetchImpl as never, webhookUrl: undefined }).send(embed);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('posts the embed to the configured webhook', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    await createDiscordWebhook({ fetch: fetchImpl as never, webhookUrl: 'https://discord.example/hook' }).send(
      embed,
    );
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://discord.example/hook');
    const body = JSON.parse(init.body as string) as {
      embeds: Array<{
        title: string;
        fields: unknown[];
      }>;
    };
    expect(body.embeds[0]?.title).toBe('Run failed');
    expect(body.embeds[0]?.fields).toEqual([{ name: 'Run', value: 'run-1', inline: true }]);
  });
  it('throws (retryable) on a network failure', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('network down'));
    await expect(
      createDiscordWebhook({ fetch: fetchImpl as never, webhookUrl: 'https://discord.example/hook' }).send(embed),
    ).rejects.toMatchObject({ code: 'notifications.sender_unavailable', kind: 'unavailable' });
  });
  it('throws (retryable) on a non-2xx response', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('bad request', { status: 400 }));
    await expect(
      createDiscordWebhook({ fetch: fetchImpl as never, webhookUrl: 'https://discord.example/hook' }).send(embed),
    ).rejects.toMatchObject({ code: 'notifications.sender_unavailable' });
  });
});
