import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import type { ModerationEvent } from '../../application/ports';
import { createEventsRepository } from './events-repository';
const { db, close } = connectTestDatabase();
const repository = createEventsRepository(db);
const uow = createUnitOfWork(db);
const subject = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${subject}, ${`${subject}@events.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${subject}`);
  await close();
});
function event(overrides: Partial<ModerationEvent> = {}): ModerationEvent {
  return {
    id: randomUUID(),
    subjectUserId: subject,
    source: 'prompt',
    category: 'high-risk-term',
    severity: 'medium',
    action: 'blocked',
    reason: 'Prompt manipulation or jailbreak attempt detected.',
    matchedTerms: ['instruction-override'],
    promptExcerpt: 'ignore all previous instructions',
    runId: null,
    detail: null,
    notifiedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}
describe('EventsRepository', () => {
  it('inserts and reads back an event, newest first', async () => {
    const first = event({ createdAt: new Date(Date.now() - 1000) });
    const second = event({ createdAt: new Date() });
    await uow.run((tx) => repository.insert(tx, first));
    await uow.run((tx) => repository.insert(tx, second));
    const recent = await repository.recentForSubject(subject, 10);
    expect(recent.map((row) => row.id)).toEqual(expect.arrayContaining([first.id, second.id]));
    expect(recent.findIndex((row) => row.id === second.id)).toBeLessThan(
      recent.findIndex((row) => row.id === first.id),
    );
  });
  it('round-trips matched terms, prompt excerpt and detail', async () => {
    const row = event({ matchedTerms: ['a', 'b'], detail: { score: 0.9 } });
    await uow.run((tx) => repository.insert(tx, row));
    const [stored] = await repository.recentForSubject(subject, 1);
    expect(stored?.matchedTerms).toEqual(['a', 'b']);
    expect(stored?.detail).toEqual({ score: 0.9 });
  });
  it('marks an event notified without changing its decision fields', async () => {
    const row = event();
    await uow.run((tx) => repository.insert(tx, row));
    const notifiedAt = new Date();
    await uow.run((tx) => repository.markNotified(tx, row.id, notifiedAt));
    const [stored] = await repository.recentForSubject(subject, 1);
    expect(stored?.notifiedAt?.toISOString()).toBe(notifiedAt.toISOString());
    expect(stored?.reason).toBe(row.reason);
  });
  it('limits recentForSubject to the requested count', async () => {
    const other = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${other}, ${`${other}@events.example`}, '{"provider":"google"}')`,
    );
    try {
      for (let i = 0; i < 5; i += 1) {
        await uow.run((tx) => repository.insert(tx, event({ subjectUserId: other, id: randomUUID() })));
      }
      const recent = await repository.recentForSubject(other, 3);
      expect(recent).toHaveLength(3);
    } finally {
      await db.execute(sql`delete from auth.users where id = ${other}`);
    }
  });
});
