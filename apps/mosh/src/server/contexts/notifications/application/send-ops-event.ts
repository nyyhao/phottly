import type { OpsEvent } from '../domain/ops-event';
import type { DiscordEmbed, DiscordWebhook } from './ports';
export type SendOpsEventDeps = {
  readonly discord: DiscordWebhook;
};
export const makeSendOpsEvent =
  (deps: SendOpsEventDeps) =>
  async (event: OpsEvent): Promise<void> => {
    await deps.discord.send(buildEmbed(event));
  };
const COLOR = {
  moderationBlock: 14706535,
  uploadBlock: 14706535,
  billing: 6076508,
  runFailure: 14723130,
  providerFallbackStorm: 12597547,
  moderationReport: 6003669,
  removalRequest: 14723130,
  urgentRemovalRequest: 12597547,
} as const;
export function buildEmbed(event: OpsEvent): DiscordEmbed {
  switch (event.type) {
    case 'moderation_block':
      return {
        title: 'Moderation block',
        description: event.reason,
        color: COLOR.moderationBlock,
        fields: [
          { name: 'User', value: event.userId ?? 'anonymous', inline: true },
          { name: 'Source', value: event.source, inline: true },
          { name: 'Category', value: event.category, inline: true },
          { name: 'Severity', value: event.severity, inline: true },
        ],
      };
    case 'upload_block':
      return {
        title: 'Upload block',
        description: event.reason,
        color: COLOR.uploadBlock,
        fields: [
          { name: 'User', value: event.userId, inline: true },
          { name: 'Category', value: event.category, inline: true },
          { name: 'Severity', value: event.severity, inline: true },
        ],
      };
    case 'billing_event':
      return {
        title: `Billing: ${event.kind}`,
        description: event.summary,
        color: COLOR.billing,
        fields: [
          { name: 'User', value: event.userId ?? 'unknown', inline: true },
          ...(event.amount
            ? [{ name: 'Amount', value: `${event.amount.minorUnits} ${event.amount.currency}`, inline: true }]
            : []),
        ],
      };
    case 'run_failure':
      return {
        title: 'Run failed',
        description: event.reason,
        color: COLOR.runFailure,
        fields: [
          { name: 'Run', value: event.runId, inline: true },
          { name: 'Mode', value: event.mode, inline: true },
          { name: 'User', value: event.userId ?? 'unknown', inline: true },
        ],
      };
    case 'provider_fallback_storm':
      return {
        title: 'Provider fallback storm',
        description: event.reason,
        color: COLOR.providerFallbackStorm,
        fields: [
          { name: 'Provider', value: event.provider, inline: true },
          { name: 'Failures', value: String(event.failureCount), inline: true },
          { name: 'Window', value: `${event.windowMinutes} min`, inline: true },
        ],
      };
    case 'moderation_report':
      return {
        title: 'New asset report',
        description: event.reason,
        color: COLOR.moderationReport,
        fields: [
          { name: 'Report', value: event.reportId, inline: true },
          { name: 'Reporter', value: event.reporterUserId, inline: true },
        ],
      };
    case 'removal_request':
      return {
        title: event.urgent ? 'URGENT content removal request (48h)' : 'Content removal request',
        description: event.excerpt,
        color: event.urgent ? COLOR.urgentRemovalRequest : COLOR.removalRequest,
        fields: [
          { name: 'Request', value: event.requestId, inline: true },
          { name: 'Reason', value: event.reason, inline: true },
          { name: 'Relationship', value: event.relationship, inline: true },
          { name: 'Reply to', value: event.requesterEmail, inline: true },
          { name: 'Locations', value: String(event.locationCount), inline: true },
        ],
      };
  }
}
