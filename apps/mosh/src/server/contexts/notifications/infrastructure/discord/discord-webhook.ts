import { notificationsErrors } from '../../application/errors';
import type { DiscordEmbed, DiscordWebhook } from '../../application/ports';
export type FetchLike = typeof fetch;
export type DiscordWebhookDeps = {
  readonly fetch: FetchLike;
  readonly webhookUrl: string | undefined;
};
export function createDiscordWebhook(deps: DiscordWebhookDeps): DiscordWebhook {
  return {
    async send(embed: DiscordEmbed) {
      if (!deps.webhookUrl) return;
      let response: Response;
      try {
        response = await deps.fetch(deps.webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'Phottly', embeds: [toDiscordEmbedPayload(embed)] }),
        });
      } catch (error) {
        throw notificationsErrors.senderUnavailable('discord', error);
      }
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        throw notificationsErrors.senderUnavailable('discord', detail);
      }
    },
  };
}
function toDiscordEmbedPayload(embed: DiscordEmbed): Record<string, unknown> {
  return {
    title: embed.title,
    description: embed.description,
    color: embed.color,
    fields: embed.fields.map((field) => ({ name: field.name, value: field.value, inline: field.inline ?? false })),
    timestamp: new Date().toISOString(),
  };
}
