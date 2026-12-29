import { describe, expect, it } from 'vitest';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import type { OpsEvent } from '../domain/ops-event';
import { buildEmbed, makeSendOpsEvent } from './send-ops-event';
import { fakeDiscordWebhook } from './testing/fakes';
describe('sendOpsEvent', () => {
  it('sends the built embed to Discord', async () => {
    const discord = fakeDiscordWebhook();
    const event: OpsEvent = {
      type: 'upload_block',
      userId: 'user-1' as UserId,
      category: 'restricted-subject',
      severity: 'critical',
      reason: 'blocked upload',
    };
    await makeSendOpsEvent({ discord })(event);
    expect(discord.sent).toEqual([buildEmbed(event)]);
  });
});
describe('buildEmbed', () => {
  it('builds a moderation block embed with an anonymous fallback', () => {
    const embed = buildEmbed({
      type: 'moderation_block',
      userId: null,
      source: 'prompt',
      category: 'host-policy',
      severity: 'high',
      reason: 'Hateful content detected',
    });
    expect(embed).toMatchObject({ title: 'Moderation block', description: 'Hateful content detected' });
    expect(embed.fields).toContainEqual({ name: 'User', value: 'anonymous', inline: true });
  });
  it('builds an upload block embed', () => {
    const embed = buildEmbed({
      type: 'upload_block',
      userId: 'user-1' as UserId,
      category: 'restricted-subject',
      severity: 'critical',
      reason: 'Minor detected',
    });
    expect(embed).toMatchObject({ title: 'Upload block', description: 'Minor detected' });
  });
  it('builds a billing event embed with an amount field when one is given', () => {
    const embed = buildEmbed({
      type: 'billing_event',
      userId: 'user-1' as UserId,
      kind: 'purchase',
      summary: 'Bought the 500-credit pack',
      amount: { minorUnits: 1999, currency: 'USD' },
    });
    expect(embed.fields).toContainEqual({ name: 'Amount', value: '1999 USD', inline: true });
  });
  it('builds a billing event embed with no amount field when there is none', () => {
    const embed = buildEmbed({
      type: 'billing_event',
      userId: null,
      kind: 'dispute',
      summary: 'Chargeback opened',
      amount: null,
    });
    expect(embed.fields.some((field) => field.name === 'Amount')).toBe(false);
  });
  it('builds a run failure embed', () => {
    const embed = buildEmbed({
      type: 'run_failure',
      runId: 'run-1' as RunId,
      userId: 'user-1' as UserId,
      mode: 'ultrareal',
      reason: 'Provider exhausted every fallback',
    });
    expect(embed).toMatchObject({ title: 'Run failed' });
  });
  it('builds a provider fallback storm embed', () => {
    const embed = buildEmbed({
      type: 'provider_fallback_storm',
      provider: 'kie_image',
      failureCount: 12,
      windowMinutes: 10,
      reason: 'Every provider in the group failed within the window',
    });
    expect(embed).toMatchObject({ title: 'Provider fallback storm' });
    expect(embed.fields).toContainEqual({ name: 'Failures', value: '12', inline: true });
  });
  it('builds a moderation report embed', () => {
    const embed = buildEmbed({
      type: 'moderation_report',
      reportId: 'report-1',
      reporterUserId: 'user-1' as UserId,
      reason: 'Reported as non-consensual',
    });
    expect(embed).toMatchObject({ title: 'New asset report', description: 'Reported as non-consensual' });
    expect(embed.fields).toContainEqual({ name: 'Report', value: 'report-1', inline: true });
  });
  it('builds a removal request embed, flagged when urgent', () => {
    const event = {
      type: 'removal_request' as const,
      requestId: 'request-1',
      urgent: false,
      reason: 'impersonation',
      relationship: 'self',
      requesterEmail: 'alex@example.com',
      locationCount: 2,
      excerpt: 'A photo of me I never agreed to.',
    };
    const embed = buildEmbed(event);
    expect(embed).toMatchObject({
      title: 'Content removal request',
      description: 'A photo of me I never agreed to.',
    });
    expect(embed.fields).toContainEqual({ name: 'Reply to', value: 'alex@example.com', inline: true });
    expect(buildEmbed({ ...event, urgent: true }).title).toBe('URGENT content removal request (48h)');
  });
});
