import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createWebhookEventRepository } from './webhook-event-repository';
const { db, close } = connectTestDatabase();
const repository = createWebhookEventRepository(db);
afterAll(async () => {
  await close();
});
describe('WebhookEventRepository', () => {
  it('claims a fresh event id', async () => {
    const eventId = randomUUID();
    await expect(
      repository.claim('stripe', eventId, 'checkout.session.completed', true, { a: 1 }, 900000),
    ).resolves.toBe('claimed');
    await expect(repository.getStatus('stripe', eventId)).resolves.toBe('processing');
  });
  it('a second claim of the same event while still processing is a duplicate', async () => {
    const eventId = randomUUID();
    await repository.claim('stripe', eventId, 'checkout.session.completed', true, null, 900000);
    await expect(
      repository.claim('stripe', eventId, 'checkout.session.completed', true, null, 900000),
    ).resolves.toBe('duplicate');
  });
  it('the same event id is independent per provider', async () => {
    const eventId = randomUUID();
    await expect(repository.claim('stripe', eventId, 'x', true, null, 900000)).resolves.toBe('claimed');
    await expect(repository.claim('revenuecat', eventId, 'x', true, null, 900000)).resolves.toBe('claimed');
  });
  it('markProcessed then a re-claim is a duplicate (already finished)', async () => {
    const eventId = randomUUID();
    await repository.claim('stripe', eventId, 'x', true, null, 900000);
    await repository.markProcessed('stripe', eventId);
    await expect(repository.getStatus('stripe', eventId)).resolves.toBe('processed');
    await expect(repository.claim('stripe', eventId, 'x', true, null, 900000)).resolves.toBe('duplicate');
  });
  it('markFailed then a re-claim reclaims it (a Stripe/RevenueCat retry)', async () => {
    const eventId = randomUUID();
    await repository.claim('stripe', eventId, 'x', true, null, 900000);
    await repository.markFailed('stripe', eventId, 'boom');
    await expect(repository.getStatus('stripe', eventId)).resolves.toBe('failed');
    await expect(repository.claim('stripe', eventId, 'x', true, null, 900000)).resolves.toBe('claimed');
    await expect(repository.getStatus('stripe', eventId)).resolves.toBe('processing');
  });
  it('a processing event past the stale window is reclaimed', async () => {
    const eventId = randomUUID();
    await repository.claim('stripe', eventId, 'x', true, null, 900000);
    await db.execute(
      sql`update billing.webhook_events set processing_started_at = now() - interval '20 minutes' where provider = 'stripe' and event_id = ${eventId}`,
    );
    await expect(repository.claim('stripe', eventId, 'x', true, null, 900000)).resolves.toBe('claimed');
  });
  it('a processing event still within the stale window is a duplicate', async () => {
    const eventId = randomUUID();
    await repository.claim('stripe', eventId, 'x', true, null, 900000);
    await expect(repository.claim('stripe', eventId, 'x', true, null, 900000)).resolves.toBe('duplicate');
  });
  it('getStatus is null for an event never claimed', async () => {
    await expect(repository.getStatus('stripe', randomUUID())).resolves.toBeNull();
  });
  it('two concurrent claims of the same fresh event: exactly one wins', async () => {
    const eventId = randomUUID();
    const results = await Promise.allSettled([
      repository.claim('stripe', eventId, 'x', true, null, 900000),
      repository.claim('stripe', eventId, 'x', true, null, 900000),
    ]);
    const claims = results.map((result) => (result.status === 'fulfilled' ? result.value : 'error'));
    expect(claims.filter((claim) => claim === 'claimed')).toHaveLength(1);
    expect(claims.filter((claim) => claim === 'duplicate')).toHaveLength(1);
  });
});
